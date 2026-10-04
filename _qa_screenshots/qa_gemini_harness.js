// Harness manual do Gemini Nano automatizado: clica nos 4 botões em ordem
// (1 create → 2 prompt → 3 recreate → 4 generateWithChromeAI) e grava window.QA.
// Uso: node _qa_screenshots/qa_gemini_harness.js
//   GEMINI_PROFILE_DIR reaproveita um perfil com o modelo já baixado.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const G = require('./gemini-common');

const CDP_PORT = 9403;

async function readQA(page) {
  return page.evaluate(() => JSON.parse(JSON.stringify(window.QA)));
}

async function waitFor(page, expr, timeout) {
  return page
    .waitForFunction(expr, null, { timeout })
    .then(() => true)
    .catch(() => false);
}

(async () => {
  const log = G.makeLogger();
  const facts = G.hardwareFacts();
  const sharedProfile = process.env.GEMINI_PROFILE_DIR;
  const profileDir = sharedProfile ? path.resolve(sharedProfile) : fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-qa-harness-'));
  const ownsProfile = !sharedProfile;
  if (sharedProfile) fs.mkdirSync(profileDir, { recursive: true });

  const report = {
    startedAt: new Date().toISOString(),
    profileDir,
    chrome: null,
    probe: null,
    buttons: {},
    qa: null,
    failures: [],
  };

  if (!facts.chromePath) {
    report.failures.push('Chrome não encontrado.');
    console.log('SKIP: Chrome não encontrado.');
    process.exit(1);
  }

  const { server, origin } = await G.startServer(path.join(process.cwd(), 'public'));
  let proc = null;
  let browser = null;

  try {
    const launched = await G.launchChrome({ chromePath: facts.chromePath, profileDir, url: `${origin}/__gemini_harness.html`, port: CDP_PORT });
    proc = launched.proc;
    report.chrome = { browser: launched.version.Browser };
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`);

    const context = browser.contexts()[0];
    let page = context.pages().find((p) => p.url().includes('__gemini_harness'));
    if (!page) page = await context.newPage();
    await page.goto(`${origin}/__gemini_harness.html`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.QA && window.QA.availability0 !== null, null, { timeout: 60000 });

    report.probe = await page.evaluate(() => ({
      languageModel: typeof window.LanguageModel !== 'undefined',
      chromeAi: typeof window.ChromeAI !== 'undefined',
      availability0: window.QA.availability0,
      hookInstalled: window.QA.hook.installed,
      hookError: window.QA.hook.error,
    }));
    console.log(`probe: availability=${report.probe.availability0} LanguageModel=${report.probe.languageModel} ChromeAI=${report.probe.chromeAi} hook=${report.probe.hookInstalled}`);
    log.ok('hook de downloadprogress instalado', report.probe.hookInstalled && !report.probe.hookError, JSON.stringify({ i: report.probe.hookInstalled, e: report.probe.hookError }));

    // 1) create()
    console.log('\n=== botão 1: create() ===');
    await page.click('#btn-create');
    const ok1 = await waitFor(page, () => window.QA.create && (window.QA.create.error || window.QA.create.createMs), 180000);
    const create = ok1 ? (await readQA(page)).create : null;
    report.buttons.create = create;
    log.ok('create() terminou sem erro', ok1 && create && !create.error, create ? (create.error || `${create.createMs} ms`) : 'timeout');
    log.ok('create() manteve sessão', !!(create && create.hasSession), JSON.stringify(create && { hasSession: create.hasSession, events: create.events.length }));

    // 2) prompt()
    console.log('\n=== botão 2: prompt() ===');
    await page.click('#btn-prompt');
    const ok2 = await waitFor(page, () => window.QA.prompt && (window.QA.prompt.error || window.QA.prompt.online), 120000);
    const prompt = ok2 ? (await readQA(page)).prompt : null;
    report.buttons.prompt = prompt;
    log.ok('prompt() respondeu sem erro', ok2 && prompt && !prompt.error, prompt ? (prompt.error || `${prompt.online.ms} ms`) : 'timeout');
    log.ok('prompt() retornou texto não vazio', !!(prompt && prompt.online && String(prompt.online.out).trim()), prompt && JSON.stringify(prompt.online));

    // 3) recreate()
    console.log('\n=== botão 3: recreate() ===');
    await page.click('#btn-recreate');
    const ok3 = await waitFor(page, () => window.QA.recreate && (window.QA.recreate.error || window.QA.recreate.out), 180000);
    const recreate = ok3 ? (await readQA(page)).recreate : null;
    report.buttons.recreate = recreate;
    log.ok('recreate() terminou sem erro', ok3 && recreate && !recreate.error, recreate ? (recreate.error || `create ${recreate.createMs} ms / prompt ${recreate.promptMs} ms`) : 'timeout');
    log.ok('recreate() retornou texto não vazio', !!(recreate && recreate.out && String(recreate.out).trim()), recreate && JSON.stringify(recreate.out));

    // 4) generateWithChromeAI (caminho do app)
    console.log('\n=== botão 4: generateWithChromeAI ===');
    await page.click('#btn-app');
    const ok4 = await waitFor(page, () => window.QA.app && (window.QA.app.error || window.QA.app.out), 180000);
    const app = ok4 ? (await readQA(page)).app : null;
    report.buttons.app = app;
    log.ok('generateWithChromeAI sem erro', ok4 && app && !app.error, app ? (app.error || `${app.events.length} eventos`) : 'timeout');
    log.ok('generateWithChromeAI retornou texto não vazio', !!(app && app.out && String(app.out).trim()), app && JSON.stringify(app.out));

    report.qa = await readQA(page);
    report.failures = [...log.failures];
  } finally {
    if (browser) await browser.close().catch(() => {});
    await G.stopChrome(proc);
    server.close();
    if (ownsProfile) {
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (err) { /* noop */ }
    }
  }

  report.finishedAt = new Date().toISOString();
  const file = G.writeReport('gemini-harness.json', report);
  console.log(`\nResumo window.QA: log=${JSON.stringify((report.qa && report.qa.log) || [])} errors=${JSON.stringify((report.qa && report.qa.errors) || [])}`);
  console.log(`Relatório: ${file}`);
  console.log(report.failures.length ? `\n${report.failures.length} FALHA(S): ${report.failures.join(' | ')}` : '\nTUDO OK');
  process.exit(report.failures.length ? 1 : 0);
})().catch((err) => {
  console.error('ERRO no harness:', err);
  process.exit(1);
});
