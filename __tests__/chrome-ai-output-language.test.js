/**
 * Prompt API exige idioma de saída explícito em LanguageModel.create().
 *
 * Sem expectedOutputs o Chrome emite: "No output language was specified in a
 * LanguageModel API request..." e a qualidade/atribuição de segurança do
 * pt-BR não é garantida. Forma da spec (Chrome 148):
 *   expectedInputs/expectedOutputs: [{ type: 'text', languages: ['pt-BR'] }]
 * Todo create() da sessão de prompt (e dos side APIs) deve incluir os campos
 * da spec, com fallback silencioso quando o navegador não os suporta.
 */
const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  getMockCalls,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';

const EXPECTED_IO = [{ type: 'text', languages: ['pt-BR'] }];
const SPEC_FIELDS = {
  expectedInputs: EXPECTED_IO,
  expectedOutputs: EXPECTED_IO,
};
const SPEC_INPUT_ONLY = { expectedInputs: EXPECTED_IO };

function loadChromeAI() {
  jest.resetModules();
  require(CHROME_AI_PATH);
  return window.ChromeAI;
}

describe('chrome-ai.js — expectedInputs/expectedOutputs pt-BR em todo create()', () => {
  beforeEach(() => {
    installChromeAIMocks();
    loadChromeAI();
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    delete window.ChromeAI;
    delete window.generateWithChromeAI;
  });

  test('generateWithChromeAI passa expectedInputs/expectedOutputs para LanguageModel.create', async () => {
    await window.generateWithChromeAI('Responda OK.', 'Você é objetivo.');
    const promptCreates = getMockCalls().create.filter((c) => c.api === 'prompt');
    expect(promptCreates.length).toBeGreaterThan(0);
    for (const c of promptCreates) {
      expect(c.options).toEqual(expect.objectContaining(SPEC_FIELDS));
    }
  });

  test('generateWithChromeAI não usa o campo obsoleto outputLanguage', async () => {
    await window.generateWithChromeAI('Responda OK.', 'Você é objetivo.');
    const promptCreates = getMockCalls().create.filter((c) => c.api === 'prompt');
    expect(promptCreates.length).toBeGreaterThan(0);
    for (const c of promptCreates) {
      expect(c.options).not.toHaveProperty('outputLanguage');
    }
  });

  test('summarizeText passa expectedInputs/expectedOutputs para Summarizer.create', async () => {
    await window.ChromeAI.summarizeText('Texto longo para resumir aqui.');
    const calls = getMockCalls().create.filter((c) => c.api === 'summarizer');
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      expect(c.options).toEqual(expect.objectContaining(SPEC_FIELDS));
    }
  });

  test('rewriteText/writeText/translateText passam expectedInputs para os side APIs', async () => {
    await window.ChromeAI.rewriteText('Texto para reescrever aqui.');
    await window.ChromeAI.writeText('Escreva um parágrafo sobre ciências.', null);
    await window.ChromeAI.translateText('Olá mundo.', 'pt-BR', 'en');
    const calls = getMockCalls().create;
    for (const apiName of ['rewriter', 'writer', 'translator']) {
      const filtered = calls.filter((c) => c.api === apiName);
      expect(filtered.length).toBeGreaterThan(0);
      for (const c of filtered) {
        expect(c.options).toEqual(expect.objectContaining(SPEC_INPUT_ONLY));
        expect(c.options).not.toHaveProperty('outputLanguage');
      }
    }
  });
});
