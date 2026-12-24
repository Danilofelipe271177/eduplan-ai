const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  setMockState,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';
const SETTINGS_KEY = 'eduplan_ai_settings';

const { AIFactory } = require('../app/static/js/services/ai-factory.js');
const { ChromeAIProvider } = require('../app/static/js/services/chrome-ai-provider.js');

global.fetch = jest.fn(() => Promise.reject(new Error('offline: rede indisponível no teste')));

function dropWindow(name) {
  for (const holder of [window, global, globalThis]) {
    if (!holder) continue;
    try {
      delete holder[name];
    } catch (err) {
      try {
        holder[name] = undefined;
      } catch (err2) {}
    }
  }
}

function removeChromeAI() {
  dropWindow('ChromeAI');
}

function ensureChromeAI() {
  if (window.ChromeAI) return;
  jest.isolateModules(() => {
    require(CHROME_AI_PATH);
  });
}

describe('ai-factory.js', () => {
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

  describe('instanciação', () => {
    test('AIFactory instancia sem erro (regressão de bug de sintaxe)', () => {
      const factory = new AIFactory();

      expect(factory).toBeInstanceOf(AIFactory);
      expect(typeof factory.getProvider).toBe('function');
      expect(typeof factory.checkAvailability).toBe('function');
      expect(typeof factory.generateObjectives).toBe('function');
      expect(typeof factory.refineField).toBe('function');
      expect(factory.getProviderPreference()).toBe('chrome');
      expect(factory.decisionHistory).toEqual([]);
    });

    test('preferência padrão é chrome quando não há settings armazenados', () => {
      const factory = new AIFactory();

      expect(factory.getProviderPreference()).toBe('chrome');
      expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
    });
  });

  describe('persistência de preferência', () => {
    test('setProviderPreference persiste preservando ollamaUrl e ollamaModel', () => {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ ollamaUrl: 'http://localhost:11434', ollamaModel: 'llama3.1' })
      );
      const factory = new AIFactory();

      for (const preference of ['chrome', 'auto', 'local', 'cloud']) {
        expect(factory.setProviderPreference(preference)).toBe(preference);

        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        expect(saved.provider).toBe(preference);
        expect(saved.ollamaUrl).toBe('http://localhost:11434');
        expect(saved.ollamaModel).toBe('llama3.1');
      }

      const reloaded = new AIFactory();
      expect(reloaded.getProviderPreference()).toBe('cloud');
    });

    test('preferência inválida é ignorada', () => {
      const factory = new AIFactory();
      factory.setProviderPreference('local');

      expect(factory.setProviderPreference('banana')).toBe('local');
      expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)).provider).toBe('local');
    });
  });

  describe('cadeia de providers', () => {
    test('pref auto com ChromeAI disponível resolve ChromeAIProvider', async () => {
      const factory = new AIFactory({ provider: 'auto' });

      const provider = await factory.getProvider();

      expect(provider).toBeInstanceOf(ChromeAIProvider);
      expect(provider.constructor.name).toBe('ChromeAIProvider');
      expect(provider.name).toBe('chrome');
      expect(provider.aiEngine).toBe('Gemini Nano (Local)');
    });

    test('pref chrome com ChromeAI disponível resolve ChromeAIProvider', async () => {
      const factory = new AIFactory();
      factory.setProviderPreference('chrome');

      const provider = await factory.getProvider();

      expect(provider).toBeInstanceOf(ChromeAIProvider);
    });

    test('prompt unavailable em auto rejeita (chrome é exclusivo, sem fallback)', async () => {
      setMockState({ prompt: 'unavailable' });
      const factory = new AIFactory({ provider: 'auto' });

      await expect(factory.getProvider()).rejects.toThrow(/Nenhum provedor de IA disponível/);
    });

    test('refineField usa o provider ChromeAI e devolve refined_value', async () => {
      setMockState({ promptReply: 'Novo valor refinado pelo Gemini Nano.' });
      const factory = new AIFactory({ provider: 'auto' });

      const result = await factory.refineField({
        field_key: 'objetivo',
        current_value: 'valor antigo',
        instruction: 'torne mais específico',
      });

      expect(result).toEqual({
        status: 'success',
        refined_value: 'Novo valor refinado pelo Gemini Nano.',
        ai_engine: 'Gemini Nano (Local)',
      });
    });
  });

  describe('checkAvailability', () => {
    test('retorna objeto coerente com provider escolhido', async () => {
      const factory = new AIFactory({ provider: 'auto' });

      const caps = await factory.checkAvailability();

      expect(typeof caps).toBe('object');
      expect(caps).not.toBeNull();
      expect(caps.provider).toBe('chrome');
      expect(caps.supported).toBe(true);
      expect(typeof caps.message).toBe('string');
    });

    test('sem nenhum provider local disponível não lança exceção', async () => {
      removeChromeAI();
      uninstallChromeAIMocks();
      const factory = new AIFactory({ provider: 'auto' });

      const caps = await factory.checkAvailability();

      expect(typeof caps).toBe('object');
      expect(caps).not.toBeNull();
      expect(caps.supported).toBe(false);
      expect(caps.available).toBe('no');
      expect(typeof caps.message).toBe('string');
      // auto/chrome é exclusivo: sem Chrome, não sonda cloud nem rede
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('fallback pedagógico local (preferência explícita local)', () => {
    test('generateObjectives resolve pelo LocalAI com preferência local', async () => {
      removeChromeAI();
      uninstallChromeAIMocks();
      const factory = new AIFactory({ provider: 'local' });

      const objectives = await factory.generateObjectives({
        skill_codes: ['EF07CI07'],
        theme: 'Fotossíntese',
        bloom_level: 4,
      });

      expect(Array.isArray(objectives)).toBe(true);
      expect(objectives.length).toBeGreaterThan(0);
      expect(objectives[0].codigo).toBe('EF07CI07');
      expect(objectives[0].bloomLevel).toBe(4);
      expect(objectives[0].bloomLabel).toBe('Analisar');
      const last = factory.decisionHistory[factory.decisionHistory.length - 1];
      expect(last.provider).toBe('local');
    });

    test('refineField resolve pelo LocalAI com preferência local', async () => {
      removeChromeAI();
      uninstallChromeAIMocks();
      const factory = new AIFactory({ provider: 'local' });

      const result = await factory.refineField({
        field_key: 'objetivo',
        current_value: ' valor  antigo ',
        instruction: 'torne mais específico',
      });

      expect(result.status).toBe('success');
      expect(result.refined_value).toBe('valor antigo');
      expect(result.ai_engine).toBe('Fallback Pedagógico Local');
    });
  });

  describe('quando todos os providers falham', () => {
    test('uploadContext rejeita com erro claro', async () => {
      removeChromeAI();
      uninstallChromeAIMocks();
      const factory = new AIFactory({ provider: 'auto' });

      await expect(factory.uploadContext({})).rejects.toThrow(/Nenhum provedor de IA disponível/);
    });

    test('a falha reporta o provider e a causa, não uma exceção estranha', async () => {
      removeChromeAI();
      uninstallChromeAIMocks();
      const factory = new AIFactory({ provider: 'auto' });

      const error = await factory.uploadContext({}).catch((e) => e);

      expect(error).toBeInstanceOf(Error);
      // auto/chrome exclusivo: sem Chrome, erro claro sem tentar cloud/rede
      expect(error.message).toMatch(/Nenhum provedor de IA disponível/);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('preferência padrão Chrome AI', () => {
    test('getProviderPreference padrão é chrome quando não há setting salvo', () => {
      // Sem nenhuma entrada no localStorage, a preferência deve ser 'chrome'
      localStorage.clear();
      const factory = new AIFactory();

      expect(factory.getProviderPreference()).toBe('chrome');
      expect(localStorage.getItem('eduplan_ai_settings')).toBeNull();
    });

    test('cadeia auto com Chrome disponível resolve ChromeAIProvider (chrome vem primeiro)', async () => {
      // Com ChromeAI mockado e disponível, a preferência 'auto' deve retornar ChromeAIProvider
      const factory = new AIFactory({ provider: 'auto' });

      const provider = await factory.getProvider();

      // Chrome deve ser o primeiro da cadeia auto: ['chrome', 'cloud', 'local']
      expect(provider).toBeInstanceOf(ChromeAIProvider);
      expect(provider.name).toBe('chrome');
    });

    test('preferência chrome sem fallback: Chrome indisponível rejeita', async () => {
      setMockState({ prompt: 'unavailable' });

      const factory = new AIFactory({ provider: 'chrome' });

      await expect(factory.getProvider()).rejects.toThrow(/Nenhum provedor de IA disponível/);
    });
  });

  describe('barramento de progresso de download', () => {
    test('factory.onProgress recebe o download capturado pelo teste de conexão (buildMonitor com callback null)', async () => {
      setMockState({ downloadProgress: { loaded: 75, total: 100 } });
      const factory = new AIFactory({ provider: 'auto' });
      const events = [];
      factory.onProgress((progress) => events.push(progress));

      const result = await window.ChromeAI.testChromeAIConnection();
      await new Promise((resolve) => setImmediate(resolve));

      expect(result.success).toBe(true);
      const download = events.find((event) => event.type === 'download');
      expect(download).toBeDefined();
      expect(download.percent).toBe(75);
      expect(download.loaded).toBe(75);
      expect(download.total).toBe(100);
    });

    test('download do caminho do provider chega uma única vez ao callback da factory', async () => {
      setMockState({
        downloadProgress: { loaded: 45, total: 100 },
        promptReply: JSON.stringify([
          { codigo: 'EF07CI07', descricao: 'Fotossíntese', bloomLevel: 3, bloomLabel: 'Aplicar', verbo: 'Aplicar' },
        ]),
      });
      const factory = new AIFactory({ provider: 'auto' });
      const events = [];
      factory.onProgress((progress) => events.push(progress));

      await factory.generateObjectives({
        skill_codes: ['EF07CI07'],
        theme: 'Fotossíntese',
        bloom_level: 3,
      });
      await new Promise((resolve) => setImmediate(resolve));

      const downloads = events.filter((event) => event.type === 'download');
      expect(downloads.length).toBe(1);
      expect(downloads[0].percent).toBe(45);
    });
  });

  describe('medição de uso de IA do piloto', () => {
    function factoryComProvedor(nome, resultado) {
      const factory = new AIFactory({ provider: 'auto' });
      factory._resolveProviders = async () => [{
        name: nome,
        instance: { generateLessonPlan: async () => resultado }
      }];
      return factory;
    }

    afterEach(() => { delete window.DocenteConta; });

    test('sucesso Nano registra uso uma vez', async () => {
      window.DocenteConta = { registrarUsoIa: jest.fn() };
      const plano = { title: 'Plano', ai_engine: 'Gemini Nano (Local)' };
      const factory = factoryComProvedor('chrome', plano);
      await expect(factory.generateLessonPlan({})).resolves.toBe(plano);
      expect(window.DocenteConta.registrarUsoIa).toHaveBeenCalledTimes(1);
      expect(window.DocenteConta.registrarUsoIa).toHaveBeenCalledWith(plano);
    });

    test('fallback local determinístico não registra', async () => {
      window.DocenteConta = { registrarUsoIa: jest.fn() };
      const factory = factoryComProvedor('local', { title: 'Plano', fallback: true });
      await factory.generateLessonPlan({});
      expect(window.DocenteConta.registrarUsoIa).not.toHaveBeenCalled();
    });

    test('falha do registro não quebra a geração', async () => {
      window.DocenteConta = { registrarUsoIa: jest.fn(() => { throw new Error('ponte fora'); }) };
      const plano = { title: 'Plano', ai_engine: 'Gemini Nano (Local)' };
      const factory = factoryComProvedor('chrome', plano);
      await expect(factory.generateLessonPlan({})).resolves.toBe(plano);
    });
  });
});
