// Mocks das APIs de IA nativa do Chrome (Built-in AI) para Jest/jsdom.
// Instala globals: LanguageModel, Summarizer, Writer, Rewriter, Translator,
// além do alias legado window.ai.languageModel.
//
// Uso:
//   const { installChromeAIMocks, uninstallChromeAIMocks } = require('../mocks/chrome-ai');
//   beforeEach(() => installChromeAIMocks());
//   afterEach(() => uninstallChromeAIMocks());

const DEFAULT_STATE = () => ({
  // Estado por API: 'readily' | 'after-download' | 'downloadable' | 'downloading' | 'unavailable'
  prompt: 'readily',
  summarizer: 'readily',
  writer: 'readily',
  rewriter: 'readily',
  translator: 'readily',
  // Respostas
  promptReply: 'OK',
  summarizerReply: 'Resumo simulado.',
  writerReply: 'Texto escrito.',
  rewriterReply: 'Texto reescrito.',
  translatorReply: 'Translated.',
  // Opções de criação de sessão (o que o código passou em create())
  lastCreateOptions: null,
  // Prompts recebidos
  prompts: [],
  // Progresso de download simulado (dispara 1 evento ao criar sessão)
  downloadProgress: null,
  // Se create() deve lançar erro
  createError: null,
  // Se availability()/capabilities() devem lançar erro (sonda falhando)
  availabilityError: null,
  capabilitiesError: null,
  // Texto de saída do streaming (chunks)
  streamChunks: null
});

let state = DEFAULT_STATE();
const calls = { availability: [], create: [], summarize: [], translate: [], sessions: [], destroyed: [] };

function makeSession(replyText) {
  const session = {
    destroyed: false,
    async prompt(p) {
      state.prompts.push(p);
      if (typeof replyText === 'function') return replyText(p);
      return state.promptReply;
    },
    promptStreaming(p) {
      state.prompts.push(p);
      const chunks = state.streamChunks || (typeof replyText === 'string' ? [replyText] : [state.promptReply]);
      return (async function* () {
        for (const c of chunks) yield c;
      })();
    },
    destroy() {
      if (session.destroyed) return;
      session.destroyed = true;
      calls.destroyed.push(session);
    }
  };
  calls.sessions.push(session);
  return session;
}

const LanguageModel = {
  async availability(opts) {
    calls.availability.push({ api: 'prompt', opts });
    if (state.availabilityError) throw new Error(state.availabilityError);
    return state.prompt;
  },
  async capabilities() {
    if (state.capabilitiesError) throw new Error(state.capabilitiesError);
    return { available: state.prompt, defaultTemperature: 0.7, defaultTopK: 3, maxTopK: 8 };
  },
  async params() {
    return { defaultTopK: 3, maxTopK: 128, defaultTemperature: 1, maxTemperature: 2 };
  },
  async create(options) {
    calls.create.push({ api: 'prompt', options });
    state.lastCreateOptions = options || null;
    if (state.createError) throw new Error(state.createError);
    if (state.prompt === 'unavailable') {
      const err = new Error('Modelo indisponível');
      err.name = 'NotSupportedError';
      throw err;
    }
    if (options && typeof options.monitor === 'function') {
      options.monitor({
        addEventListener: (type, cb) => {
          if (type === 'downloadprogress' && state.downloadProgress) {
            setImmediate(() => cb(state.downloadProgress));
          }
        }
      });
    }
    const system =
      (options && (options.systemPrompt || (options.initialPrompts && options.initialPrompts[0] && options.initialPrompts[0].content))) || null;
    return makeSession((p) => (system ? `${state.promptReply}` : state.promptReply));
  }
};

const Summarizer = {
  async availability(opts) {
    calls.availability.push({ api: 'summarizer', opts });
    if (state.availabilityError) throw new Error(state.availabilityError);
    return state.summarizer;
  },
  async create(options) {
    calls.create.push({ api: 'summarizer', options });
    state.lastCreateOptions = options || null;
    if (state.summarizer === 'unavailable') {
      const err = new Error('Summarizer indisponível');
      err.name = 'NotSupportedError';
      throw err;
    }
    if (options && typeof options.monitor === 'function') {
      options.monitor({ addEventListener: () => {} });
    }
    return {
      async summarize(text, opts) {
        calls.summarize.push({ text, opts });
        return state.summarizerReply;
      },
      async *summarizeStreaming(text, opts) {
        calls.summarize.push({ text, opts, streaming: true });
        yield state.summarizerReply;
      },
      close() {}
    };
  }
};

