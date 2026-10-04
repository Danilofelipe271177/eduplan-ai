// Cenário extra: perfil LIMPO (modelo ausente) + UI do app.
// Objetivo: verificar se a UI exibe o progresso do download real do Gemini Nano
// ("Baixando modelo do Gemini Nano" + %) enquanto o modal "Testar Gemini Nano" roda.
// Uso: node _qa_screenshots/qa_gemini_ui_progress.js
//   UI_DOWNLOAD_TIMEOUT_MS (default 20 min) — aborta e registra pendência se estourar.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const G = require('./gemini-common');

const CDP_PORT = 9404;
const TIMEOUT_MS = Number(process.env.UI_DOWNLOAD_TIMEOUT_MS || 20 * 60 * 1000);

async function markers(page) {
  return page.evaluate(() => {
    const txt = document.body ? document.body.innerText : '';
    const pct = (txt.match(/Baixando modelo do Gemini Nano\s*\n?\s*(\d+)\s*%/) || [])[1];
    const resultado = /Gemini Nano conectado com sucesso[^\n]*/.exec(txt);
    const erro = /(Erro ao testar Chrome AI|Falha no teste|Gemini Nano indispon[^\n]*|não foi poss[^\n]*)/i.exec(txt);
    return {
      baixando: /Baixando modelo do Gemini Nano/.test(txt),
      percent: pct !== undefined && pct !== null ? Number(pct) : null,
      avisoInicial: /Download inicial do modelo/.test(txt),
      concluido: /Download do modelo \(~4 GB\) conclu/.test(txt),
      precisaDownload: /iniciado no primeiro uso/.test(txt),
      resultado: resultado ? resultado[0] : null,
      erro: erro ? erro[0] : null,
      temModal: /Configurações do Motor de IA/.test(txt),
      temBotaoTestar: !!Array.from(document.querySelectorAll('button')).find((b) => /Testar Gemini Nano/.test(b.textContent || '')),
      status: (/Configurações do Motor de IA[\s\S]{0,600}/.exec(txt) || [''])[0].replace(/\s+/g, ' ').slice(0, 600),
    };
  });
}

async function availability(page) {
  return page.evaluate(async () => {
    try {
      const api = window.LanguageModel || (window.ai && window.ai.languageModel);
      return api ? await api.availability() : 'sem-api';
    } catch (err) {
      return 'erro: ' + (err && err.message ? err.message : String(err));
    }
  });
}

