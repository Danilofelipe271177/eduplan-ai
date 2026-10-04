// Benchmark reproduzível do Gemini Nano (Prompt API do Chrome) — baseline vs otimizado.
// Executa os cenários de window.PERF.run() na ordem definida e grava
// _qa_screenshots/reports/gemini-perf-<ROTULO>.json com n/min/p50/p95/max/mean por cenário.
// Uso: node _qa_screenshots/qa_gemini_perf.js <rotulo>
//   node _qa_screenshots/qa_gemini_perf.js baseline    → reports/gemini-perf-baseline.json
//   node _qa_screenshots/qa_gemini_perf.js otimizado   → reports/gemini-perf-otimizado.json
//   GEMINI_PROFILE_DIR reaproveita um perfil com o modelo já baixado (senão: exit 2).
// Exit codes: 0 ok, 1 erro, 2 modelo ausente (downloadable/downloading).
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');
const G = require('./gemini-common');

const CDP_PORT = 9404;
const PAGE_READY_TIMEOUT_MS = 90000;
const SCENARIO_BACKSTOP_MS = 150000;

const SCENARIOS = [
  'create_cold',
  'create_warm',
  'prompt_ping',
  'objectives',
  'objectives_rag',
  'lesson_plan',
  'lesson_plan_rag',
  'refine_field',
  'caps_probe',
];

function round1(value) {
  return Math.round(value * 10) / 10;
}

function stats(values) {
  const sorted = (values || [])
    .filter((v) => typeof v === 'number' && isFinite(v))
    .sort((a, b) => a - b);
  if (!sorted.length) return { n: 0, min: null, p50: null, p95: null, max: null, mean: null };
  const quantile = (p) => {
    if (sorted.length === 1) return sorted[0];
    const pos = (sorted.length - 1) * p;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  return {
    n: sorted.length,
    min: round1(sorted[0]),
    p50: round1(quantile(0.5)),
    p95: round1(quantile(0.95)),
    max: round1(sorted[sorted.length - 1]),
    mean: round1(mean),
  };
}

function normalizeAvailability(value) {
  if (value === 'readily') return 'available';
  if (value === 'after-download') return 'downloadable';
  if (value === 'no' || value === 'unsupported') return 'unavailable';
  return value;
}

function formatStatsLine(name, s) {
  const pad = (v, w) => (v === null || v === undefined ? '-'.padStart(w) : String(v).padStart(w));
  return [
    name.padEnd(17),
    `n=${pad(s.n, 2)}`,
    `min=${pad(s.min, 9)}`,
    `p50=${pad(s.p50, 9)}`,
    `p95=${pad(s.p95, 9)}`,
    `max=${pad(s.max, 9)}`,
    `mean=${pad(s.mean, 9)}`,
  ].join('  ');
}

function summarizeMeta(meta) {
  const parts = [];
  if (Array.isArray(meta.provider)) {
    const providers = Array.from(new Set(meta.provider.filter(Boolean)));
    if (providers.length) parts.push(`provider=${providers.join('/')}`);
  }
  if (Array.isArray(meta.errors) && meta.errors.length) parts.push(`erros=${meta.errors.length}`);
  return parts.join(' ');
}

// Servidor estático mínimo servindo public/ + a página de perf vinda de _qa_screenshots/.
function startPerfServer(root, perfHtmlPath) {
  const mime = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
    '.jsx': 'text/plain', '.json': 'application/json', '.png': 'image/png',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  };
  const perfHtml = fs.readFileSync(perfHtmlPath, 'utf8');
  const rootResolved = path.resolve(root);
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/' || p === '/gemini-perf.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(perfHtml);
    }
    const fp = path.join(rootResolved, p);
    if (!fp.startsWith(rootResolved)) { res.writeHead(403); return res.end(); }
    fs.readFile(fp, (err, data) => {
      if (err) {
        if (p.startsWith('/api')) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{}'); }
        res.writeHead(404); return res.end('nf');
      }
      res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port, origin: `http://127.0.0.1:${port}` });
    });
  });
}

