const AI_VERSION = 'chrome-ai-1.0';

const root = typeof window !== 'undefined' ? window : globalThis;

const bridge = {
  factory: null,
  capabilities: null,
  version: AI_VERSION,
  getTelemetry() {
    try {
      if (bridge.factory && typeof bridge.factory.getTelemetry === 'function') {
        return bridge.factory.getTelemetry();
      }
    } catch (err) {
    }
    return null;
  },
};

root.__EduPlanAI__ = bridge;

async function loadModules() {
  const [providerModule, chromeModule, localModule, cloudModule, factoryModule] = await Promise.all([
    import('./ai-provider.js'),
    // Os módulos alterados levam ?v= para furar o cache de 1h dos .js (só .jsx/html
    // são no-store no vercel.json). Nunca use ?v=fresh: módulo ES é indexado pela URL
    // completa, então o mesmo arquivo com versões diferentes vira DUAS instâncias.
    import('./chrome-ai-provider.js?v=8.0'),
    import('./local-ai.js?v=1.0'),
    import('./cloud-ai.js'),
    import('./ai-factory.js?v=7.9'),
  ]);

  if (!providerModule || typeof providerModule.AIProvider !== 'function') {
    throw new Error('ai-provider.js indisponível.');
  }
  if (!chromeModule || typeof chromeModule.ChromeAIProvider !== 'function') {
    throw new Error('chrome-ai-provider.js indisponível.');
  }
  if (!localModule || typeof localModule.LocalAI !== 'function') {
    throw new Error('local-ai.js indisponível.');
  }
  if (!cloudModule || typeof cloudModule.CloudAI !== 'function') {
    throw new Error('cloud-ai.js indisponível.');
  }
  if (!factoryModule || typeof factoryModule.AIFactory !== 'function') {
    throw new Error('ai-factory.js indisponível.');
  }

  return factoryModule.AIFactory;
}

async function detectAndSetPreference(factory) {
  try {
    const { ChromeAIProvider } = await import('./chrome-ai-provider.js?v=8.0');
    const chromeProvider = new ChromeAIProvider();
    const caps = await chromeProvider.checkAvailability();
    if (caps && caps.supported && caps.available !== 'no') {
      factory.setProviderPreference('chrome');
      console.log('[EduPlan AI] Chrome AI (Gemini Nano) detectado — provedor padrão ativo.');
    } else {
      console.log('[EduPlan AI] Chrome AI indisponível — usando fallback automático (local/cloud).');
    }
  } catch (err) {
    console.log('[EduPlan AI] Chrome AI indisponível — usando fallback automático (local/cloud).');
  }
}

async function boot() {
  const AIFactory = await loadModules();
  bridge.factory = new AIFactory();
  await detectAndSetPreference(bridge.factory);
  try {
    const chrome = root.ChromeAI;
    if (chrome && typeof chrome.detectCapabilities === 'function') {
      bridge.capabilities = await chrome.detectCapabilities();
    }
  } catch (err) {
    bridge.capabilities = null;
  }
  return bridge;
}

root.__EduPlanAI_READY__ = boot().catch((err) => {
  console.warn('EduPlanAI bootstrap falhou:', err && err.message ? err.message : err);
  bridge.factory = null;
  return null;
});

export async function getFactory() {
  try {
    await root.__EduPlanAI_READY__;
  } catch (err) {
  }
  return (root.__EduPlanAI__ && root.__EduPlanAI__.factory) || null;
}

export async function getCapabilities() {
  try {
    await root.__EduPlanAI_READY__;
  } catch (err) {
  }
  return (root.__EduPlanAI__ && root.__EduPlanAI__.capabilities) || null;
}
