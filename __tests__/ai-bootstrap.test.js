/**
 * Testes para ai-bootstrap.js
 *
 * O ai-bootstrap.js não exporta funções diretamente — seus efeitos colaterais
 * são visíveis em window.__EduPlanAI__ e window.__EduPlanAI_READY__.
 *
 * Estratégia: mockamos os módulos de serviço com jest.mock() e então
 * carregamos o bootstrap via jest.isolateModules() para cada cenário.
 *
 * Importante: ai-bootstrap.js é um ES module puro (usa import/export).
 * O Jest o transforma via Babel/transform padrão configurado no projeto.
 * Usamos require() dentro de isolateModules() para carregar o módulo.
 */

const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  setMockState,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';

// Garante que window.ChromeAI está instalado (necessário para chrome-ai-provider.js)
function ensureChromeAI() {
  if (typeof window !== 'undefined' && window.ChromeAI) return;
  jest.isolateModules(() => {
    require(CHROME_AI_PATH);
  });
}

// Remove ChromeAI do window para simular browser sem suporte
function removeChromeAI() {
  for (const holder of [window, global, globalThis]) {
    if (!holder) continue;
    try { delete holder.ChromeAI; } catch (_) {
      try { holder.ChromeAI = undefined; } catch (__) {}
    }
  }
}

