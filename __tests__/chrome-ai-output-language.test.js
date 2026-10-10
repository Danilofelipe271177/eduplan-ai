/**
 * Prompt API exige `outputLanguage` explícito em LanguageModel.create().
 *
 * Sem ele o Chrome emite: "No output language was specified in a
 * LanguageModel API request..." e a qualidade/atribuição de segurança do
 * pt-BR não é garantida. Todo create() da sessão de prompt (e dos writers)
 * deve incluir outputLanguage, com fallback silencioso quando o navegador
 * não suporta o campo.
 */
const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  getMockCalls,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';

function loadChromeAI() {
  jest.resetModules();
  require(CHROME_AI_PATH);
  return window.ChromeAI;
}

describe('chrome-ai.js — outputLanguage pt-BR em todo create()', () => {
  beforeEach(() => {
    installChromeAIMocks();
    loadChromeAI();
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    delete window.ChromeAI;
    delete window.generateWithChromeAI;
  });

  test('generateWithChromeAI passa outputLanguage para LanguageModel.create', async () => {
    await window.generateWithChromeAI('Responda OK.', 'Você é objetivo.');
    const promptCreates = getMockCalls().create.filter((c) => c.api === 'prompt');
    expect(promptCreates.length).toBeGreaterThan(0);
    for (const c of promptCreates) {
      expect(c.options).toEqual(expect.objectContaining({ outputLanguage: 'pt-BR' }));
    }
  });

  test('summarizeText passa outputLanguage para Summarizer.create', async () => {
    await window.ChromeAI.summarizeText('Texto longo para resumir aqui.');
    const calls = getMockCalls().create.filter((c) => c.api === 'summarizer');
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      expect(c.options).toEqual(expect.objectContaining({ outputLanguage: 'pt-BR' }));
    }
  });
});