(async () => {
  const log = G.makeLogger();
  const facts = G.hardwareFacts();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-qa-clean-'));
  const report = {
    startedAt: new Date().toISOString(),
    profileDir,
    chrome: null,
    availabilityBefore: null,
    availabilityAfter: null,
    timeline: [],
    mostraProgresso: false,
    progressoObservado: [],
    avisoDownloadExibido: false,
    resultadoTeste: null,
    erroTeste: null,
    timedOut: false,
    disk: {},
    screenshots: [],
    errors: [],
  };

  if (!facts.chromePath) {
    console.log('SKIP: Chrome não encontrado.');
    process.exit(1);
  }

  const { server, origin } = await G.startServer(path.join(process.cwd(), 'public'));
  let proc = null;
  let browser = null;

  try {
    const before = await G.dirSize(profileDir, 20);
    report.disk.beforeBytes = before;

    const launched = await G.launchChrome({ chromePath: facts.chromePath, profileDir, url: `${origin}/`, port: CDP_PORT });
    proc = launched.proc;
    report.chrome = { browser: launched.version.Browser };
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`);
    const context = browser.contexts()[0];

    const page = context.pages().find((p) => p.url().startsWith(origin)) || (await context.newPage());
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + String(e)));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
    await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60000 });

    // Gravador do barramento global de progresso (chromeai:progress / ChromeAI.onProgress).
    await page.evaluate(() => {
      window.__QA_BUS__ = { t0: Date.now(), events: [], viaChromeAi: null };
      const record = (p) => {
        try {
          window.__QA_BUS__.events.push({ ms: Date.now() - window.__QA_BUS__.t0, type: p && p.type, percent: p && p.percent, loaded: p && p.loaded, total: p && p.total });
        } catch (err) { /* noop */ }
      };
      window.addEventListener('chromeai:progress', (e) => record(e && e.detail));
      const chrome = window.ChromeAI;
      if (chrome && typeof chrome.onProgress === 'function') {
        try {
          chrome.onProgress(record);
          window.__QA_BUS__.viaChromeAi = true;
        } catch (err) { window.__QA_BUS__.viaChromeAi = String(err); }
      } else {
        window.__QA_BUS__.viaChromeAi = false;
      }
    });

    report.availabilityBefore = await availability(page);
    console.log(`availability ANTES do download: ${report.availabilityBefore}`);
    log.ok('perfil limpo = download pendente (downloadable/downloading)', ['downloadable', 'downloading'].includes(report.availabilityBefore), report.availabilityBefore);

    const sidebarBtn = page
      .getByRole('button')
      .filter({ hasText: /IA Local|Gemini Nano \(Chrome\)|Motor Cloud|Motor IA Automático|Ollama Local/ })
      .first();
    await sidebarBtn.waitFor({ timeout: 60000 });
    await sidebarBtn.click();
    await page.waitForTimeout(1500);

    const testBtn = page.getByRole('button', { name: /Testar Gemini Nano/i });
    await testBtn.waitFor({ timeout: 30000 });
    const m0 = await markers(page);
    report.avisoDownloadExibido = m0.precisaDownload || m0.avisoInicial;
    console.log(`modal aberto: aviso de download pendente=${report.avisoDownloadExibido}`);

    const t0 = Date.now();
    await testBtn.click();
    console.log('botão "Testar Gemini Nano" clicado; acompanhando a UI...');

    let lastKey = '';
    for (;;) {
      const m = await markers(page).catch(() => null);
      if (m) {
        const key = JSON.stringify({ b: m.baixando, p: m.percent, c: m.concluido, r: m.resultado, e: m.erro });
        if (key !== lastKey) {
          lastKey = key;
          const ms = Date.now() - t0;
          report.timeline.push({ ms, ...m });
          console.log(`[${(ms / 1000).toFixed(1)}s] baixando=${m.baixando} percent=${m.percent} concluido=${m.concluido} resultado=${m.resultado ? 'sim' : 'não'} erro=${m.erro || '-'}`);
          if (m.baixando) {
            report.mostraProgresso = true;
            if (m.percent !== null) report.progressoObservado.push({ ms, percent: m.percent });
            if (report.progressoObservado.length <= 3 || m.percent === 100) {
              const shot = path.join('_qa_screenshots', 'after', 'gemini-modal-progresso.png');
              fs.mkdirSync(path.dirname(shot), { recursive: true });
              await page.screenshot({ path: shot }).catch(() => {});
              if (!report.screenshots.includes(shot)) report.screenshots.push(shot);
            }
          }
        }
        if (m.resultado || m.erro) {
          report.resultadoTeste = m.resultado;
          report.erroTeste = m.erro;
          break;
        }
      }
      if (Date.now() - t0 > TIMEOUT_MS) { report.timedOut = true; break; }
      await G.sleep(1500);
    }

    const mEnd = await markers(page).catch(() => null);
    if (mEnd) {
      report.resultadoTeste = report.resultadoTeste || mEnd.resultado;
      report.erroTeste = report.erroTeste || mEnd.erro;
      report.avisoDownloadExibido = report.avisoDownloadExibido || mEnd.precisaDownload || mEnd.avisoInicial;
      if (mEnd.baixando && !report.mostraProgresso) report.mostraProgresso = true;
    }

    const finalShot = path.join('_qa_screenshots', 'after', 'gemini-modal-download-final.png');
    fs.mkdirSync(path.dirname(finalShot), { recursive: true });
    await page.screenshot({ path: finalShot }).catch(() => {});
    report.screenshots.push(finalShot);

    report.bus = await page.evaluate(() => window.__QA_BUS__ || null);
    if (report.bus) {
      const dl = report.bus.events.filter((e) => e.type === 'download');
      const percents = dl.map((e) => e.percent);
      console.log(
        `barramento: ${report.bus.events.length} eventos (download=${dl.length}) · percents=${JSON.stringify(percents.slice(0, 40))}${percents.length > 40 ? ' …' : ''} · viaChromeAI.onProgress=${report.bus.viaChromeAi}`
      );
      log.ok('barramento global recebeu eventos de progresso', report.bus.events.length > 0, `${report.bus.events.length} eventos`);
      log.ok('eventos de download com percentual numérico', dl.length > 0 && dl.every((e) => typeof e.percent === 'number'), JSON.stringify(percents.slice(0, 8)));
      log.ok(
        'a UI exibiu o mesmo percentual emitido pelo barramento',
        report.progressoObservado.length > 0 && percents.includes(report.progressoObservado[0].percent),
        JSON.stringify({ ui: report.progressoObservado.slice(0, 5), bus: percents.slice(0, 8) })
      );
    }

    report.availabilityAfter = await availability(page);
    console.log(`availability DEPOIS: ${report.availabilityAfter}`);
    log.ok('availability() === available após o download real', report.availabilityAfter === 'available', report.availabilityAfter);
    log.ok('UI exibiu o texto de progresso "Baixando modelo do Gemini Nano"', report.mostraProgresso, JSON.stringify(report.progressoObservado.slice(0, 5)));
    log.ok('teste de conexão retornou resultado', !!(report.resultadoTeste || report.erroTeste), String(report.resultadoTeste || report.erroTeste || 'sem resultado'));
    log.ok('sem erros de runtime na página', report.errors.length === 0, report.errors.slice(0, 3).join(' | ') || 'limpo');
    if (report.timedOut) log.ok('download concluído dentro do timeout', false, `estourou ${TIMEOUT_MS} ms`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    await G.stopChrome(proc);
    server.close();
    try {
      report.disk.afterBytes = await G.dirSize(profileDir, 20);
    } catch (err) { /* noop */ }
    await new Promise((r) => setTimeout(r, 1500));
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
      report.disk.removed = true;
    } catch (err) {
      report.disk.removed = false;
      report.disk.removeError = String(err && err.message);
    }
  }

  report.finishedAt = new Date().toISOString();
  report.failures = [...log.failures];
  const file = G.writeReport('gemini-ui-progress.json', report);
  console.log(`\ndisco do perfil: ${report.disk.beforeBytes} → ${report.disk.afterBytes || '?'} bytes`);
  console.log(`Relatório: ${file}`);
  console.log(report.failures.length ? `${report.failures.length} FALHA(S): ${report.failures.join(' | ')}` : 'TUDO OK');
  console.log(report.timedOut ? 'PENDÊNCIA: timeout atingido.' : 'FIM');
  process.exit(report.timedOut ? 2 : report.failures.length ? 1 : 0);
})().catch((err) => {
  console.error('ERRO no teste de progresso da UI:', err);
  process.exit(1);
});