const Writer = {
  async availability(opts) {
    calls.availability.push({ api: 'writer', opts });
    if (state.availabilityError) throw new Error(state.availabilityError);
    return state.writer;
  },
  async create(options) {
    calls.create.push({ api: 'writer', options });
    if (state.writer === 'unavailable') {
      const err = new Error('Writer indisponível');
      err.name = 'NotSupportedError';
      throw err;
    }
    return {
      async write(input, opts) {
        return state.writerReply;
      },
      async *writeStreaming() {
        yield state.writerReply;
      },
      close() {}
    };
  }
};

const Rewriter = {
  async availability(opts) {
    calls.availability.push({ api: 'rewriter', opts });
    if (state.availabilityError) throw new Error(state.availabilityError);
    return state.rewriter;
  },
  async create(options) {
    calls.create.push({ api: 'rewriter', options });
    if (state.rewriter === 'unavailable') {
      const err = new Error('Rewriter indisponível');
      err.name = 'NotSupportedError';
      throw err;
    }
    return {
      async rewrite(input, opts) {
        return state.rewriterReply;
      },
      async *rewriteStreaming() {
        yield state.rewriterReply;
      },
      close() {}
    };
  }
};

const Translator = {
  async availability(opts) {
    calls.availability.push({ api: 'translator', opts });
    if (state.availabilityError) throw new Error(state.availabilityError);
    return state.translator;
  },
  async create(options) {
    calls.create.push({ api: 'translator', options });
    if (state.translator === 'unavailable') {
      const err = new Error('Translator indisponível');
      err.name = 'NotSupportedError';
      throw err;
    }
    return {
      async translate(text) {
        calls.translate.push(text);
        return state.translatorReply;
      },
      async *translateStreaming(text) {
        calls.translate.push(text);
        yield state.translatorReply;
      },
      close() {}
    };
  }
};

const ORIGINALS = {};
const API_NAMES = ['LanguageModel', 'Summarizer', 'Writer', 'Rewriter', 'Translator'];

function captureOriginals() {
  if (ORIGINALS.captured) return;
  for (const name of API_NAMES) {
    ORIGINALS[name] = { had: name in global, value: global[name] };
  }
  ORIGINALS.ai = { had: 'ai' in global, value: global.ai };
  ORIGINALS.captured = true;
}

function installChromeAIMocks(customState) {
  state = Object.assign(DEFAULT_STATE(), customState || {});
  calls.availability.length = 0;
  calls.create.length = 0;
  calls.summarize.length = 0;
  calls.translate.length = 0;
  calls.sessions.length = 0;
  calls.destroyed.length = 0;

  captureOriginals();

  global.LanguageModel = LanguageModel;
  global.Summarizer = Summarizer;
  global.Writer = Writer;
  global.Rewriter = Rewriter;
  global.Translator = Translator;
  global.ai = { languageModel: LanguageModel };

  if (typeof window !== 'undefined') {
    window.LanguageModel = LanguageModel;
    window.Summarizer = Summarizer;
    window.Writer = Writer;
    window.Rewriter = Rewriter;
    window.Translator = Translator;
    window.ai = { languageModel: LanguageModel };
  }

  return { state, calls };
}

function uninstallChromeAIMocks() {
  if (!ORIGINALS.captured) return;
  for (const name of API_NAMES) {
    const orig = ORIGINALS[name];
    if (orig.had) {
      global[name] = orig.value;
      if (typeof window !== 'undefined') window[name] = orig.value;
    } else {
      delete global[name];
      if (typeof window !== 'undefined') delete window[name];
    }
  }
  if (ORIGINALS.ai.had) {
    global.ai = ORIGINALS.ai.value;
    if (typeof window !== 'undefined') window.ai = ORIGINALS.ai.value;
  } else {
    delete global.ai;
    if (typeof window !== 'undefined') delete window.ai;
  }
  state = DEFAULT_STATE();
}

function getMockState() {
  return state;
}

function setMockState(partial) {
  Object.assign(state, partial || {});
}

function getMockCalls() {
  return calls;
}

module.exports = {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  getMockState,
  setMockState,
  getMockCalls
};
