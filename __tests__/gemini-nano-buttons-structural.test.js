const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

const lessonPlanSource = ler('app/static/js/views/LessonPlan.jsx');
const appSource = ler('app/static/app.jsx');
const aiFactorySource = ler('app/static/js/services/ai-factory.js');

describe('gemini-nano-buttons-structural', () => {

  // --- LessonPlan.jsx tests ---

  test('LessonPlan function assinatura contém supportAiReady no destructuring', () => {
    expect(lessonPlanSource).toContain('supportAiReady');
  });

  test('LessonPlan botões têm disabled={!supportAiReady || supportLoadingId === b.id}', () => {
    expect(lessonPlanSource).toContain('disabled={!supportAiReady || supportLoadingId === b.id}');
  });

  test('LessonPlan contém os 5 botões com IDs dever_casa, mais_opcoes, avaliacoes_formativas, ganchos, teste_10x5', () => {
    expect(lessonPlanSource).toContain('dever_casa');
    expect(lessonPlanSource).toContain('mais_opcoes');
    expect(lessonPlanSource).toContain('avaliacoes_formativas');
    expect(lessonPlanSource).toContain('ganchos');
    expect(lessonPlanSource).toContain('teste_10x5');
  });

  // --- app.jsx tests ---

  test('normalizeAiProvider retorna chrome por padrão (comportamento)', () => {
    require('../app/static/js/utils/app-helpers.js');
    const { normalizeAiProvider } = window.AppHelpers;
    expect(normalizeAiProvider('')).toBe('chrome');
    expect(normalizeAiProvider('desconhecido')).toBe('chrome');
    expect(normalizeAiProvider('ollama')).toBe('local');
    expect(normalizeAiProvider('cloud')).toBe('cloud');
  });

  test('handleGenerateSupportMaterial não contém checkedFetch para /api/ai/generate-material', () => {
    expect(appSource).not.toContain('checkedFetch(\'/api/ai/generate-material\')');
  });

  test('handleGenerateSupportMaterial contém console.warn no bloco catch', () => {
    expect(appSource).toContain('console.warn');
  });

  test('app.jsx contém geminiNanoReady e detectCapabilities', () => {
    expect(appSource).toContain('geminiNanoReady');
    expect(appSource).toContain('detectCapabilities');
  });

  test('app.jsx render do LessonPlan contém supportAiReady={geminiNanoReady}', () => {
    expect(appSource).toContain('supportAiReady={geminiNanoReady}');
  });

  test('app.jsx render do LessonPlan contém supportAiMessage={geminiNanoMessage}', () => {
    expect(appSource).toContain('supportAiMessage={geminiNanoMessage}');
  });

  test('handleGenerateSupportMaterial não exibe toast de erro de fallback', () => {
    expect(appSource).not.toContain("showNotification('Não foi possível gerar o material agora");
  });

  test('handleGenerateSupportMaterial usa factory.generateSupportMaterial', () => {
    expect(appSource).toContain('factory.generateSupportMaterial');
  });

  test('handleGenerateSupportMaterial não usa factory.generateMaterial(payload) como fallback', () => {
    expect(appSource).not.toContain('await factory.generateMaterial(payload)');
  });

  // --- ai-factory.js tests ---

  test('DECISION_CHAINS tem auto: [chrome] e chrome: [chrome]', () => {
    expect(aiFactorySource).toContain("auto: ['chrome']");
    expect(aiFactorySource).toContain("chrome: ['chrome']");
  });

});