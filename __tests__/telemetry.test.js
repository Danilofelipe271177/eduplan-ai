// Telemetria de latência (OT1) — medição fim-a-fim das gerações de IA.
// Cobre: registro de sucesso/falha, avg/p50/p95, bound do histórico,
// persistência em localStorage tolerante a JSON inválido, bridge e getStats.

const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  setMockState,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';
const TELEMETRY_KEY = 'eduplan_ai_telemetry';

const { AIFactory } = require('../app/static/js/services/ai-factory.js');

global.fetch = jest.fn(() => Promise.reject(new Error('offline: rede indisponível no teste')));

const OBJECTIVES_REPLY = JSON.stringify([
  {
    codigo: 'EF07CI07',
    descricao: 'Compreender e mobilizar os conceitos centrais da fotossíntese.',
    bloomLevel: 3,
    bloomLabel: 'Aplicar',
    verbo: 'Aplicar',
  },
]);

const OBJECTIVES_PARAMS = {
  skill_codes: ['EF07CI07'],
  theme: 'Fotossíntese',
  bloom_level: 3,
};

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

function ensureChromeAI() {
  if (window.ChromeAI) return;
  jest.isolateModules(() => {
    require(CHROME_AI_PATH);
  });
}

async function waitForBootstrap(timeoutMs = 3000) {
  const pending = window.__EduPlanAI_READY__;
  if (!pending) return null;
  return Promise.race([
    Promise.resolve(pending).catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

describe('telemetria da AIFactory', () => {
  beforeEach(() => {
    installChromeAIMocks();
    ensureChromeAI();
    localStorage.clear();
    fetch.mockClear();
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    localStorage.clear();
    jest.restoreAllMocks();
    dropWindow('__EduPlanAI__');
    dropWindow('__EduPlanAI_READY__');
  });

  test('operação bem-sucedida registra duração e lastOperation', async () => {
    setMockState({ promptReply: OBJECTIVES_REPLY });
    const factory = new AIFactory({ provider: 'auto' });

    const objectives = await factory.generateObjectives(OBJECTIVES_PARAMS);

    expect(Array.isArray(objectives)).toBe(true);
    expect(objectives.length).toBeGreaterThan(0);

    const tel = factory.getTelemetry();
    expect(tel.totalOperations).toBe(1);
    expect(tel.durations.length).toBe(1);
    expect(tel.lastOperation).not.toBeNull();
    expect(tel.lastOperation.method).toBe('generateObjectives');
    expect(tel.lastOperation.provider).toBe('chrome');
    expect(tel.lastOperation.ok).toBe(true);
    expect(typeof tel.lastOperation.ms).toBe('number');
    expect(tel.lastOperation.at).toBeGreaterThan(0);
    expect(tel.chromeSessions).toBeGreaterThanOrEqual(1);
    expect(typeof tel.avgLatencyMsPorProvider.chrome).toBe('number');
    expect(tel.p50).toBeGreaterThanOrEqual(0);
    expect(tel.p95).toBeGreaterThanOrEqual(tel.p50);
  });

  test('falha de provider também registra tentativa (provider + duração)', async () => {
    setMockState({ createError: 'boom' });
    const factory = new AIFactory({ provider: 'auto' });

    const objectives = await factory.generateObjectives(OBJECTIVES_PARAMS);
    expect(objectives.length).toBeGreaterThan(0);

    const tel = factory.getTelemetry();
    expect(tel.totalOperations).toBe(1);
    expect(tel.lastOperation.method).toBe('generateObjectives');
    expect(tel.lastOperation.provider).toBe('local');
    expect(tel.lastOperation.ok).toBe(true);
    // A tentativa do chrome (que falhou) foi registrada com duração
    expect(typeof tel.avgLatencyMsPorProvider.chrome).toBe('number');
    expect(typeof tel.avgLatencyMsPorProvider.cloud).toBe('number');
    expect(tel.localSessions).toBeGreaterThanOrEqual(1);
  });

  test('quando todos os providers falham a operação registra ok=false e o erro', async () => {
    const factory = new AIFactory({ provider: 'auto' });

    const error = await factory.uploadContext({}).catch((err) => err);

    expect(error).toBeInstanceOf(Error);
    const tel = factory.getTelemetry();
    expect(tel.totalOperations).toBe(1);
    expect(tel.lastOperation.method).toBe('uploadContext');
    expect(tel.lastOperation.ok).toBe(false);
    expect(tel.lastOperation.error).toMatch(/uploadContext falhou em todos os provedores/);
    expect(typeof tel.avgLatencyMsPorProvider.chrome).toBe('number');
  });

  test('getTelemetry calcula avg, p50 e p95 corretamente', () => {
    const factory = new AIFactory();
    [10, 20, 30, 40, 100].forEach((ms) => {
      factory.recordSessionResult({
        method: 'generateLessonPlan',
        provider: 'chrome',
        ms,
        providerMs: ms,
        ok: true,
      });
    });

    const tel = factory.getTelemetry();
    expect(tel.totalOperations).toBe(5);
    expect(tel.avgLatencyMs).toBe(40);
    expect(tel.p50).toBe(30);
    expect(tel.p95).toBe(100);
    expect(tel.lastOperation.ms).toBe(100);
    expect(tel.avgLatencyMsPorProvider.chrome).toBe(40);
    expect(tel.avgLatencyMsPorProvider.cloud).toBe(0);
  });

  test('latência fim-a-fim é medida com performance.now()', async () => {
    setMockState({ promptReply: OBJECTIVES_REPLY });
    const originalNow = performance.now;
    let clock = 0;
    performance.now = () => (clock += 17);
    try {
      const factory = new AIFactory({ provider: 'auto' });
      await factory.generateObjectives(OBJECTIVES_PARAMS);

      const tel = factory.getTelemetry();
      expect(tel.lastOperation.ms).toBeGreaterThan(0);
      expect(tel.lastOperation.ms % 17).toBe(0);
      expect(tel.durations[0]).toBe(tel.lastOperation.ms);
    } finally {
      performance.now = originalNow;
    }
  });

  test('histórico de durações é limitado (bound de 100 amostras)', () => {
    const factory = new AIFactory();
    for (let i = 1; i <= 150; i += 1) {
      factory.recordSessionResult({
        method: 'generateLessonPlan',
        provider: 'chrome',
        ms: i,
        providerMs: i,
        ok: true,
      });
    }

    const tel = factory.getTelemetry();
    expect(tel.totalOperations).toBe(150);
    expect(tel.durations.length).toBe(100);
    expect(tel.durations[0]).toBe(51);
    expect(tel.durations[99]).toBe(150);

    const persisted = JSON.parse(localStorage.getItem(TELEMETRY_KEY));
    expect(persisted.durations.length).toBe(20);
    expect(persisted.providerDurations.chrome.length).toBe(20);
    expect(persisted.totalOperations).toBe(150);
  });

  test('persiste um resumo pequeno e restaura no boot da próxima instância', async () => {
    setMockState({ promptReply: OBJECTIVES_REPLY });
    const factory = new AIFactory({ provider: 'auto' });
    await factory.generateObjectives(OBJECTIVES_PARAMS);

    const raw = localStorage.getItem(TELEMETRY_KEY);
    expect(raw).toBeTruthy();

    const restored = new AIFactory();
    const tel = restored.getTelemetry();
    expect(tel.totalOperations).toBe(1);
    expect(tel.lastOperation.method).toBe('generateObjectives');
    expect(tel.lastOperation.ok).toBe(true);
    expect(tel.durations.length).toBe(1);
    expect(tel.chromeSessions).toBe(1);
  });

  test('localStorage com JSON inválido não quebra a telemetria', () => {
    localStorage.setItem(TELEMETRY_KEY, '{oops');

    let factory = null;
    expect(() => {
      factory = new AIFactory();
    }).not.toThrow();

    let tel = factory.getTelemetry();
    expect(tel.totalOperations).toBe(0);
    expect(tel.durations).toEqual([]);
    expect(tel.lastOperation).toBeNull();

    localStorage.setItem(
      TELEMETRY_KEY,
      JSON.stringify({ durations: 'nope', lastOperation: 42, providerDurations: 'x', totalOperations: 'muitas' })
    );
    expect(() => {
      factory = new AIFactory();
    }).not.toThrow();

    tel = factory.getTelemetry();
    expect(tel.totalOperations).toBe(0);
    expect(tel.durations).toEqual([]);
    expect(tel.lastOperation).toBeNull();
    expect(tel.avgLatencyMsPorProvider).toEqual({ chrome: 0, cloud: 0, local: 0 });

    localStorage.setItem(TELEMETRY_KEY, JSON.stringify({ durations: [10, 'x', null, -5, 20] }));
    factory = new AIFactory();
    tel = factory.getTelemetry();
    expect(tel.durations).toEqual([10, 20]);
    expect(tel.avgLatencyMs).toBe(15);
  });

  test('campos legados de getTelemetry continuam presentes', async () => {
    setMockState({ promptReply: OBJECTIVES_REPLY });
    const factory = new AIFactory({ provider: 'auto' });
    await factory.generateObjectives(OBJECTIVES_PARAMS);

    const tel = factory.getTelemetry();
    expect(typeof tel.localUsage).toBe('number');
    expect(typeof tel.cloudUsage).toBe('number');
    expect(typeof tel.fallbackRate).toBe('number');
    expect(typeof tel.avgLatency).toBe('number');
    expect(typeof tel.totalSessions).toBe('number');
    expect(Array.isArray(tel.decisionHistory)).toBe(true);
    expect(typeof tel.totalOperations).toBe('number');
    expect(typeof tel.avgLatencyMs).toBe('number');
    expect(typeof tel.p50).toBe('number');
    expect(typeof tel.p95).toBe('number');
    expect(typeof tel.chromeSessions).toBe('number');
    expect(typeof tel.cloudSessions).toBe('number');
    expect(typeof tel.localSessions).toBe('number');
  });
});

describe('bridge window.__EduPlanAI__', () => {
  beforeEach(() => {
    installChromeAIMocks();
    ensureChromeAI();
    localStorage.clear();
    fetch.mockClear();
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    localStorage.clear();
    dropWindow('__EduPlanAI__');
    dropWindow('__EduPlanAI_READY__');
  });

  test('getTelemetry do bridge devolve o shape da factory', async () => {
    await jest.isolateModules(async () => {
      require(CHROME_AI_PATH);
      require('../app/static/js/services/ai-bootstrap.js');
    });
    await waitForBootstrap();

    const bridge = window.__EduPlanAI__;
    expect(bridge).toBeDefined();
    expect(typeof bridge.getTelemetry).toBe('function');

    bridge.factory = new AIFactory();
    const tel = bridge.getTelemetry();

    expect(tel).not.toBeNull();
    expect(tel.totalOperations).toBe(0);
    expect(tel.lastOperation).toBeNull();
    expect(tel.avgLatencyMsPorProvider).toEqual({ chrome: 0, cloud: 0, local: 0 });
    expect(typeof tel.p50).toBe('number');
    expect(typeof tel.p95).toBe('number');
  });

  test('getTelemetry do bridge devolve null sem factory', async () => {
    await jest.isolateModules(async () => {
      require(CHROME_AI_PATH);
      require('../app/static/js/services/ai-bootstrap.js');
    });
    await waitForBootstrap();

    const bridge = window.__EduPlanAI__;
    bridge.factory = null;
    expect(bridge.getTelemetry()).toBeNull();
  });
});

describe('chrome-ai.js getStats', () => {
  beforeEach(() => {
    installChromeAIMocks();
    ensureChromeAI();
    localStorage.clear();
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    localStorage.clear();
  });

  test('conta create/prompt/detectCapabilities e mede latências', async () => {
    const chrome = window.ChromeAI;
    chrome.resetStats();

    await chrome.detectCapabilities();
    await chrome.generateWithChromeAI('Olá', 'Você é um assistente.', null);

    const stats = chrome.getStats();
    expect(stats.detectCapabilitiesCalls).toBeGreaterThanOrEqual(2);
    expect(stats.createCalls).toBeGreaterThanOrEqual(1);
    expect(stats.promptCalls).toBeGreaterThanOrEqual(1);
    expect(stats.promptStreamingCalls).toBeGreaterThanOrEqual(1);
    expect(stats.probes.availability).toBeGreaterThanOrEqual(1);
    expect(stats.probes.params).toBeGreaterThanOrEqual(1);
    expect(Object.keys(stats.createOptionShapes).length).toBeGreaterThan(0);
    expect(stats.create.count).toBeGreaterThanOrEqual(1);
    expect(stats.prompt.count).toBeGreaterThanOrEqual(1);
    expect(stats.detectCapabilities.count).toBeGreaterThanOrEqual(1);
    expect(typeof stats.create.avg).toBe('number');
    expect(typeof stats.prompt.last).toBe('number');
    expect(stats.constraintFailures).toBe(0);
  });

  test('falhas de constraint e de create são contadas', async () => {
    const chrome = window.ChromeAI;
    chrome.resetStats();
    setMockState({ createError: 'constraint rejected' });

    await expect(
      chrome.generateWithChromeAI('Olá', 'Você é um assistente.', null, {
        responseConstraint: { type: 'object' },
      })
    ).rejects.toThrow(/constraint rejected/);

    const stats = chrome.getStats();
    expect(stats.createFailures).toBeGreaterThanOrEqual(1);
    expect(stats.constraintFailures).toBeGreaterThanOrEqual(1);
    expect(stats.create.count).toBe(0);
  });
});