async function runScenario(page, name) {
  let timer = null;
  const backstop = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`backstop de ${SCENARIO_BACKSTOP_MS} ms excedido em ${name}`)), SCENARIO_BACKSTOP_MS);
  });
  try {
    const result = await Promise.race([page.evaluate((scenario) => window.PERF.run(scenario), name), backstop]);
    return result || { scenario: name, samples: [], meta: {}, error: 'cenário não retornou resultado' };
  } catch (err) {
    return { scenario: name, samples: [], meta: {}, error: err && err.message ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

function buildScenarioReport(result) {
  const samples = Array.isArray(result.samples) ? result.samples : [];
  const meta = result.meta && typeof result.meta === 'object' ? result.meta : {};
  const summary = Object.assign(stats(samples), { samples, meta });
  if (result.error) summary.error = result.error;
  const breakdown = {};
  Object.keys(meta).forEach((key) => {
    const value = meta[key];
    if (Array.isArray(value) && value.length === samples.length && value.length > 0 && value.every((v) => typeof v === 'number')) {
      breakdown[key] = stats(value);
    }
  });
  if (Object.keys(breakdown).length) summary.breakdown = breakdown;
  return summary;
}

(async () => {
  const label = (process.argv[2] || 'baseline').replace(/[^A-Za-z0-9_-]/g, '') || 'baseline';
  const facts = G.hardwareFacts();
  const sharedProfile = process.env.GEMINI_PROFILE_DIR;
  const profileDir = sharedProfile ? path.resolve(sharedProfile) : fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-perf-'));
  const ownsProfile = !sharedProfile;
  if (sharedProfile) fs.mkdirSync(profileDir, { recursive: true });

  console.log(`== gemini-perf [${label}] ==`);
  console.log(`perfil: ${profileDir}${sharedProfile ? ' (GEMINI_PROFILE_DIR)' : ' (temporário — modelo pode não estar baixado)'}`);
  console.log(`hardware: ${facts.platform} · Chrome ${facts.chromeVersion} · RAM ${facts.ramTotalGb} GB · GPU ${facts.gpu.name} (${facts.gpu.vramMb} MB)`);

  const report = {
    label,
    startedAt: new Date().toISOString(),
    profileDir,
    profileFromEnv: !!sharedProfile,
    order: SCENARIOS,
    chrome: null,
    probe: null,
    modelMissing: false,
    scenarios: {},
    telemetry: null,
    restore: null,
    failures: [],
    hardware: facts,
  };

  let exitCode = 0;
  let proc = null;
  let browser = null;
  let server = null;

  try {
    if (!facts.chromePath) {
      exitCode = 1;
      throw new Error('Chrome não encontrado.');
    }

    const served = await startPerfServer(path.join(process.cwd(), 'public'), path.join(__dirname, 'gemini-perf.html'));
    server = served.server;

    const launched = await G.launchChrome({
      chromePath: facts.chromePath,
      profileDir,
      url: `${served.origin}/gemini-perf.html`,
      port: CDP_PORT,
    });
    proc = launched.proc;
    report.chrome = { browser: launched.version.Browser, port: CDP_PORT };
    console.log(`chrome: ${launched.version.Browser} (CDP :${CDP_PORT})`);

    browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`);
    const context = browser.contexts()[0];
    let page = context.pages().find((p) => p.url().includes('gemini-perf'));
    if (!page) page = await context.newPage();
    page.on('pageerror', (err) => console.log(`[pageerror] ${err.message}`));
    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'error' || type === 'warning') console.log(`[page:${type}] ${msg.text().slice(0, 300)}`);
    });

    await page.goto(`${served.origin}/gemini-perf.html`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.PERF && window.PERF.ready === true, null, { timeout: PAGE_READY_TIMEOUT_MS });

    const pageState = await page.evaluate(() => ({
      probe: window.PERF.probe,
      ran: window.PERF.ran,
      ragChars: window.PERF.ragChars,
      order: window.PERF.order,
    }));
    report.probe = pageState.probe || null;
    report.ran = pageState.ran || [];
    const probe = report.probe || {};
    console.log(
      `probe: LanguageModel=${probe.languageModel} availability=${probe.availability} chromeAI=${probe.chromeAI} ` +
        `factory=${probe.factory} preferencia=${probe.providerPreference}` +
        (probe.bootstrapError ? ` bootstrapErro=${probe.bootstrapError}` : '')
    );
    if (typeof pageState.ragChars === 'number') {
      report.ragChars = pageState.ragChars;
      console.log(`rag: document_text com ${pageState.ragChars} chars`);
    }

    const availability = normalizeAvailability(probe.availability);
    if (!probe.languageModel) {
      exitCode = 1;
      console.error('ERRO: Prompt API (window.LanguageModel) ausente neste Chrome/origem — benchmark não pode rodar.');
    } else if (availability === 'downloadable' || availability === 'downloading') {
      exitCode = 2;
      report.modelMissing = true;
      console.error('MODELO NAO BAIXADO: availability() = ' + probe.availability);
      console.error('O Gemini Nano ainda não está neste perfil. Rode com um perfil que já tenha o modelo, ex.:');
      console.error('  set GEMINI_PROFILE_DIR=C:\\Users\\danil\\AppData\\Local\\Temp\\gemini-qa-profile');
      console.error('  node _qa_screenshots/qa_gemini_perf.js ' + label);
      console.error('(Download de ~4 GB não é disparado por este script.)');
    } else if (availability !== 'available') {
      exitCode = 1;
      console.error(`ERRO: availability() = ${probe.availability} — modelo indisponível neste perfil.`);
    }

    if (exitCode === 0) {
      for (const name of SCENARIOS) {
        console.log(`\n--- cenário ${name} ---`);
        const result = await runScenario(page, name);
        const summary = buildScenarioReport(result);
        report.scenarios[name] = summary;
        console.log(formatStatsLine(name, summary));
        const extra = summarizeMeta(result.meta || {});
        if (extra) console.log(`              ${extra}`);
        if (result.error) {
          report.failures.push(`${name}: ${result.error}`);
          console.log(`              ERRO: ${result.error}`);
        }
      }

      report.telemetry = await page.evaluate(() => {
        const out = { bridge: null, factory: null, error: null };
        try {
          const bridge = window.__EduPlanAI__;
          if (bridge) {
            if (typeof bridge.getTelemetry === 'function') out.bridge = bridge.getTelemetry();
            if (bridge.factory && typeof bridge.factory.getTelemetry === 'function') out.factory = bridge.factory.getTelemetry();
          }
        } catch (err) {
          out.error = err && err.message ? err.message : String(err);
        }
        return out;
      });
    }

    report.restore = await page.evaluate(() => (window.PERF && window.PERF.restore ? window.PERF.restore() : null));
  } catch (err) {
    if (exitCode === 0) exitCode = 1;
    const text = err && err.message ? err.message : String(err);
    report.failures.push(text);
    console.error('ERRO no benchmark:', text);
  } finally {
    try {
      if (browser) await browser.close().catch(() => {});
    } catch (err) { /* noop */ }
    await G.stopChrome(proc);
    if (server) server.close();
    if (ownsProfile) {
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (err) { /* noop */ }
    }
  }

  report.finishedAt = new Date().toISOString();
  const file = G.writeReport(`gemini-perf-${label}.json`, report);

  console.log('\n== resumo ==');
  for (const name of SCENARIOS) {
    const summary = report.scenarios[name];
    if (!summary) {
      console.log(`${name.padEnd(17)}  NÃO RODOU`);
      continue;
    }
    console.log(formatStatsLine(name, summary) + (summary.error ? `  ERRO: ${summary.error}` : ''));
  }
  console.log(`\nRelatório: ${file}`);
  if (report.failures.length) console.log(`${report.failures.length} FALHA(S): ${report.failures.join(' | ')}`);
  process.exit(exitCode);
})().catch((err) => {
  console.error('ERRO fatal no benchmark:', err);
  process.exit(1);
});
