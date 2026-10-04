// Fase 0 — Diagnóstico read-only do Gemini Nano / Prompt API (sem tentar download).
// Uso: node _qa_screenshots/qa_gemini_preflight.js [--strict]
//   --strict: sai com código 1 quando a máquina não pode baixar o modelo.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const G = require('./gemini-common');

const strict = process.argv.includes('--strict');
const HEADLESS = process.env.HEADLESS === '1';

(async () => {
  const log = G.makeLogger();
  const facts = G.hardwareFacts();
  const report = { startedAt: new Date().toISOString(), facts, probe: null, decision: null };

  console.log('=== Pré-condições (nó) ===');
  console.log(`Chrome: ${facts.chromePath || 'AUSENTE'} ${facts.chromeVersion ? `(${facts.chromeVersion})` : ''}`);
  console.log(`RAM total: ${facts.ramTotalGb} GB (livre ${facts.ramFreeGb} GB) · mín. ${G.MIN_RAM_GB} GB`);
  console.log(`Disco ${facts.diskPath}: ${facts.diskFreeGb} GB livres · mín. ${G.MIN_DISK_GB} GB`);
  console.log(`GPU: ${facts.gpu.name || '?'} · VRAM: ${facts.gpu.vramMb !== null ? facts.gpu.vramMb + ' MB' : '?'} (fonte: ${facts.gpu.source}) · rota GPU exige > ${G.MIN_VRAM_MB} MB`);
  console.log(`Perfil padrão do Chrome: ${facts.chromeUserDataDefault || 'não encontrado'}`);

  if (!facts.chromePath) {
    report.decision = { action: 'skip', reason: 'Chrome não encontrado.' };
    const file = G.writeReport('gemini-preflight.json', report);
    console.log(`\nSKIP: Chrome não encontrado. Relatório: ${file}`);
    process.exit(strict ? 1 : 0);
  }

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-qa-preflight-'));
  const { server, origin } = await G.startServer(path.join(process.cwd(), 'public'));
  let proc = null;
  let browser = null;

  try {
    const launched = await G.launchChrome({
      chromePath: facts.chromePath,
      profileDir,
      url: `${origin}/__gemini_harness.html`,
      port: 9401,
      headless: HEADLESS,
    });
    proc = launched.proc;
    report.chrome = { userAgent: launched.version.Browser, protocol: launched.version['Protocol-Version'] };

    browser = await chromium.connectOverCDP('http://127.0.0.1:9401');
    const context = browser.contexts()[0];
    const page = context.pages().find((p) => p.url().includes('__gemini_harness')) || (await context.newPage());
    if (!page.url().includes('__gemini_harness')) await page.goto(`${origin}/__gemini_harness.html`);

    await page.waitForFunction(() => window.QA && window.QA.availability0 !== null, null, { timeout: 30000 });

    const probe = await page.evaluate(() => ({
      userAgent: navigator.userAgent,
      languageModel: typeof window.LanguageModel !== 'undefined',
      legacyAi: !!(window.ai && window.ai.languageModel),
      availability0: window.QA.availability0,
      secureContext: window.isSecureContext,
      chromeAiGlobal: typeof window.ChromeAI !== 'undefined',
    }));
    report.probe = probe;

    console.log('\n=== Sonda no navegador ===');
    console.log(`UA: ${probe.userAgent}`);
    console.log(`LanguageModel: ${probe.languageModel} · legado window.ai: ${probe.legacyAi} · secure context: ${probe.secureContext}`);
    console.log(`availability(): ${probe.availability0}`);
    console.log(`window.ChromeAI (build do app): ${probe.chromeAiGlobal}`);

    const decision = G.decideAction({
      hasApi: probe.languageModel || probe.legacyAi,
      availability: probe.availability0,
      facts,
    });
    report.decision = decision;
    console.log('\n=== Decisão ===');
    console.log(`ação: ${decision.action.toUpperCase()} — ${decision.reason}`);
    if (decision.hardwareBlockers.length) {
      console.log('bloqueios de hardware prováveis: ' + decision.hardwareBlockers.join(' | '));
    }
    if (decision.notes.length) decision.notes.forEach((n) => console.log('nota: ' + n));

    log.info('download real é exercitado por: node _qa_screenshots/qa_gemini_nano_download.js');
  } finally {
    if (browser) await browser.close().catch(() => {});
    await G.stopChrome(proc);
    server.close();
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch (err) { /* noop */ }
  }

  report.finishedAt = new Date().toISOString();
  const file = G.writeReport('gemini-preflight.json', report);
  console.log(`\nRelatório: ${file}`);

  const skip = !report.decision || report.decision.action === 'skip';
  if (skip && strict) {
    console.log('FALHA (modo --strict): pré-condições não atendidas.');
    process.exit(1);
  }
  console.log(skip ? 'SKIP: máquina/perfil sem condições de baixar o modelo agora.' : 'OK: pré-condições atendidas.');
  process.exit(0);
})().catch((err) => {
  console.error('ERRO no preflight:', err);
  process.exit(1);
});
