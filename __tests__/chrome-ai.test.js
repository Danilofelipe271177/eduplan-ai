const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  setMockState,
  getMockCalls,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';
const LEGACY_GLOBALS = [
  'ChromeAI',
  'checkChromeAICapabilities',
  'testChromeAIConnection',
  'generateWithChromeAI',
];

function dropGlobal(name) {
  const holders = [window, global, globalThis];
  for (const holder of holders) {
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

function dropApis(names) {
  names.forEach(dropGlobal);
}

function loadChromeAI() {
  jest.resetModules();
  require(CHROME_AI_PATH);
  return window.ChromeAI;
}

function flushImmediate() {
  return new Promise((resolve) => setImmediate(resolve));
}

describe('chrome-ai.js', () => {
  beforeEach(() => {
    installChromeAIMocks();
    loadChromeAI();
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    dropApis(LEGACY_GLOBALS);
  });

  describe('detectCapabilities', () => {
    test('prompt readily retorna supported com mensagem de prontidão', async () => {
      const caps = await window.ChromeAI.detectCapabilities();

      expect(caps.supported).toBe(true);
      expect(caps.prompt.supported).toBe(true);
      expect(caps.prompt.availability).toBe('available');
      expect(typeof caps.message).toBe('string');
      expect(caps.message).toMatch(/Gemini Nano pronto/);
      expect(caps.hardware.desktopOk).toBe(true);
      expect(typeof caps.defaultTemperature).toBe('number');
      expect(typeof caps.maxTopK).toBe('number');
      expect(typeof caps.defaultTopK).toBe('number');
    });

    test('prompt unavailable retorna not supported com mensagem', async () => {
      setMockState({ prompt: 'unavailable' });

      const caps = await window.ChromeAI.detectCapabilities();

      expect(caps.supported).toBe(false);
      expect(caps.prompt.supported).toBe(false);
      expect(caps.prompt.availability).toBe('unavailable');
      expect(typeof caps.message).toBe('string');
      expect(caps.message.length).toBeGreaterThan(0);
      expect(caps.message).toMatch(/Gemini Nano/);
    });

    test('sem window.LanguageModel retorna not supported sem lancar', async () => {
      uninstallChromeAIMocks();

      const caps = await window.ChromeAI.detectCapabilities();

      expect(caps.supported).toBe(false);
      expect(caps.prompt.supported).toBe(false);
      expect(caps.prompt.availability).toBe('unavailable');
      expect(caps.message).toMatch(/Prompt API não encontrada/);
      expect(caps.summarizer.supported).toBe(false);
      expect(caps.writer.supported).toBe(false);
      expect(caps.rewriter.supported).toBe(false);
      expect(caps.translator.supported).toBe(false);
    });
  });

  describe('checkChromeAICapabilities (legado)', () => {
    test('retorna shape legado com vocabulário readily', async () => {
      const caps = await window.checkChromeAICapabilities();

      expect(caps).toEqual(
        expect.objectContaining({
          available: 'readily',
          status: 'readily',
          supported: true,
          message: expect.any(String),
        })
      );
      expect(typeof caps.message).toBe('string');
      expect(caps.message.length).toBeGreaterThan(0);
      expect(caps.capabilities.available).toBe('readily');
    });

    test('after-download vira after-download no vocabulário legado', async () => {
      setMockState({ prompt: 'after-download' });

      const caps = await window.checkChromeAICapabilities();

      expect(caps.available).toBe('after-download');
      expect(caps.status).toBe('after-download');
      expect(caps.supported).toBe(true);
    });

    test('unavailable vira no no vocabulário legado', async () => {
      setMockState({ prompt: 'unavailable' });

      const caps = await window.checkChromeAICapabilities();

      expect(caps.available).toBe('no');
      expect(caps.supported).toBe(false);
      expect(typeof caps.message).toBe('string');
    });

    test('sem API retorna available no com mensagem orientativa', async () => {
      uninstallChromeAIMocks();

      const caps = await window.checkChromeAICapabilities();

      expect(caps).toEqual(
        expect.objectContaining({
          available: 'no',
          status: 'unavailable',
          supported: false,
          message: expect.stringMatching(/Prompt API não encontrada/),
        })
      );
      expect(caps.capabilities.available).toBe('no');
    });
  });

  describe('generateWithChromeAI', () => {
    test('retorna resposta simples e emite progresso de stream', async () => {
      const events = [];

      const out = await window.ChromeAI.generateWithChromeAI('Olá', '', (p) => events.push(p));

      expect(typeof out).toBe('string');
      expect(out).toBe('OK');
      expect(events.length).toBeGreaterThan(0);
      expect(events.filter((e) => e.type === 'stream').length).toBeGreaterThan(0);
      expect(events.find((e) => e.type === 'stream').fullText).toBe('OK');
    });

    test('streaming multi-chunk concatena chunks e reporta fullText', async () => {
      setMockState({ streamChunks: ['Olá', ' ', 'mundo'] });
      const events = [];

      const out = await window.ChromeAI.generateWithChromeAI('cumprimente', '', (p) => events.push(p));

      expect(out).toBe('Olá mundo');
      const streamEvents = events.filter((e) => e.type === 'stream');
      expect(streamEvents.length).toBe(3);
      expect(streamEvents.map((e) => e.chunk)).toEqual(['Olá', ' ', 'mundo']);
      expect(streamEvents[streamEvents.length - 1].fullText).toBe('Olá mundo');
    });

    test('monitor de download emite onProgress com percent', async () => {
      setMockState({ downloadProgress: { loaded: 45, total: 100 } });
      const events = [];

      await window.ChromeAI.generateWithChromeAI('Olá', '', (p) => events.push(p));
      await flushImmediate();

      const download = events.find((e) => e.type === 'download');
      expect(download).toBeDefined();
      expect(download.percent).toBe(45);
      expect(download.loaded).toBe(45);
      expect(download.total).toBe(100);
    });

    test('monitor aceita o formato real da spec (loaded 0..1, sem total)', async () => {
      setMockState({ downloadProgress: { loaded: 0.42 } });
      const events = [];

      await window.ChromeAI.generateWithChromeAI('Olá', '', (p) => events.push(p));
      await flushImmediate();

      const download = events.find((e) => e.type === 'download');
      expect(download).toBeDefined();
      expect(download.percent).toBe(42);
      expect(download.loaded).toBe(0.42);
      expect(download.total).toBeUndefined();
    });

    test('monitor reporta 100% quando loaded chega a 1 (fim do download)', async () => {
      setMockState({ downloadProgress: { loaded: 1 } });
      const events = [];

      await window.ChromeAI.generateWithChromeAI('Olá', '', (p) => events.push(p));
      await flushImmediate();

      const download = events.find((e) => e.type === 'download');
      expect(download).toBeDefined();
      expect(download.percent).toBe(100);
      expect(download.loaded).toBe(1);
    });

    test('monitor ignora evento de download sem loaded numérico', async () => {
      setMockState({ downloadProgress: { type: 'downloadprogress' } });
      const events = [];
      const out = await window.ChromeAI.generateWithChromeAI('Olá', '', (p) => events.push(p));
      await flushImmediate();

      expect(out).toBe('OK');
      expect(events.find((e) => e.type === 'download')).toBeUndefined();
    });

    test('createError faz a chamada rejeitar', async () => {
      setMockState({ createError: 'falha simulada de sessão' });

      await expect(window.ChromeAI.generateWithChromeAI('Olá')).rejects.toThrow(
        'falha simulada de sessão'
      );
    });

    test('sem Prompt API a chamada rejeita com mensagem clara', async () => {
      uninstallChromeAIMocks();

      await expect(window.ChromeAI.generateWithChromeAI('Olá')).rejects.toThrow(
        /Prompt API do Chrome/
      );
    });

    test('sessão é destruída ao final da chamada', async () => {
      const out = await window.ChromeAI.generateWithChromeAI('Olá');

      expect(out).toBe('OK');
      const destroyed = getMockCalls().destroyed;
      expect(destroyed.length).toBeGreaterThanOrEqual(1);
      expect(destroyed[0].destroyed).toBe(true);
    });
  });

  describe('summarizeText', () => {
    test('retorna string quando o resumo passa no gate', async () => {
      const out = await window.ChromeAI.summarizeText(
        'A fotossíntese é o processo pelo qual as plantas convertem luz solar em energia química, produzindo glicose e oxigênio a partir de gás carbônico e água.'
      );

      expect(typeof out).toBe('string');
      expect(out).toBe('Resumo simulado.');
    });

    test('summarizer unavailable retorna null', async () => {
      setMockState({ summarizer: 'unavailable' });

      const out = await window.ChromeAI.summarizeText('Texto longo demais para virar resumo.');

      expect(out).toBeNull();
    });

    test('resposta igual ao input reprova no gate e retorna null', async () => {
      const out = await window.ChromeAI.summarizeText('Resumo simulado.');

      expect(out).toBeNull();
    });

    test('resposta vazia reprova no gate e retorna null', async () => {
      setMockState({ summarizerReply: '   ' });

      const out = await window.ChromeAI.summarizeText('Texto longo demais para virar resumo.');

      expect(out).toBeNull();
    });

    test('entrada inválida retorna null', async () => {
      expect(await window.ChromeAI.summarizeText('')).toBeNull();
      expect(await window.ChromeAI.summarizeText(null)).toBeNull();
    });
  });

  describe('writeText / rewriteText / translateText', () => {
    test('APIs presentes retornam string', async () => {
      const written = await window.ChromeAI.writeText('Escreva uma introdução sobre fotossíntese');
      const rewritten = await window.ChromeAI.rewriteText('Texto de origem para reescrita.');
      const translated = await window.ChromeAI.translateText('Olá mundo', 'pt', 'en');

      expect(typeof written).toBe('string');
      expect(written).toBe('Texto escrito.');
      expect(typeof rewritten).toBe('string');
      expect(rewritten).toBe('Texto reescrito.');
      expect(typeof translated).toBe('string');
      expect(translated).toBe('Translated.');
    });

    test('APIs ausentes retornam null', async () => {
      uninstallChromeAIMocks();

      expect(await window.ChromeAI.writeText('Escreva uma introdução')).toBeNull();
      expect(await window.ChromeAI.rewriteText('Texto de origem.')).toBeNull();
      expect(await window.ChromeAI.translateText('Olá mundo', 'pt', 'en')).toBeNull();
    });

    test('API indisponível retorna null', async () => {
      setMockState({ writer: 'unavailable', rewriter: 'unavailable', translator: 'unavailable' });

      expect(await window.ChromeAI.writeText('Escreva uma introdução')).toBeNull();
      expect(await window.ChromeAI.rewriteText('Texto de origem.')).toBeNull();
      expect(await window.ChromeAI.translateText('Olá mundo', 'pt', 'en')).toBeNull();
    });
  });

  describe('sonda de disponibilidade (falsos positivos)', () => {
    test('availability() e capabilities() lançando não podem virar available', async () => {
      setMockState({
        availabilityError: 'sonda indisponível',
        capabilitiesError: 'sonda indisponível',
      });

      const caps = await window.ChromeAI.detectCapabilities();

      expect(caps.prompt.availability).not.toBe('available');
      expect(caps.prompt.availability).not.toBe('readily');
      expect(typeof caps.message).toBe('string');
      expect(caps.message.length).toBeGreaterThan(0);
    });

    test('checkChromeAICapabilities legado não afirma readily quando a sonda falha', async () => {
      setMockState({
        availabilityError: 'sonda indisponível',
        capabilitiesError: 'sonda indisponível',
      });

      const caps = await window.ChromeAI.checkChromeAICapabilities();

      expect(caps.available).not.toBe('readily');
      expect(caps.status).not.toBe('readily');
      expect(caps.message).toMatch(/Gemini Nano|Chrome/);
    });

    test('lateral API com availability() lançando também não vira available', async () => {
      setMockState({ availabilityError: 'sonda indisponível' });

      const caps = await window.ChromeAI.detectCapabilities();

      expect(caps.summarizer.availability).not.toBe('available');
      expect(caps.writer.availability).not.toBe('available');
      expect(caps.rewriter.availability).not.toBe('available');
      expect(caps.translator.availability).not.toBe('available');
    });

    test('sonde ok (readily) continua como available', async () => {
      const caps = await window.ChromeAI.detectCapabilities();

      expect(caps.prompt.availability).toBe('available');
      expect(caps.summarizer.availability).toBe('available');
    });
  });

  describe('barramento global de progresso de download', () => {
    test('listener de ChromeAI.onProgress recebe o download do teste de conexão (buildMonitor com callback null)', async () => {
      setMockState({ downloadProgress: { loaded: 60, total: 100 } });
      const events = [];
      const unsubscribe = window.ChromeAI.onProgress((payload) => events.push(payload));

      try {
        const result = await window.ChromeAI.testChromeAIConnection();
        await flushImmediate();

        expect(result.success).toBe(true);
        const download = events.find((event) => event.type === 'download');
        expect(download).toBeDefined();
        expect(download.percent).toBe(60);
        expect(download.loaded).toBe(60);
        expect(download.total).toBe(100);
      } finally {
        unsubscribe();
      }
    });

    test('evento chromeai:progress é disparado no window para o mesmo caminho', async () => {
      setMockState({ downloadProgress: { loaded: 0.42 } });
      const received = [];
      const onEvent = (event) => received.push(event.detail);
      window.addEventListener('chromeai:progress', onEvent);

      try {
        const result = await window.ChromeAI.testChromeAIConnection();
        await flushImmediate();

        expect(result.success).toBe(true);
        const download = received.find((event) => event && event.type === 'download');
        expect(download).toBeDefined();
        expect(download.percent).toBe(42);
        expect(download.loaded).toBe(0.42);
      } finally {
        window.removeEventListener('chromeai:progress', onEvent);
      }
    });

    test('unsubscribe remove o listener do barramento', async () => {
      setMockState({ downloadProgress: { loaded: 50, total: 100 } });
      const events = [];
      const unsubscribe = window.ChromeAI.onProgress((payload) => events.push(payload));
      unsubscribe();

      await window.ChromeAI.testChromeAIConnection();
      await flushImmediate();

      expect(events.length).toBe(0);
    });

    test('onProgress com listener inválido devolve função de descadastro sem lançar', () => {
      expect(typeof window.ChromeAI.onProgress(null)).toBe('function');
      expect(typeof window.ChromeAI.onProgress('nao-e-funcao')).toBe('function');
    });

    test('callback local e barramento recebem o mesmo percentual no caminho com callback', async () => {
      setMockState({ downloadProgress: { loaded: 45, total: 100 } });
      const localEvents = [];
      const busEvents = [];
      const unsubscribe = window.ChromeAI.onProgress((payload) => busEvents.push(payload));

      try {
        await window.ChromeAI.generateWithChromeAI('Olá', '', (payload) => localEvents.push(payload));
        await flushImmediate();

        const local = localEvents.find((event) => event.type === 'download');
        const bus = busEvents.find((event) => event.type === 'download');
        expect(local).toBeDefined();
        expect(bus).toBeDefined();
        expect(bus.percent).toBe(local.percent);
        expect(bus.percent).toBe(45);
      } finally {
        unsubscribe();
      }
    });
  });

  describe('isReady', () => {
    test('true após detecção com prompt readily', async () => {
      await window.ChromeAI.detectCapabilities();

      expect(window.ChromeAI.isReady()).toBe(true);
    });

    test('false após detecção com prompt unavailable', async () => {
      setMockState({ prompt: 'unavailable' });

      await window.ChromeAI.detectCapabilities();

      expect(window.ChromeAI.isReady()).toBe(false);
    });

    test('false quando a Prompt API não existe', async () => {
      uninstallChromeAIMocks();

      expect(window.ChromeAI.isReady()).toBe(false);
    });
  });
});