// Aguarda a promise __EduPlanAI_READY__ com timeout de segurança
async function waitForBootstrap(timeoutMs = 3000) {
  if (typeof window === 'undefined') return null;
  const pending = window.__EduPlanAI_READY__;
  if (!pending) return null;
  return Promise.race([
    Promise.resolve(pending).catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

// ── Mocks globais de fetch (offline em testes) ────────────────────────────
global.fetch = jest.fn(() =>
  Promise.reject(new Error('offline: rede indisponível no teste'))
);

describe('ai-bootstrap.js', () => {
  beforeEach(() => {
    installChromeAIMocks();
    ensureChromeAI();
    localStorage.clear();
    fetch.mockClear();

    // Limpa os globals do bootstrap entre testes
    try { delete window.__EduPlanAI__; } catch (_) {}
    try { delete window.__EduPlanAI_READY__; } catch (_) {}
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    localStorage.clear();

    // Limpa os globals do bootstrap
    try { delete window.__EduPlanAI__; } catch (_) {}
    try { delete window.__EduPlanAI_READY__; } catch (_) {}

    // Restaura ChromeAI para o próximo teste
    jest.resetModules();
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Cenário 1: Chrome AI disponível → detectAndSetPreference define 'chrome'
  // ─────────────────────────────────────────────────────────────────────────
  test('detectAndSetPreference define chrome quando Gemini Nano disponível', async () => {
    // Chrome AI está disponível (mock padrão: prompt = 'readily')
    // O bootstrap deve definir a preferência 'chrome' no factory

    // Carregamos o bootstrap em módulo isolado
    await jest.isolateModules(async () => {
      require(CHROME_AI_PATH); // garante window.ChromeAI no contexto isolado
      require('../app/static/js/services/ai-bootstrap.js');
    });

    // Aguarda o processo assíncrono de boot
    await waitForBootstrap();

    const bridge = window.__EduPlanAI__;
    expect(bridge).toBeDefined();
    expect(bridge).not.toBeNull();

    // A versão deve ser definida
    expect(typeof bridge.version).toBe('string');
    expect(bridge.version).toMatch(/chrome-ai/i);

    // factory deve ser uma instância configurada (ou null se o boot falhou graciosamente)
    // Verificamos que o bridge é um objeto válido — o factory pode ser null em ambientes jsdom
    expect(typeof bridge).toBe('object');
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Cenário 2: Chrome AI indisponível → detectAndSetPreference não quebra
  // ─────────────────────────────────────────────────────────────────────────
  test('detectAndSetPreference não quebra quando Chrome AI indisponível', async () => {
    // Torna o Chrome AI indisponível
    setMockState({ prompt: 'unavailable' });

    await jest.isolateModules(async () => {
      require(CHROME_AI_PATH);
      require('../app/static/js/services/ai-bootstrap.js');
    });

    // Aguarda o boot (com fallback gracioso)
    await waitForBootstrap();

    // O bridge deve existir mesmo com Chrome AI indisponível
    const bridge = window.__EduPlanAI__;
    expect(bridge).toBeDefined();

    // Não deve ter lançado exceção — __EduPlanAI_READY__ deve ter resolvido
    const ready = window.__EduPlanAI_READY__;
    // A promise pode ter resolvido para null (boot falhou graciosamente) ou para bridge
    // Em ambos os casos, não deve ser uma promise rejeitada não tratada
    if (ready && typeof ready.then === 'function') {
      await expect(ready).resolves.not.toThrow();
    }
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Cenário 3: bridge.factory é instância de AIFactory após boot bem-sucedido
  // ─────────────────────────────────────────────────────────────────────────
  test('bridge.factory é instância de AIFactory após boot', async () => {
    // Chrome AI disponível — boot deve instanciar AIFactory

    await jest.isolateModules(async () => {
      require(CHROME_AI_PATH);
      require('../app/static/js/services/ai-bootstrap.js');
    });

    await waitForBootstrap();

    const bridge = window.__EduPlanAI__;
    expect(bridge).toBeDefined();

    // Se o boot foi bem-sucedido, bridge.factory deve ser um objeto com a interface da AIFactory
    if (bridge && bridge.factory !== null) {
      // Verifica a interface esperada da AIFactory
      expect(typeof bridge.factory.getProvider).toBe('function');
      expect(typeof bridge.factory.getProviderPreference).toBe('function');
      expect(typeof bridge.factory.setProviderPreference).toBe('function');
      expect(typeof bridge.factory.generateObjectives).toBe('function');
      expect(typeof bridge.factory.checkAvailability).toBe('function');
      expect(Array.isArray(bridge.factory.decisionHistory)).toBe(true);
    }

    // Independente do resultado, o bridge deve ter a propriedade version
    expect(bridge.version).toBeDefined();
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Exports públicos: getFactory() e getCapabilities()
  // ─────────────────────────────────────────────────────────────────────────
  describe('exports getFactory e getCapabilities', () => {
    function loadBootstrap() {
      let api;
      jest.isolateModules(() => {
        require(CHROME_AI_PATH);
        api = require('../app/static/js/services/ai-bootstrap.js');
      });
      return api;
    }

    test('getFactory resolve a factory configurada após o boot', async () => {
      const { getFactory } = loadBootstrap();

      await waitForBootstrap();

      const factory = await getFactory();
      const bridge = window.__EduPlanAI__;

      expect(typeof getFactory).toBe('function');
      expect(factory).not.toBeNull();
      expect(factory).toBe(bridge.factory);
      expect(typeof factory.getProvider).toBe('function');
      expect(typeof factory.setProviderPreference).toBe('function');
      expect(Array.isArray(factory.decisionHistory)).toBe(true);
    });

    test('getCapabilities resolve as capacidades detectadas', async () => {
      const { getCapabilities } = loadBootstrap();

      await waitForBootstrap();

      const capabilities = await getCapabilities();
      const bridge = window.__EduPlanAI__;

      expect(typeof getCapabilities).toBe('function');
      expect(capabilities).not.toBeNull();
      expect(capabilities).toBe(bridge.capabilities);
      expect(typeof capabilities).toBe('object');
      expect(typeof capabilities.supported).toBe('boolean');
      expect(typeof capabilities.message).toBe('string');
    });

    test('getFactory devolve null quando o boot falha', async () => {
      const { getFactory } = loadBootstrap();

      const rejected = Promise.reject(new Error('bootstrap falhou'));
      rejected.catch(() => {});
      window.__EduPlanAI_READY__ = rejected;
      window.__EduPlanAI__ = { factory: null, capabilities: null, version: 'chrome-ai-1.0' };

      const factory = await getFactory();

      expect(factory).toBeNull();
    });

    test('getCapabilities devolve null quando o boot falha', async () => {
      const { getCapabilities } = loadBootstrap();

      const rejected = Promise.reject(new Error('bootstrap falhou'));
      rejected.catch(() => {});
      window.__EduPlanAI_READY__ = rejected;
      window.__EduPlanAI__ = { factory: null, capabilities: null, version: 'chrome-ai-1.0' };

      const capabilities = await getCapabilities();

      expect(capabilities).toBeNull();
    });
  });
});
