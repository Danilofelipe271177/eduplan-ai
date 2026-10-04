// Fase 2 — Teste real do download do Gemini Nano (Prompt API) com Chrome instalado.
// Uso: node _qa_screenshots/qa_gemini_nano_download.js [--require-download]
//   --require-download: sair com código 1 quando o download não puder ser exercitado.
//   DOWNLOAD_TIMEOUT_MS (default 30 min), HEADLESS=1 para modo headless (não recomendado).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const G = require('./gemini-common');

const REQUIRE = process.argv.includes('--require-download');
const HEADLESS = process.env.HEADLESS === '1';
const DOWNLOAD_TIMEOUT_MS = Number(process.env.DOWNLOAD_TIMEOUT_MS || 30 * 60 * 1000);
const CDP_PORT = 9402;

async function readQA(page) {
  return page.evaluate(() => {
    const qa = window.QA || {};
    return {
      availability0: qa.availability0,
      log: qa.log || [],
      hook: qa.hook,
      prompt: qa.prompt || null,
      app: qa.app ? { out: qa.app.out || null, error: qa.app.error || null, events: qa.app.events || [] } : null,
      create: qa.create
        ? {
            error: qa.create.error || null,
            availabilityBefore: qa.create.availabilityBefore,
            availabilityAfter: qa.create.availabilityAfter,
            createMs: qa.create.createMs,
            hasSession: !!qa.create.session,
            events: qa.create.events || [],
          }
        : null,
      recreate: qa.recreate || null,
      errors: qa.errors || [],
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

async function attachHarness(browser, origin) {
  const context = browser.contexts()[0];
  let page = context.pages().find((p) => p.url().includes('__gemini_harness'));
  if (!page) page = await context.newPage();
  // Sempre (re)navega para garantir estado limpo (Chrome pode restaurar abas).
  await page.goto(`${origin}/__gemini_harness.html`, { waitUntil: 'load', timeout: 60000 });
  try {
    await page.waitForFunction(() => window.QA && window.QA.availability0 !== null, null, { timeout: 60000 });
  } catch (err) {
    const diags = await page
      .evaluate(() => ({
        url: location.href,
        qa: typeof window.QA,
        availability0: window.QA ? window.QA.availability0 : undefined,
        errors: window.QA ? window.QA.errors : undefined,
        body: document.body ? document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) : null,
      }))
      .catch((e) => ({ erro: String(e) }));
    const urls = context.pages().map((p) => p.url());
    throw new Error(`Harness não ficou pronto. diags=${JSON.stringify(diags)} abas=${JSON.stringify(urls)}`);
  }
  return page;
}

(async () => {
  const log = G.makeLogger();
  const facts = G.hardwareFacts();
  const report = {
    startedAt: new Date().toISOString(),
    facts,
    decision: null,
    download: null,
    raw: null,
    appProgress: null,
    offline: null,
    persistence: null,
    disk: null,
    ui: null,
    screenshots: [],
  };

  console.log('=== Pré-condições ===');
  console.log(`Chrome: ${facts.chromePath || 'AUSENTE'} ${facts.chromeVersion || ''} · RAM ${facts.ramTotalGb} GB · disco ${facts.diskFreeGb} GB · VRAM ${facts.gpu.vramMb ?? '?'} MB`);

  if (!facts.chromePath) {
    report.decision = { action: 'skip', reason: 'Chrome não encontrado.' };
    const file = G.writeReport('gemini-nano-download.json', report);
    console.log(`SKIP: Chrome não encontrado. Relatório: ${file}`);
    process.exit(REQUIRE ? 1 : 0);
  }

  // Perfil de teste: temporário por padrão (some ao final). Use
  // GEMINI_PROFILE_DIR=C:\...\perfil para reaproveitar o modelo já baixado
  // (download leva ~5 min e ~13 GB) em execuções seguintes.
  const sharedProfile = process.env.GEMINI_PROFILE_DIR;
  const profileDir = sharedProfile
    ? path.resolve(sharedProfile)
    : fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-qa-'));
  const ownsProfile = !sharedProfile;
  if (sharedProfile) fs.mkdirSync(profileDir, { recursive: true });
  report.profileDir = profileDir;
  console.log(`perfil de teste: ${profileDir}${ownsProfile ? ' (temporário, apagado ao final)' : ' (reaproveitado)'}`);
  const { server, origin } = await G.startServer(path.join(process.cwd(), 'public'));
  let proc = null;
  let browser = null;

  const launch = async () => {
    const launched = await G.launchChrome({
      chromePath: facts.chromePath,
      profileDir,
      url: `${origin}/__gemini_harness.html`,
      port: CDP_PORT,
      headless: HEADLESS,
    });
    proc = launched.proc;
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`);
    return launched;
  };

  try {
    const launched = await launch();
    report.chrome = { browser: launched.version.Browser };

    const page = await attachHarness(browser, origin);
    const probe = await page.evaluate(() => ({
      userAgent: navigator.userAgent,
      languageModel: typeof window.LanguageModel !== 'undefined',
      availability0: window.QA.availability0,
      hook: window.QA.hook,
    }));
    report.probe = probe;

    const decision = G.decideAction({ hasApi: probe.languageModel, availability: probe.availability0, facts });
    report.decision = decision;
    console.log(`\n=== Decisão: ${decision.action.toUpperCase()} ===\n${decision.reason}`);
    decision.hardwareBlockers.forEach((b) => console.log('bloqueio provável: ' + b));
    decision.notes.forEach((n) => console.log('nota: ' + n));

    if (decision.action === 'skip') {
      const file = G.writeReport('gemini-nano-download.json', report);
      console.log(`\nSKIP: download não exercitado. Relatório: ${file}`);
      process.exit(REQUIRE ? 1 : 0);
    }

    // Evidência de disco ANTES do download (perfil temporário limpo).
    // walkSizes (profundidade 3) serve para localizar crescimento por caminho;
    // o total é recalculado com dirSize para não somar diretório + arquivos.
    const before = await G.walkSizes(profileDir, { maxDepth: 3 });
    const totalBefore = await G.dirSize(profileDir, 20);
    report.disk = { beforeBytes: totalBefore, before: Object.fromEntries(before) };

    let downloadMs = null;
    if (decision.action === 'download') {
      // 1) O download é disparado pelo caminho real do app (window.ChromeAI.generateWithChromeAI),
      //    o que valida o buildMonitor corrigido com eventos reais do Chrome.
      console.log('\n=== Download disparado pelo caminho do app ===');
      await page.click('#btn-app');
      const t0 = Date.now();
      let lastCount = -1;
      let timedOut = false;
      for (;;) {
        const snap = await readQA(page);
        if (snap.app && (snap.app.out || snap.app.error)) break;
        if (Date.now() - t0 > DOWNLOAD_TIMEOUT_MS) { timedOut = true; break; }
        const n = snap.app ? snap.app.events.length : 0;
        if (n !== lastCount && n > 0) {
          log.info(`progresso(app): ${n}º evento → ${JSON.stringify(snap.app.events[n - 1])}`);
          lastCount = n;
        }
        await G.sleep(3000);
      }
      downloadMs = Date.now() - t0;
      const snap = await readQA(page);
      report.download = {
        timedOut,
        durationMs: downloadMs,
        app: snap.app,
        hook: snap.hook,
      };
      log.ok('generateWithChromeAI completou sem erro', !!snap.app && !snap.app.error, snap.app && snap.app.error);
      log.ok('gerou texto de resposta', !!(snap.app && snap.app.out), snap.app && JSON.stringify(snap.app.out).slice(0, 80));
      log.ok('hook de eventos brutos instalado', !!(snap.hook && snap.hook.installed), JSON.stringify(snap.hook));
      console.log(`duração do create/download: ${downloadMs} ms`);

      const availAfter = await availability(page);
      report.download.availabilityAfter = availAfter;
      log.ok('availability() === available após download', availAfter === 'available', availAfter);
    } else {
      console.log('\n=== Modelo já presente; validando sem novo download ===');
      await page.click('#btn-app');
      await page.waitForFunction(() => window.QA.app && (window.QA.app.out || window.QA.app.error), null, { timeout: 120000 });
      const snapApp = await readQA(page);
      log.ok('generateWithChromeAI completa com modelo local', snapApp.app && !snapApp.app.error, snapApp.app && snapApp.app.error);
      log.ok('gerou texto de resposta', !!(snapApp.app && snapApp.app.out), snapApp.app && JSON.stringify(snapApp.app.out));
      report.download = { durationMs: null, app: snapApp.app, availabilityAfter: await availability(page) };
    }

    // 2) Eventos brutos do download (formato real da spec) + progresso do app.
    const after = await readQA(page);
    const rawEvents = (after.hook && after.hook.raw ? after.hook.raw.events : null) || null;
    const appEvents = (after.app && after.app.events) || [];
    report.raw = { appPath: rawEvents };
    report.appProgress = appEvents;

    if (decision.action === 'download') {
      log.ok('app emitiu eventos de download', appEvents.length > 0, `${appEvents.length} eventos`);
      const dlEvents = appEvents.filter((e) => e.type === 'download');
      const percents = dlEvents.map((e) => e.percent);
      const nums = percents.filter((p) => typeof p === 'number');
      log.ok('app emitiu eventos do tipo download', dlEvents.length > 0, JSON.stringify(dlEvents));
      log.ok('todos os percentuais do app são números', nums.length === percents.length && nums.length > 0, JSON.stringify(percents));
      log.ok('percentuais dentro de 0..100', nums.every((p) => p >= 0 && p <= 100), JSON.stringify([nums[0], nums[nums.length - 1]]));
      log.ok(
        'progresso monótono (nunca volta)',
        nums.every((p, i) => i === 0 || p >= nums[i - 1]),
        JSON.stringify(percents)
      );
      log.ok('último percentual do app chegou a 100', nums.length > 0 && nums[nums.length - 1] === 100, nums[nums.length - 1]);
      const streamEvents = appEvents.filter((e) => e.type === 'stream');
      log.ok('tokens chegam por onProgress (type=stream)', streamEvents.length > 0, `${streamEvents.length} chunks`);

      if (rawEvents && rawEvents.length) {
        console.log('eventos brutos (downloadprogress) capturados: ' + JSON.stringify(rawEvents.slice(0, 5)) + (rawEvents.length > 5 ? ' …' : ''));
        const frac = rawEvents.every((e) => typeof e.loaded === 'number' && e.loaded >= 0 && e.loaded <= 1);
        const bytes = rawEvents.every((e) => typeof e.total === 'number' && e.total > 0);
        log.ok('eventos brutos no formato da spec (fração 0..1 sem total) ou em bytes', frac || bytes, JSON.stringify(rawEvents[0]));
        const loadedVals = rawEvents.map((e) => e.loaded);
        const mono = loadedVals.every((v, i) => i === 0 || v >= loadedVals[i - 1]);
        log.ok('eventos brutos monótonos', mono, JSON.stringify(loadedVals.slice(0, 6)));
        const last = loadedVals[loadedVals.length - 1];
        log.ok('último loaded cru indica conclusão (1 ou 100%)', last === 1 || last === 100, String(last));
        log.ok('eventos brutos carregam as chaves esperadas', rawEvents.every((e) => Object.keys(e).includes('loaded')), JSON.stringify(Object.keys(rawEvents[0])));
      } else {
        log.ok('eventos brutos capturados (hook)', false, 'hook não registrou downloadprogress');
      }
    }

    // 3) Sessão nova sem download (modelo já local) + prompt.
    console.log('\n=== Sessão local (sem novo download) ===');
    await page.click('#btn-create');
    await page.waitForFunction(() => window.QA.create && (window.QA.create.error || window.QA.create.availabilityAfter), null, { timeout: 120000 });
    const createSnap = await readQA(page);
    log.ok('create() resolveu após o download', createSnap.create && !createSnap.create.error, createSnap.create && createSnap.create.error);
    log.ok('sessão mantida no harness (hasSession)', createSnap.create && createSnap.create.hasSession, JSON.stringify(createSnap.create));
    const localCreateMs = createSnap.create && createSnap.create.createMs;
    log.ok(
      'create() instantâneo = modelo local (sem novo download)',
      typeof localCreateMs === 'number' && localCreateMs < 15000,
      `${localCreateMs} ms (download real levou ${report.download && report.download.durationMs} ms)`
    );
    log.info(`eventos do create local: ${JSON.stringify(createSnap.create && createSnap.create.events)}`);

    await page.click('#btn-prompt');
    await page.waitForFunction(() => window.QA.prompt && (window.QA.prompt.error || window.QA.prompt.online), null, { timeout: 60000 });
    const promptSnap = await readQA(page);
    const promptState = promptSnap.prompt;
    if (promptState && promptState.error) {
      log.info('diagnóstico do prompt: ' + JSON.stringify({ create: promptSnap.create, log: promptSnap.log, errors: promptSnap.errors }));
    }
    log.ok('prompt() respondeu', promptState && !promptState.error, promptState && promptState.error);
    log.ok('resposta não vazia', promptState && promptState.online && String(promptState.online.out).trim().length > 0, promptState && promptState.online && JSON.stringify(promptState.online.out));
    report.prompt = promptState;

    // 4) Prova offline: rede bloqueada, create()+prompt() continuam funcionando.
    console.log('\n=== Prova offline ===');
    let offlineMode = 'context.setOffline';
    try {
      await page.context().setOffline(true);
    } catch (err) {
      offlineMode = 'page.route(abort): ' + (err && err.message ? err.message : err);
      await page.route('**/*', (route) => route.abort());
    }
    await page.click('#btn-recreate');
    const offlineWait = await page
      .waitForFunction(() => window.QA.recreate && (window.QA.recreate.error || window.QA.recreate.out), null, { timeout: 120000 })
      .then(() => true)
      .catch(() => false);
    const offlineState = await page.evaluate(() => window.QA.recreate);
    if (offlineMode.startsWith('context.')) {
      await page.context().setOffline(false);
    } else {
      await page.unroute('**/*');
    }
    report.offline = { mode: offlineMode, ...offlineState };
    log.ok('rede bloqueada durante o teste', offlineWait, offlineMode);
    log.ok('create()+prompt() funcionam offline', !!(offlineState && !offlineState.error), offlineState && offlineState.error);
    log.ok('resposta offline não vazia', !!(offlineState && offlineState.out && String(offlineState.out).trim()), offlineState && JSON.stringify(offlineState.out));

    // 5) Evidência de disco: crescimento + artefato do modelo + tamanho estável.
    console.log('\n=== Evidência de disco ===');
    const afterSnap = await G.walkSizes(profileDir, { maxDepth: 3 });
    const totalAfter = await G.dirSize(profileDir, 20);
    await G.sleep(3000);
    const totalAfter2 = await G.dirSize(profileDir, 20);
    const grew = G.diffSnapshots(before, afterSnap);
    const artifacts = G.modelArtifacts(afterSnap);
    report.disk = Object.assign(report.disk || {}, {
      afterBytes: totalAfter,
      after2Bytes: totalAfter2,
      deltaBytes: totalAfter - totalBefore,
      topGrowth: grew,
      modelArtifacts: artifacts,
    });
    console.log(`perfil: ${totalBefore} → ${totalAfter} bytes (Δ ${(totalAfter - totalBefore) / 1024 / 1024 | 0} MB)`);
    if (grew.length) console.log('maiores crescimentos: ' + grew.slice(0, 6).map((g) => `${g.path} +${(g.delta / 1024 / 1024) | 0}MB`).join(', '));
    if (artifacts.length) console.log('artefatos de modelo: ' + artifacts.slice(0, 5).map((a) => `${a.path} (${(a.bytes / 1024 / 1024) | 0}MB)`).join(', '));
    if (decision.action === 'download') {
      log.ok(
        'perfil cresceu após o download',
        totalAfter - totalBefore > 50 * 1024 * 1024,
        `${((totalAfter - totalBefore) / 1024 / 1024) | 0} MB`
      );
    } else {
      log.info(`perfil sem download nesta execução: Δ ${((totalAfter - totalBefore) / 1024 / 1024) | 0} MB`);
    }
    const drift = Math.abs(totalAfter - totalAfter2);
    log.ok(
      'tamanho estável entre duas leituras (download completo)',
      drift < 1024 * 1024,
      `${totalAfter} vs ${totalAfter2} (drift ${drift} bytes)`
    );
    log.ok(
      'artefato do modelo identificado no perfil',
      artifacts.length > 0 || totalAfter - totalBefore > 50 * 1024 * 1024,
      artifacts.length ? artifacts[0].path : 'nome não localizado; crescimento > 50 MB usado como evidência'
    );

    // 6) Persistência: novo navegador, mesmo perfil, sem download.
    console.log('\n=== Persistência após reiniciar o Chrome ===');
    await browser.close().catch(() => {});
    await G.stopChrome(proc);
    proc = null;
    browser = null;
    const relaunched = await launch();
    report.persistence = { browser: relaunched.version.Browser };
    const page2 = await attachHarness(browser, origin);
    const availRelaunch = await availability(page2);
    report.persistence.availabilityAfterRelaunch = availRelaunch;
    log.ok('availability() === available após reiniciar o Chrome', availRelaunch === 'available', availRelaunch);

    await page2.click('#btn-create');
    await page2.waitForFunction(() => window.QA.create && (window.QA.create.error || window.QA.create.availabilityAfter), null, { timeout: 120000 });
    const relaunchSnap = await readQA(page2);
    const relaunchMs = relaunchSnap.create && relaunchSnap.create.createMs;
    log.ok('create() sem download no perfil reiniciado', typeof relaunchMs === 'number' && relaunchMs < 15000, `${relaunchMs} ms`);
    log.ok('sessão mantida no harness (reinício)', relaunchSnap.create && relaunchSnap.create.hasSession, JSON.stringify(relaunchSnap.create));
    report.persistence.create = relaunchSnap.create;

    // 7) UI do app: abre o modal de IA e testa a conexão sem quebrar.
    console.log('\n=== UI do app ===');
    const uiPage = await browser.contexts()[0].newPage();
    const uiErrors = [];
    uiPage.on('pageerror', (e) => uiErrors.push(String(e)));
    uiPage.on('console', (m) => { if (m.type() === 'error') uiErrors.push('console: ' + m.text()); });
    await uiPage.goto(`${origin}/`, { waitUntil: 'load', timeout: 60000 });
    // O botão que abre o modal de IA tem rótulo variável conforme o build:
    // "IA Local (Ollama)" (Sidebar de public/) ou engineLabel (Sidebar de app/).
    const sidebarBtn = uiPage
      .getByRole('button')
      .filter({ hasText: /IA Local|Gemini Nano \(Chrome\)|Motor Cloud|Motor IA Automático|Ollama Local/ })
      .first();
    let sidebarCount = await sidebarBtn.count();
    if (sidebarCount === 0) {
      // O app compila muitos .jsx no cliente; dá tempo antes de desistir.
      await sidebarBtn
        .waitFor({ timeout: 45000 })
        .then(() => { sidebarCount = 1; })
        .catch(() => { sidebarCount = 0; });
    }
    if (sidebarCount === 0) {
      const texto = await uiPage.locator('body').innerText().catch(() => '');
      log.info('primeiros caracteres da página: ' + texto.replace(/\s+/g, ' ').slice(0, 300));
      const shotMiss = path.join('_qa_screenshots', 'after', 'gemini-ui-sem-botao.png');
      fs.mkdirSync(path.dirname(shotMiss), { recursive: true });
      await uiPage.screenshot({ path: shotMiss }).catch(() => {});
      report.screenshots.push(shotMiss);
    }
    log.ok('abriu o app e achou o botão do motor de IA', sidebarCount > 0, `${sidebarCount} botão(ões)`);
    let modalOk = false;
    if (sidebarCount > 0) {
      await sidebarBtn.click();
      await uiPage.waitForTimeout(1500);
      const testBtn = uiPage.getByRole('button', { name: /Testar Gemini Nano/i });
      modalOk = (await testBtn.count()) > 0;
      log.ok('modal de IA abriu com botão "Testar Gemini Nano"', modalOk);
      if (modalOk) {
        await testBtn.click();
        await uiPage.waitForTimeout(4000);
        const modalText = await uiPage.locator('body').innerText();
        const interessante = /Gemini Nano|Baixando modelo|pronto para uso|conectado|indisponível/i.test(modalText);
        log.ok('modal exibe status do Gemini Nano', interessante);
        report.ui = {
          statusEncontrado: interessante,
          testouConexao: true,
          mostraProgresso: /Baixando modelo do Gemini Nano/.test(modalText),
        };
        const shot = path.join('_qa_screenshots', 'after', 'gemini-modal.png');
        fs.mkdirSync(path.dirname(shot), { recursive: true });
        await uiPage.screenshot({ path: shot });
        report.screenshots.push(shot);
      }
    }
    const relevantErrors = uiErrors.filter((e) => !/module script|unsupported MIME/i.test(e));
    log.ok('UI sem erros de runtime', relevantErrors.length === 0, relevantErrors.slice(0, 3).join(' | ') || 'limpo');
    report.ui = Object.assign(report.ui || {}, { errors: relevantErrors });

    await uiPage.close().catch(() => {});
  } finally {
    if (browser) await browser.close().catch(() => {});
    await G.stopChrome(proc);
    server.close();
    if (ownsProfile) {
      try {
        fs.rmSync(profileDir, { recursive: true, force: true });
      } catch (err) { /* noop */ }
    } else {
      console.log(`perfil mantido para reuso: ${profileDir}`);
    }
  }

  report.finishedAt = new Date().toISOString();
  const file = G.writeReport('gemini-nano-download.json', report);
  console.log(`\nRelatório: ${file}`);
  console.log(log.failures.length ? `\n${log.failures.length} FALHA(S): ${log.failures.join(' | ')}` : '\nTUDO OK');
  process.exit(log.failures.length ? 1 : 0);
})().catch((err) => {
  console.error('ERRO no teste de download:', err);
  process.exit(1);
});
