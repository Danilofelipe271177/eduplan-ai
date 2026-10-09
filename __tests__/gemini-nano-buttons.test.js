const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  setMockState,
  getMockState,
  getMockCalls,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';

function ensureChromeAI() {
  if (window.ChromeAI) return;
  jest.isolateModules(() => {
    require(CHROME_AI_PATH);
  });
}

const { AIFactory } = require('../app/static/js/services/ai-factory.js');

global.fetch = jest.fn(() => Promise.reject(new Error('offline: rede indisponível no teste')));

beforeEach(() => {
  installChromeAIMocks();
  ensureChromeAI();
  localStorage.clear();
  fetch.mockClear();
});

afterEach(() => {
  uninstallChromeAIMocks();
  localStorage.clear();
});

describe('gemini-nano-buttons', () => {
  describe('cadeia de providers', () => {
    test('DECISION_CHAINS.auto tem exatamente 1 elemento "chrome"', () => {
      const { AIFactory: Factory } = require('../app/static/js/services/ai-factory.js');
      const factory = new Factory();
      const chainNames = factory._chainNames();
      expect(chainNames).toEqual(['chrome']);
    });

    test('DECISION_CHAINS.chrome tem exatamente 1 elemento "chrome"', () => {
      const factory = new AIFactory();
      factory.setProviderPreference('chrome');
      const chainNames = factory._chainNames();
      expect(chainNames).toEqual(['chrome']);
    });
  });

  describe('getProvider', () => {
    test('getProvider resolve ChromeAIProvider quando prompt=readily', async () => {
      setMockState({ prompt: 'readily' });
      const factory = new AIFactory();

      const provider = await factory.getProvider();

      expect(provider).toBeInstanceOf(require('../app/static/js/services/chrome-ai-provider.js').ChromeAIProvider);
      expect(provider.aiEngine).toBe('Gemini Nano (Local)');
    });

    test('getProvider rejeita quando prompt=unavailable', async () => {
      setMockState({ prompt: 'unavailable' });
      const factory = new AIFactory();

      await expect(factory.getProvider()).rejects.toThrow('Nenhum provedor de IA disponível');
    });
  });

  describe('generateMaterial', () => {
    test('generateMaterial resolve via Gemini Nano com JSON válido', async () => {
      setMockState({
        promptReply: JSON.stringify({
          type: 'exercises',
          title: 'Teste',
          questions: [{
            statement: 'Q1',
            options: ['A', 'B', 'C', 'D', 'E'],
            correct_answer: 'A',
            explanation: 'Exp1',
          }],
          answer_key: [{
            number: 1,
            answer: 'A',
            comment: 'Exp1',
          }],
        }),
      });
      const factory = new AIFactory();

      const result = await factory.generateMaterial({
        material_type: 'exercises',
        theme: 'Teste',
        education_level: 'Ensino Médio',
        bncc_code: 'EF07CI07',
        num_questions: 1,
        num_options: 5,
        bloom_level: 1,
      });

      expect(result).toBeDefined();
      expect(result.type).toBe('exercises');
      expect(result.ai_engine).toBe('Gemini Nano (Local)');
    });

    test('generateMaterial rejeita quando Gemini Nano indisponível', async () => {
      setMockState({ prompt: 'unavailable' });
      const factory = new AIFactory();

      await expect(factory.generateMaterial({
        material_type: 'exercises',
        theme: 'Teste',
        education_level: 'Ensino Médio',
        bncc_code: 'EF07CI07',
        num_questions: 1,
        num_options: 5,
        bloom_level: 1,
      })).rejects.toThrow();
    });
  });

  describe('fetch never called', () => {
    test('fetch não é chamado em nenhum cenário', async () => {
      setMockState({ prompt: 'readily', promptReply: JSON.stringify({
        type: 'exercises',
        title: 'Teste',
        questions: [{
          statement: 'Q1',
          options: ['A', 'B', 'C', 'D', 'E'],
          correct_answer: 'A',
          explanation: 'Exp1',
        }],
        answer_key: [{
          number: 1,
          answer: 'A',
          comment: 'Exp1',
        }],
      }) });
      const factory = new AIFactory();

      await factory.getProvider();
      await factory.checkAvailability();
      await factory.generateMaterial({
        material_type: 'exercises',
        theme: 'Teste',
        education_level: 'Ensino Médio',
        bncc_code: 'EF07CI07',
        num_questions: 1,
        num_options: 5,
        bloom_level: 1,
      });

      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('decisionHistory', () => {
    test('decisionHistory nunca contém "cloud" nem "local" com preferência chrome/auto', async () => {
      setMockState({ prompt: 'readily' });
      const factory = new AIFactory();

      await factory.getProvider();

      const providers = factory.decisionHistory.map((d) => d.provider);
      expect(providers).not.toContain('cloud');
      expect(providers).not.toContain('local');
      expect(providers).toEqual(['chrome']);
    });
  });

  describe('checkAvailability', () => {
    test('checkAvailability retorna supported=true quando disponível', async () => {
      setMockState({ prompt: 'readily' });
      const factory = new AIFactory();

      const caps = await factory.checkAvailability();

      expect(caps).toBeDefined();
      expect(caps.supported).toBe(true);
      expect(caps.available).toBe('readily');
      expect(caps.provider).toBe('chrome');
    });
  });

  describe('generateSupportMaterial', () => {
    const baseParams = {
      material_type: 'exercises',
      theme: 'Revolução Industrial',
      education_level: 'Ensino Fundamental 9º ano',
      bncc_code: 'EF09HI02',
      num_questions: 5,
      num_options: 5,
      custom_prompt: 'Dever de casa com 5 questões.',
      rag_context: 'Tema: Revolução Industrial',
    };

    test('resolve via Gemini Nano com JSON válido', async () => {
      setMockState({
        promptReply: JSON.stringify({
          type: 'exercises',
          title: 'Dever de casa — Revolução Industrial',
          questions: [{ statement: 'Q1', options: ['A', 'B', 'C', 'D', 'E'], correct_answer: 'A', explanation: 'E1' }],
          answer_key: [{ number: 1, answer: 'A', comment: 'E1' }],
        }),
      });
      const factory = new AIFactory();

      const result = await factory.generateSupportMaterial(baseParams);

      expect(result).toBeDefined();
      expect(result.status).toBe('success');
      expect(result.type).toBe('exercises');
      expect(result.ai_engine).toBe('Gemini Nano (Local)');
    });

    test('rejeita quando Gemini Nano indisponível (sem fallback)', async () => {
      setMockState({ prompt: 'unavailable' });
      const factory = new AIFactory();

      await expect(factory.generateSupportMaterial(baseParams)).rejects.toThrow();
      expect(fetch).not.toHaveBeenCalled();
    });

    test('usa chain ["chrome"] mesmo com preferência salva "cloud"', async () => {
      setMockState({
        promptReply: JSON.stringify({
          type: 'exercises', title: 'T', questions: [], answer_key: [],
        }),
      });
      const factory = new AIFactory();
      factory.setProviderPreference('cloud');
      localStorage.setItem('eduplan_ai_settings', JSON.stringify({ provider: 'cloud' }));

      const result = await factory.generateSupportMaterial(baseParams);

      expect(result.ai_engine).toBe('Gemini Nano (Local)');
      const providers = factory.decisionHistory.map((d) => d.provider);
      expect(providers).not.toContain('cloud');
      expect(providers).toContain('chrome');
      expect(fetch).not.toHaveBeenCalled();
    });

    test('não persiste a preferência global do usuário', async () => {
      setMockState({
        promptReply: JSON.stringify({
          type: 'exercises', title: 'T', questions: [], answer_key: [],
        }),
      });
      localStorage.setItem('eduplan_ai_settings', JSON.stringify({ provider: 'cloud' }));
      const factory = new AIFactory({ provider: 'chrome' });

      await factory.generateSupportMaterial(baseParams);

      const saved = JSON.parse(localStorage.getItem('eduplan_ai_settings') || '{}');
      expect(saved.provider).toBe('cloud');
    });

    test('envia custom_prompt e rag_context no prompt', async () => {
      setMockState({
        promptReply: JSON.stringify({
          type: 'exercises', title: 'T', questions: [], answer_key: [],
        }),
      });
      const factory = new AIFactory();

      await factory.generateSupportMaterial(baseParams);

      const prompts = getMockState().prompts;
      expect(prompts.length).toBeGreaterThan(0);
      const joined = prompts.join('\n');
      expect(joined).toContain('Dever de casa com 5 questões.');
      expect(joined).toContain('Tema: Revolução Industrial');
    });
  });
});