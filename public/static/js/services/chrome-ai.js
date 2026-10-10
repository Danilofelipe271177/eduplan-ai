// Chrome Built-in AI / Prompt API (Gemini Nano) Integration

(function () {
  let readyState = null;

  // Prompt API exige idioma de entrada/saída explícito (qualidade + safety).
  // Sem expectedOutputs o Chrome avisa: "No output language was specified...".
  // Forma da spec (Chrome 148): expectedInputs/expectedOutputs com type + languages.
  var OUTPUT_LANGUAGE = 'pt-BR';
  var EXPECTED_IO = [{ type: 'text', languages: [OUTPUT_LANGUAGE] }];
  var EXPECTED_INPUTS = { expectedInputs: EXPECTED_IO };
  var EXPECTED_INPUTS_OUTPUTS = {
    expectedInputs: EXPECTED_IO,
    expectedOutputs: EXPECTED_IO,
  };

  function getApi(name) {
    if (typeof globalThis !== 'undefined' && name in globalThis && globalThis[name]) return globalThis[name];
    if (typeof window !== 'undefined' && name in window && window[name]) return window[name];
    return null;
  }

  function getPromptApi() {
    const api = getApi('LanguageModel');
    if (api) return api;
    const legacy = getApi('ai');
    if (legacy && legacy.languageModel) return legacy.languageModel;
    return null;
  }

  function nowMs() {
    return (typeof performance !== 'undefined' && performance && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
  }

  function elapsed(start) {
    return Math.round(nowMs() - start);
  }

  // ── Contadores internos (getStats/resetStats) — métricas puras, sem mudança de comportamento ---

  function newLatency() {
    return { count: 0, sum: 0, min: null, max: null, last: 0 };
  }

  const stats = {
    createCalls: 0,
    createFailures: 0,
    createOptionShapes: {},
    promptCalls: 0,
    promptStreamingCalls: 0,
    promptSimpleCalls: 0,
    detectCapabilitiesCalls: 0,
    constraintFailures: 0,
    probes: { availability: 0, params: 0, capabilities: 0 },
    createLatency: newLatency(),
    promptLatency: newLatency(),
    detectLatency: newLatency(),
  };

  function recordLatency(bucket, ms) {
    const value = Math.max(0, Math.round(ms));
    bucket.count += 1;
    bucket.sum += value;
    if (bucket.min === null || value < bucket.min) bucket.min = value;
    if (bucket.max === null || value > bucket.max) bucket.max = value;
    bucket.last = value;
  }

  function snapshotLatency(bucket) {
    if (!bucket.count) return { count: 0, min: 0, avg: 0, max: 0, last: 0 };
    return {
      count: bucket.count,
      min: bucket.min,
      avg: Math.round(bucket.sum / bucket.count),
      max: bucket.max,
      last: bucket.last,
    };
  }

  function describeOptionShape(options) {
    if (!options || typeof options !== 'object') return 'empty';
    const keys = Object.keys(options).filter((key) => key !== 'monitor').sort();
    return keys.length ? keys.join('+') : 'empty';
  }

  function getStats() {
    return {
      createCalls: stats.createCalls,
      createFailures: stats.createFailures,
      createOptionShapes: Object.assign({}, stats.createOptionShapes),
      promptCalls: stats.promptCalls,
      promptStreamingCalls: stats.promptStreamingCalls,
      promptSimpleCalls: stats.promptSimpleCalls,
      detectCapabilitiesCalls: stats.detectCapabilitiesCalls,
      constraintFailures: stats.constraintFailures,
      probes: Object.assign({}, stats.probes),
      create: snapshotLatency(stats.createLatency),
      prompt: snapshotLatency(stats.promptLatency),
      detectCapabilities: snapshotLatency(stats.detectLatency),
    };
  }

  function resetStats() {
    stats.createCalls = 0;
    stats.createFailures = 0;
    stats.createOptionShapes = {};
    stats.promptCalls = 0;
    stats.promptStreamingCalls = 0;
    stats.promptSimpleCalls = 0;
    stats.detectCapabilitiesCalls = 0;
    stats.constraintFailures = 0;
    stats.probes = { availability: 0, params: 0, capabilities: 0 };
    stats.createLatency = newLatency();
    stats.promptLatency = newLatency();
    stats.detectLatency = newLatency();
  }

  function toModernAvailability(value) {
    if (value === 'readily') return 'available';
    if (value === 'after-download') return 'downloadable';
    if (value === 'no' || value === 'unsupported') return 'unavailable';
    if (value === 'available' || value === 'downloadable' || value === 'downloading' || value === 'unavailable') return value;
    return 'unavailable';
  }

  function toLegacyAvailability(value) {
    if (value === 'available' || value === 'readily') return 'readily';
    if (value === 'downloadable' || value === 'downloading' || value === 'after-download') return 'after-download';
    return 'no';
  }

  function pickNumber(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? value : fallback;
  }

  function detectHardware() {
    let ua = '';
    try {
      if (typeof navigator !== 'undefined' && navigator && typeof navigator.userAgent === 'string') {
        ua = navigator.userAgent;
      }
    } catch (err) {
      ua = '';
    }
    const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Windows Phone|Mobile/i.test(ua);
    const desktopOk = !mobile;
    return {
      desktopOk,
      message: desktopOk
        ? 'Ambiente desktop compatível com o Prompt API.'
        : 'Gemini Nano requer ambiente desktop (Windows, macOS, Linux ou ChromeOS).',
    };
  }

  async function probeAvailability(api) {
    stats.probes.availability += 1;
    let raw = null;
    let params = null;
    if (api && typeof api.availability === 'function') {
      try {
        raw = await api.availability();
      } catch (err) {
        raw = null;
      }
    }
    if ((raw === null || raw === undefined) && api && typeof api.capabilities === 'function') {
      stats.probes.capabilities += 1;
      try {
        const cap = await api.capabilities();
        if (cap && typeof cap === 'object') {
          raw = cap.available;
          params = cap;
        }
      } catch (err) {
        raw = null;
      }
    }
    // Status desconhecido (sonda falhou): não afirmar "pronto". Trata como
    // "precisa baixar" para que create() seja quem descobre a realidade.
    if (raw === null || raw === undefined) raw = api ? 'downloadable' : 'unavailable';
    return { availability: toModernAvailability(raw), params };
  }

  async function loadParams(api) {
    if (!api) return null;
    stats.probes.params += 1;
    if (typeof api.params === 'function') {
      try {
        const params = await api.params();
        if (params && typeof params === 'object') return params;
      } catch (err) {
      }
    }
    if (typeof api.capabilities === 'function') {
      stats.probes.capabilities += 1;
      try {
        const cap = await api.capabilities();
        if (cap && typeof cap === 'object') return cap;
      } catch (err) {
      }
    }
    return null;
  }

  async function probeSideApi(name) {
    const api = getApi(name);
    if (!api) return { supported: false, availability: 'unavailable' };
    stats.probes.availability += 1;
    let raw = null;
    if (typeof api.availability === 'function') {
      try {
        raw = await api.availability();
      } catch (err) {
        raw = null;
      }
    }
    // Sonda falhou/sem resposta: não afirmar "pronto".
    if (raw === null || raw === undefined) raw = 'downloadable';
    const availability = toModernAvailability(raw);
    return { supported: availability !== 'unavailable', availability };
  }

  function buildPromptMessage(promptApi, promptInfo, hardware) {
    if (!promptApi) {
      return 'Prompt API não encontrada. Requer Google Chrome 148+ em desktop (a Prompt API é exposta sem flags desde o Chrome 148).';
    }
    if (!hardware.desktopOk) return hardware.message;
    const availability = promptInfo.availability;
    if (availability === 'available') {
      return 'Gemini Nano pronto para uso imediato no dispositivo (100% Offline e Privado)!';
    }
    if (availability === 'downloadable') {
      return 'Gemini Nano disponível no navegador, mas requer download inicial dos pesos do modelo.';
    }
    if (availability === 'downloading') {
      return 'Gemini Nano baixando os pesos do modelo no navegador.';
    }
      return 'Gemini Nano não está ativado no momento para este hardware. Aguardando download do modelo (progresso em chrome://on-device-internals).';
  }

  function unavailableCapabilities(message, hardware) {
    return {
      prompt: { supported: false, availability: 'unavailable' },
      summarizer: { supported: false, availability: 'unavailable' },
      writer: { supported: false, availability: 'unavailable' },
      rewriter: { supported: false, availability: 'unavailable' },
      translator: { supported: false, availability: 'unavailable' },
      hardware: hardware || detectHardware(),
      supported: false,
      message,
      defaultTemperature: 0.7,
      maxTopK: 8,
      defaultTopK: 3,
    };
  }

  async function detectCapabilities() {
    stats.detectCapabilitiesCalls += 1;
    const start = nowMs();
    try {
      const hardware = detectHardware();
      const promptApi = getPromptApi();
      let promptInfo = { supported: false, availability: 'unavailable' };
      let params = null;
      if (promptApi) {
        const probe = await probeAvailability(promptApi);
        params = probe.params || (await loadParams(promptApi));
        promptInfo = {
          supported: probe.availability !== 'unavailable',
          availability: probe.availability,
        };
      }
      const summarizer = await probeSideApi('Summarizer');
      const writer = await probeSideApi('Writer');
      const rewriter = await probeSideApi('Rewriter');
      const translator = await probeSideApi('Translator');
      const supported = promptInfo.supported && hardware.desktopOk;
      const caps = {
        prompt: promptInfo,
        summarizer,
        writer,
        rewriter,
        translator,
        hardware,
        supported,
        message: buildPromptMessage(promptApi, promptInfo, hardware),
        defaultTemperature: pickNumber(params && params.defaultTemperature, 0.7),
        maxTopK: pickNumber(params && params.maxTopK, 8),
        defaultTopK: pickNumber(params && params.defaultTopK, 3),
      };
      readyState = promptInfo.availability !== 'unavailable' && hardware.desktopOk;
      return caps;
    } catch (err) {
      readyState = false;
      return unavailableCapabilities(
        `Erro ao detectar Chrome AI: ${err && err.message ? err.message : String(err)}`
      );
    } finally {
      recordLatency(stats.detectLatency, elapsed(start));
    }
  }

  /**
   * Detecta as capacidades do Chrome Built-in AI / Prompt API (Gemini Nano) no navegador.
   * Suporta o padrão atual (window.ai.languageModel) e versões em evolução.
   */
  async function checkChromeAICapabilities() {
    try {
      const caps = await detectCapabilities();
      const promptApi = getPromptApi();
      if (!promptApi) {
        return {
          available: 'no',
          status: 'unavailable',
          supported: false,
          defaultTemperature: 0.7,
          maxTopK: 8,
          defaultTopK: 3,
          capabilities: { available: 'no', defaultTemperature: 0.7, maxTopK: 8, defaultTopK: 3 },
          message: 'Prompt API não encontrada. Requer Google Chrome 148+ em desktop (a Prompt API é exposta sem flags desde o Chrome 148).',
        };
      }
      const available = toLegacyAvailability(caps.prompt.availability);
      const capabilities = {
        available,
        defaultTemperature: caps.defaultTemperature,
        maxTopK: caps.maxTopK,
        defaultTopK: caps.defaultTopK,
      };
      return {
        available,
        status: available,
        supported: caps.supported && (available === 'readily' || available === 'after-download'),
        defaultTemperature: caps.defaultTemperature,
        maxTopK: caps.maxTopK,
        defaultTopK: caps.defaultTopK,
        capabilities,
        message: caps.message,
      };
    } catch (err) {
      return {
        available: 'no',
        status: 'error',
        supported: false,
        defaultTemperature: 0.7,
        maxTopK: 8,
        defaultTopK: 3,
        capabilities: { available: 'no' },
        message: `Erro ao detectar Chrome AI: ${err && err.message ? err.message : String(err)}`,
      };
    }
  }

  const progressListeners = [];

  function emitProgress(payload) {
    if (!payload || typeof payload !== 'object') return;
    for (let i = 0; i < progressListeners.length; i += 1) {
      try {
        progressListeners[i](payload);
      } catch (err) {
      }
    }
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function' &&
      typeof window.CustomEvent === 'function'
    ) {
      try {
        window.dispatchEvent(new window.CustomEvent('chromeai:progress', { detail: payload }));
      } catch (err) {
      }
    }
  }

  function subscribeProgress(listener) {
    if (typeof listener !== 'function') return function () {};
    progressListeners.push(listener);
    return function unsubscribe() {
      const index = progressListeners.indexOf(listener);
      if (index !== -1) progressListeners.splice(index, 1);
    };
  }

  function buildMonitor(onProgress) {
    return function (m) {
      if (!m || typeof m.addEventListener !== 'function') return;
      m.addEventListener('downloadprogress', function (e) {
        try {
          if (!e) return;
          const loaded = pickNumber(e.loaded, null);
          if (loaded === null) return;
          const total = pickNumber(e.total, null);
          let percent;
          if (total > 0 && loaded > 1) {
            // Forma em bytes: progresso = loaded / total.
            percent = Math.round((loaded / total) * 100);
          } else {
            // Forma da spec: loaded é uma fração 0..1 (total não é exposto).
            percent = Math.round(Math.min(Math.max(loaded, 0), 1) * 100);
          }
          percent = Math.min(100, Math.max(0, percent));
          const payload = { type: 'download', percent, loaded };
          if (total !== null) payload.total = total;
          if (typeof onProgress === 'function') onProgress(payload);
          emitProgress(payload);
        } catch (err) {
        }
      });
    };
  }

  async function createSession(api, systemPrompt, monitor, constraint) {
    const baseForms = [];
    if (systemPrompt) {
      baseForms.push(Object.assign({ initialPrompts: [{ role: 'system', content: systemPrompt }] }, EXPECTED_INPUTS_OUTPUTS));
      baseForms.push(Object.assign({ systemPrompt }, EXPECTED_INPUTS_OUTPUTS));
    } else {
      baseForms.push(Object.assign({}, EXPECTED_INPUTS_OUTPUTS));
    }
    const attempts = [];
    if (constraint) {
      for (const form of baseForms) attempts.push(Object.assign({}, form, { responseConstraint: constraint }));
    }
    for (const form of baseForms) attempts.push(Object.assign({}, form));
    // Compat: Chrome sem suporte a expectedInputs/expectedOutputs rejeita os campos — retenta sem eles.
    for (const form of baseForms) {
      const legacy = Object.assign({}, form);
      delete legacy.expectedInputs;
      delete legacy.expectedOutputs;
      attempts.push(legacy);
    }
    let lastError = null;
    for (const options of attempts) {
      if (typeof monitor === 'function') options.monitor = monitor;
      const shape = describeOptionShape(options);
      stats.createCalls += 1;
      stats.createOptionShapes[shape] = (stats.createOptionShapes[shape] || 0) + 1;
      const start = nowMs();
      try {
        const session = await api.create(options);
        recordLatency(stats.createLatency, elapsed(start));
        return session;
      } catch (err) {
        stats.createFailures += 1;
        if (options && options.responseConstraint) stats.constraintFailures += 1;
        lastError = err;
      }
    }
    throw lastError || new Error('Não foi possível inicializar a sessão do Chrome AI.');
  }

  async function runPrompt(session, promptText, constraint, onProgress) {
    const start = nowMs();
    try {
      if (typeof session.promptStreaming === 'function') {
        let stream;
        if (constraint) {
          try {
            stats.promptStreamingCalls += 1;
            stats.promptCalls += 1;
            stream = await session.promptStreaming(promptText, { responseConstraint: constraint });
          } catch (err) {
            stats.constraintFailures += 1;
            stats.promptStreamingCalls += 1;
            stats.promptCalls += 1;
            stream = await session.promptStreaming(promptText);
          }
        } else {
          stats.promptStreamingCalls += 1;
          stats.promptCalls += 1;
          stream = await session.promptStreaming(promptText);
        }
        let fullText = '';
        for await (const chunk of stream) {
          fullText += chunk === null || chunk === undefined ? '' : chunk;
          if (typeof onProgress === 'function') {
            onProgress({ type: 'stream', chunk, fullText });
          }
        }
        return fullText;
      }
      if (typeof session.prompt === 'function') {
        let output;
        if (constraint) {
          try {
            stats.promptSimpleCalls += 1;
            stats.promptCalls += 1;
            output = await session.prompt(promptText, { responseConstraint: constraint });
          } catch (err) {
            stats.constraintFailures += 1;
            stats.promptSimpleCalls += 1;
            stats.promptCalls += 1;
            output = await session.prompt(promptText);
          }
        } else {
          stats.promptSimpleCalls += 1;
          stats.promptCalls += 1;
          output = await session.prompt(promptText);
        }
        const text = output === null || output === undefined ? '' : String(output);
        if (typeof onProgress === 'function') {
          onProgress({ type: 'stream', chunk: text, fullText: text });
        }
        return text;
      }
      throw new Error('Sessão criada não possui método prompt() ou promptStreaming().');
    } finally {
      recordLatency(stats.promptLatency, elapsed(start));
    }
  }

  function closeQuietly(target) {
    if (!target) return;
    try {
      if (typeof target.destroy === 'function') target.destroy();
      else if (typeof target.close === 'function') target.close();
    } catch (err) {
    }
  }

  function passesQualityGate(result, sourceText) {
    if (typeof result !== 'string') return false;
    const text = result.trim();
    if (!text) return false;
    if (typeof sourceText === 'string' && sourceText.trim()) {
      const source = sourceText.trim();
      if (text === source) return false;
      if (text.toLowerCase() === source.toLowerCase()) return false;
    }
    const lower = text.toLowerCase();
    const refusalPrefixes = [
      'sorry',
      'i cannot',
      "i can't",
      'i am unable',
      'i\u2019m unable',
      'as an ai',
      'desculpe, n\u00e3o',
      'desculpe, nao',
      'n\u00e3o posso',
      'nao posso',
      'n\u00e3o \u00e9 poss\u00edvel',
      'nao e possivel',
    ];
    for (const prefix of refusalPrefixes) {
      if (lower.startsWith(prefix)) return false;
    }
    return true;
  }

  /**
   * Testa o envio de um prompt simples para medir a latência e conectividade com o Gemini Nano.
   */
  async function testChromeAIConnection() {
    const start = nowMs();
    let session = null;
    try {
      const caps = await checkChromeAICapabilities();
      if (!caps.supported || caps.available === 'no' || caps.available === 'unavailable') {
        return {
          success: false,
          message: caps.message || 'Gemini Nano indisponível no navegador. Requer Google Chrome 148+ em desktop; status do modelo em chrome://on-device-internals.',
          latency_ms: elapsed(start),
          available: caps.available,
        };
      }

      const api = getPromptApi();
      if (!api || typeof api.create !== 'function') {
        throw new Error('Método de criação de sessão do Chrome AI não encontrado.');
      }

      session = await createSession(
        api,
        'Você é um assistente rápido e objetivo. Responda apenas com a palavra solicitada.',
        buildMonitor(null),
        null
      );

      const testPrompt = 'Responda apenas OK em uma palavra.';
      const reply = ((await runPrompt(session, testPrompt, null, null)) || 'OK').trim();
      return {
        success: true,
        message: `Gemini Nano conectado com sucesso! Resposta: "${reply.slice(0, 30)}"`,
        latency_ms: elapsed(start),
        reply,
        available: caps.available,
      };
    } catch (err) {
      return {
        success: false,
        message: `Erro ao testar Chrome AI: ${err && err.message ? err.message : String(err)}`,
        latency_ms: elapsed(start),
      };
    } finally {
      closeQuietly(session);
    }
  }

  /**
   * Cria uma sessão do Gemini Nano com parâmetros ideais e obtém a resposta (com streaming e monitoramento de download).
   */
  async function generateWithChromeAI(prompt, systemPrompt, onProgress, options) {
    if (systemPrompt === undefined) systemPrompt = '';
    if (onProgress === undefined) onProgress = null;
    const opts = options && typeof options === 'object' ? options : {};
    const constraint = opts.responseConstraint || null;

    const api = getPromptApi();
    if (!api) {
      throw new Error('Prompt API do Chrome (LanguageModel) não está disponível neste navegador.');
    }
    if (typeof api.create !== 'function') {
      throw new Error('Não foi possível inicializar a sessão do Chrome AI.');
    }

    const caps = await checkChromeAICapabilities();
    if (caps.available === 'no' || caps.available === 'unavailable') {
      throw new Error('Gemini Nano não está habilitado ou suportado neste navegador.');
    }

    const monitor = buildMonitor(onProgress);
    let session = await createSession(api, systemPrompt, monitor, constraint);
    try {
      try {
        return await runPrompt(session, prompt, constraint, onProgress);
      } catch (err) {
        if (!constraint) throw err;
        closeQuietly(session);
        session = await createSession(api, systemPrompt, monitor, null);
        return await runPrompt(session, prompt, null, onProgress);
      }
    } finally {
      closeQuietly(session);
    }
  }

  async function summarizeText(text, options, onProgress) {
    try {
      if (!text || typeof text !== 'string') return null;
      const opts = options && typeof options === 'object' ? options : {};
      const api = getApi('Summarizer');
      if (!api || typeof api.create !== 'function') return null;

      let raw = null;
      if (typeof api.availability === 'function') {
        try {
          raw = await api.availability();
        } catch (err) {
          raw = null;
        }
      }
      if (raw === null || raw === undefined) raw = 'available';
      if (toModernAvailability(raw) === 'unavailable') return null;

      const createOptions = Object.assign(
        { monitor: buildMonitor(onProgress) },
        EXPECTED_INPUTS_OUTPUTS
      );
      if (opts.type) createOptions.type = opts.type;
      if (opts.format) createOptions.format = opts.format;
      if (opts.length) createOptions.length = opts.length;
      if (opts.sharedContext) createOptions.sharedContext = opts.sharedContext;

      let summarizer;
      try {
        summarizer = await api.create(createOptions);
      } catch (err) {
        try {
          summarizer = await api.create();
        } catch (err2) {
          return null;
        }
      }

      try {
        if (typeof summarizer.summarize !== 'function') return null;
        const result = opts.context
          ? await summarizer.summarize(text, { context: opts.context })
          : await summarizer.summarize(text);
        if (!passesQualityGate(result, text)) return null;
        return String(result).trim();
      } finally {
        closeQuietly(summarizer);
      }
    } catch (err) {
      console.warn('ChromeAI summarizeText falhou:', err);
      return null;
    }
  }

  async function rewriteText(text, options) {
    try {
      if (!text || typeof text !== 'string') return null;
      const opts = options && typeof options === 'object' ? options : {};
      const api = getApi('Rewriter');
      if (!api || typeof api.create !== 'function') return null;

      let raw = null;
      if (typeof api.availability === 'function') {
        try {
          raw = await api.availability();
        } catch (err) {
          raw = null;
        }
      }
      if (raw === null || raw === undefined) raw = 'available';
      if (toModernAvailability(raw) === 'unavailable') return null;

      const createOptions = Object.assign({ monitor: buildMonitor(null) }, EXPECTED_INPUTS);
      if (opts.sharedContext) createOptions.sharedContext = opts.sharedContext;

      let rewriter;
      try {
        rewriter = await api.create(createOptions);
      } catch (err) {
        try {
          rewriter = await api.create();
        } catch (err2) {
          return null;
        }
      }

      try {
        if (typeof rewriter.rewrite !== 'function') return null;
        const result = opts.context
          ? await rewriter.rewrite(text, { context: opts.context })
          : await rewriter.rewrite(text);
        if (!passesQualityGate(result, text)) return null;
        return String(result).trim();
      } finally {
        closeQuietly(rewriter);
      }
    } catch (err) {
      console.warn('ChromeAI rewriteText falhou:', err);
      return null;
    }
  }

  async function writeText(task, context, options) {
    try {
      if (!task || typeof task !== 'string') return null;
      const opts = options && typeof options === 'object' ? options : {};
      const api = getApi('Writer');
      if (!api || typeof api.create !== 'function') return null;

      let raw = null;
      if (typeof api.availability === 'function') {
        try {
          raw = await api.availability();
        } catch (err) {
          raw = null;
        }
      }
      if (raw === null || raw === undefined) raw = 'available';
      if (toModernAvailability(raw) === 'unavailable') return null;

      const createOptions = Object.assign({ monitor: buildMonitor(null) }, EXPECTED_INPUTS);
      const sharedContext = opts.sharedContext || (typeof context === 'string' ? context : null);
      if (sharedContext) createOptions.sharedContext = sharedContext;

      let writer;
      try {
        writer = await api.create(createOptions);
      } catch (err) {
        try {
          writer = await api.create();
        } catch (err2) {
          return null;
        }
      }

      try {
        if (typeof writer.write !== 'function') return null;
        const result = await writer.write(task);
        if (!passesQualityGate(result, context)) return null;
        return String(result).trim();
      } finally {
        closeQuietly(writer);
      }
    } catch (err) {
      console.warn('ChromeAI writeText falhou:', err);
      return null;
    }
  }

  async function translateText(text, sourceLanguage, targetLanguage) {
    try {
      if (!text || typeof text !== 'string') return null;
      const api = getApi('Translator');
      if (!api || typeof api.create !== 'function') return null;

      let raw = null;
      if (typeof api.availability === 'function') {
        try {
          raw = await api.availability();
        } catch (err) {
          raw = null;
        }
      }
      if (raw === null || raw === undefined) raw = 'available';
      if (toModernAvailability(raw) === 'unavailable') return null;

      const createOptions = Object.assign({ monitor: buildMonitor(null) }, EXPECTED_INPUTS);
      if (sourceLanguage) createOptions.sourceLanguage = sourceLanguage;
      if (targetLanguage) createOptions.targetLanguage = targetLanguage;

      let translator;
      try {
        translator = await api.create(createOptions);
      } catch (err) {
        try {
          translator = await api.create();
        } catch (err2) {
          return null;
        }
      }

      try {
        if (typeof translator.translate !== 'function') return null;
        const result = await translator.translate(text);
        if (!passesQualityGate(result, text)) return null;
        return String(result).trim();
      } finally {
        closeQuietly(translator);
      }
    } catch (err) {
      console.warn('ChromeAI translateText falhou:', err);
      return null;
    }
  }

  function refreshReadyState() {
    return detectCapabilities()
      .then((caps) => {
        readyState = !!(caps && caps.prompt && caps.prompt.availability !== 'unavailable');
        return readyState;
      })
      .catch(() => {
        readyState = false;
        return false;
      });
  }

  function isReady() {
    if (readyState !== null) return readyState;
    if (!getPromptApi()) {
      readyState = false;
      return false;
    }
    refreshReadyState();
    return true;
  }

  async function getEduPlanAI() {
    try {
      const pending = typeof window !== 'undefined' ? window.__EduPlanAI_READY__ : null;
      if (pending) {
        await Promise.race([
          Promise.resolve(pending).catch(() => null),
          new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
        ]);
      }
      const bridge = typeof window !== 'undefined' ? window.__EduPlanAI__ : null;
      return (bridge && bridge.factory) || null;
    } catch (err) {
      return null;
    }
  }

  const ChromeAI = {
    detectCapabilities,
    checkChromeAICapabilities,
    testChromeAIConnection,
    generateWithChromeAI,
    summarizeText,
    rewriteText,
    writeText,
    translateText,
    isReady,
    getEduPlanAI,
    getStats,
    resetStats,
    onProgress: subscribeProgress,
  };

  window.ChromeAI = ChromeAI;
  window.checkChromeAICapabilities = checkChromeAICapabilities;
  window.testChromeAIConnection = testChromeAIConnection;
  window.generateWithChromeAI = generateWithChromeAI;
})();
