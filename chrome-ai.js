// Chrome Built-in AI / Prompt API (Gemini Nano) Integration

/**
 * Detecta as capacidades do Chrome Built-in AI / Prompt API (Gemini Nano) no navegador.
 * Suporta o padrão atual (window.ai.languageModel) e versões em evolução.
 */
window.checkChromeAICapabilities = async function() {
  try {
    const languageModelApi = window.LanguageModel || (window.ai ? window.ai.languageModel : null);

    if (!languageModelApi) {
      return {
        available: 'no',
        status: 'unavailable',
        supported: false,
        message: 'Prompt API não encontrada. Requer Google Chrome 128+ com flags habilitadas em chrome://flags.'
      };
    }

    let cap = {};
    if (typeof languageModelApi.capabilities === 'function') {
      cap = await languageModelApi.capabilities();
    } else if (typeof languageModelApi.availability === 'function') {
      const avail = await languageModelApi.availability();
      cap = { available: avail };
    } else {
      cap = { available: 'readily' };
    }

    const available = cap.available || 'readily';
    let message = '';
    if (available === 'readily') {
      message = 'Gemini Nano pronto para uso imediato no dispositivo (100% Offline e Privado)!';
    } else if (available === 'after-download') {
      message = 'Gemini Nano disponível no navegador, mas requer download inicial dos pesos do modelo.';
    } else if (available === 'no' || available === 'unavailable') {
      message = 'Gemini Nano não está ativado no momento para este hardware. Aguardando download do modelo no Optimization Guide.';
    } else {
      message = 'Status do modelo desconhecido.';
    }

    return {
      available,
      status: available,
      supported: available === 'readily' || available === 'after-download',
      defaultTemperature: cap.defaultTemperature ?? 0.7,
      maxTopK: cap.maxTopK ?? 8,
      defaultTopK: cap.defaultTopK ?? 3,
      capabilities: cap,
      message
    };
  } catch (err) {
    console.warn('Erro ao verificar capacidades do Chrome AI:', err);
    return {
      available: 'no',
      status: 'error',
      supported: false,
      message: `Erro ao detectar Chrome AI: ${err.message}`
    };
  }
};

/**
 * Testa o envio de um prompt simples para medir a latência e conectividade com o Gemini Nano.
 */
window.testChromeAIConnection = async function() {
  const startTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();
  try {
    const caps = await window.checkChromeAICapabilities();
    if (!caps.supported || caps.available === 'no' || caps.available === 'unavailable') {
      const latency = Math.round(((typeof performance !== 'undefined') ? performance.now() : Date.now()) - startTime);
      return {
        success: false,
        message: caps.message || 'Gemini Nano indisponível no navegador. Verifique chrome://flags.',
        latency_ms: latency,
        available: caps.available
      };
    }

    const languageModelApi = window.LanguageModel || (window.ai ? window.ai.languageModel : null);

    let session = null;
    if (languageModelApi && typeof languageModelApi.create === 'function') {
      session = await languageModelApi.create({
        systemPrompt: 'Você é um assistente rápido e objetivo. Responda apenas com a palavra solicitada.',
        temperature: 0.1,
        topK: 1
      });
    } else {
      throw new Error('Método de criação de sessão do Chrome AI não encontrado.');
    }

    try {
      const testPrompt = 'Responda apenas OK em uma palavra.';
      let reply = '';
      if (typeof session.promptStreaming === 'function') {
        const stream = session.promptStreaming(testPrompt);
        for await (const chunk of stream) {
          reply = chunk;
        }
      } else if (typeof session.prompt === 'function') {
        reply = await session.prompt(testPrompt);
      }
      const latency = Math.round(((typeof performance !== 'undefined') ? performance.now() : Date.now()) - startTime);
      return {
        success: true,
        message: `Gemini Nano conectado com sucesso! Resposta: "${(reply || 'OK').trim().slice(0, 30)}"`,
        latency_ms: latency,
        reply: (reply || 'OK').trim(),
        available: caps.available
      };
    } finally {
      if (session && typeof session.destroy === 'function') {
        session.destroy();
      }
    }
  } catch (err) {
    const latency = Math.round(((typeof performance !== 'undefined') ? performance.now() : Date.now()) - startTime);
    return {
      success: false,
      message: `Erro ao testar Chrome AI: ${err.message}`,
      latency_ms: latency
    };
  }
};

/**
 * Cria uma sessão do Gemini Nano com parâmetros ideais e obtém a resposta (com streaming e monitoramento de download).
 */
window.generateWithChromeAI = async function(prompt, systemPrompt, onProgress) {
  if (systemPrompt === undefined) systemPrompt = '';
  if (onProgress === undefined) onProgress = null;

  const languageModelApi = window.LanguageModel || (window.ai ? window.ai.languageModel : null);

  if (!languageModelApi) {
    throw new Error('Prompt API do Chrome (LanguageModel) não está disponível neste navegador.');
  }

  const caps = await window.checkChromeAICapabilities();
  if (caps.available === 'no' || caps.available === 'unavailable') {
    throw new Error('Gemini Nano não está habilitado ou suportado neste navegador.');
  }

  const sessionOptions = {};
  if (systemPrompt) {
    sessionOptions.systemPrompt = systemPrompt;
  }
  if (caps.defaultTemperature !== undefined) {
    sessionOptions.temperature = 0.7;
  }
  if (caps.defaultTopK !== undefined) {
    sessionOptions.topK = Math.min(caps.maxTopK || 8, 3);
  }

  sessionOptions.monitor = (m) => {
    if (m && typeof m.addEventListener === 'function') {
      m.addEventListener('downloadprogress', (e) => {
        if (onProgress && e.total > 0) {
          const percent = Math.round((e.loaded / e.total) * 100);
          onProgress({ type: 'download', percent, loaded: e.loaded, total: e.total });
        }
      });
    }
  };

  let session = null;
  if (typeof languageModelApi.create === 'function') {
    session = await languageModelApi.create(sessionOptions);
  } else {
    throw new Error('Não foi possível inicializar a sessão do Chrome AI.');
  }

  try {
    let fullText = '';
    if (typeof session.promptStreaming === 'function') {
      const stream = session.promptStreaming(prompt);
      for await (const chunk of stream) {
        fullText = chunk;
        if (onProgress) {
          onProgress({ type: 'stream', chunk, fullText });
        }
      }
    } else if (typeof session.prompt === 'function') {
      fullText = await session.prompt(prompt);
      if (onProgress) {
        onProgress({ type: 'stream', chunk: fullText, fullText });
      }
    } else {
      throw new Error('Sessão criada não possui método prompt() ou promptStreaming().');
    }
    return fullText;
  } finally {
    if (session && typeof session.destroy === 'function') {
      session.destroy();
    }
  }
};
