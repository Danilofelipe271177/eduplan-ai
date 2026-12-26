// AIFactory — Provedor de IA: chrome (Gemini Nano via Prompt API do navegador), sem fallback.
// As preferências 'auto' e 'chrome' resolvem exclusivamente o ChromeAIProvider.
// 'local' e 'cloud' permanecem disponíveis apenas via preferência explícita do usuário.

import { LocalAI } from './local-ai.js?v=1.0';
import { OBJECTIVE_SCHEMA, LESSON_PLAN_SCHEMA, MATERIAL_SCHEMA } from '../schemas/pedagogical-schemas.js?v=7.8';

// --- Parâmetros globais de configuração ---
// (Removido: decisão de provedor agora é dinâmica via getProvider())

// --- Importações necessárias para fallback ---

import { AIProviderName, AIProvider } from './ai-provider.js';
import { ChromeAIProvider } from './chrome-ai-provider.js?v=8.0';

const PROVIDER_SETTINGS_KEY = 'eduplan_ai_settings';
const LEGACY_PREF_KEY = 'eduplan_ai_pref_local';
const TELEMETRY_STORAGE_KEY = 'eduplan_ai_telemetry';
const TELEMETRY_MAX_SAMPLES = 100; // bound do histórico em memória
const TELEMETRY_WINDOW = 20; // janela deslizante de p50/p95 e persistência
const VALID_PREFERENCES = ['auto', 'chrome', AIProviderName.LOCAL, AIProviderName.CLOUD];
// Métodos que contam como geração de IA na medição do piloto.
// uploadContext não gera conteúdo: fica fora.
const METODOS_GERACAO_IA = ['generateObjectives', 'generateLessonPlan', 'generateMaterial', 'refineField'];

// ── Helpers de medição (adição pura de métricas, sem mudança de comportamento) ---

function nowMs() {
  return typeof performance !== 'undefined' && performance && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function toMs(value) {
  if (typeof value !== 'number' || !isFinite(value) || value < 0) return null;
  return Math.round(value);
}

function boundedPush(list, value, max) {
  list.push(value);
  if (list.length > max) list.splice(0, list.length - max);
}

function average(values) {
  if (!values || !values.length) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i];
  return sum / values.length;
}

function percentile(values, p) {
  if (!values || !values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  const index = Math.min(sorted.length - 1, Math.max(0, rank - 1));
  return Math.round(sorted[index]);
}

// Provedor padrão — Chrome AI (Gemini Nano) tem prioridade máxima
const CHROME_AI_CHAIN_DEFAULT = 'chrome';

const DECISION_CHAINS = {
  auto: ['chrome'],
  chrome: ['chrome'],
  local: [AIProviderName.LOCAL, AIProviderName.CLOUD],
  cloud: [AIProviderName.CLOUD],
};

const DECISION_META = {
  chrome: { reason: 'Prompt API disponível — uso ChromeAI (Gemini Nano local)', confidence: 1.0 },
  cloud: { reason: 'Nuvem/backend — geração via API do servidor', confidence: 0.8 },
  local: { reason: 'Fallback pedagógico local determinístico (regras BNCC, sem nuvem)', confidence: 1.0 },
};

// --- Classe AIFactory ---

export class AIFactory {
  constructor(options = {}) {
    // Decisão: chrome (Gemini Nano) → cloud (backend) → local (fallback pedagógico).
    // options: { userPrefersLocal: boolean, cloudProvider: 'auto'|'gemini'|'groq'|'ollama', provider: 'auto'|'chrome'|'local'|'cloud' }
    this._options = options || {};
    this.name = 'factory';
    this._local = null;
    this._cloud = null;
    this._chrome = null;
    this._cloudProvider = options.cloudProvider || 'auto'; // 'auto' | 'gemini' | 'groq' | 'ollama'
    this._providerPreference = this._resolvePreference(options);
    this._userPrefersLocal = this._providerPreference === AIProviderName.LOCAL;
    this._preferenceAsked = false;
    this._hardwareCheckDone = false;
    this._progressCb = null;
    this._progressBusUnsubscribe = null;
    this._deliveredProgress = typeof WeakSet === 'function' ? new WeakSet() : null;
    this.decisionHistory = [];
    this._telemetry = {
      totalSessions: 0,
      localSessions: 0,
      cloudSessions: 0,
      chromeSessions: 0,
      hardwareIncompatibleSessions: 0,
      avgLatencyMs: 0,
      decisionHistory: this.decisionHistory,
      provider: this._providerPreference,
      totalOperations: 0,
      durations: [],
      providerDurations: {},
      lastOperation: null,
    };
    this._loadTelemetry();
  }

  // ── Persistência da telemetria (resumo pequeno, 1 write por operação) ──

  _loadTelemetry() {
    let parsed = null;
    try {
      const raw = localStorage.getItem(TELEMETRY_STORAGE_KEY);
      if (!raw) return;
      parsed = JSON.parse(raw);
    } catch (err) {
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;

    const t = this._telemetry;
    const counters = [
      'totalSessions',
      'localSessions',
      'cloudSessions',
      'chromeSessions',
      'hardwareIncompatibleSessions',
      'totalOperations',
    ];
    for (const key of counters) {
      const value = toMs(parsed[key]);
      if (value !== null) t[key] = value;
    }

    if (Array.isArray(parsed.durations)) {
      t.durations = parsed.durations.map(toMs).filter((v) => v !== null).slice(-TELEMETRY_MAX_SAMPLES);
    }
    if (parsed.providerDurations && typeof parsed.providerDurations === 'object') {
      for (const provider of Object.keys(parsed.providerDurations)) {
        const list = parsed.providerDurations[provider];
        if (!Array.isArray(list)) continue;
        t.providerDurations[provider] = list.map(toMs).filter((v) => v !== null).slice(-TELEMETRY_MAX_SAMPLES);
      }
    }
    if (parsed.lastOperation && typeof parsed.lastOperation === 'object') {
      const op = parsed.lastOperation;
      const operation = {
        method: typeof op.method === 'string' ? op.method : null,
        provider: typeof op.provider === 'string' ? op.provider : null,
        ms: toMs(op.ms) || 0,
        ok: op.ok !== false,
        at: typeof op.at === 'number' && isFinite(op.at) ? op.at : 0,
      };
      if (op.error) operation.error = String(op.error);
      t.lastOperation = operation;
    }
    t.avgLatencyMs = average(t.durations);
  }

  _persistTelemetry() {
    try {
      const t = this._telemetry;
      const payload = {
        v: 1,
        at: Date.now(),
        totalSessions: t.totalSessions || 0,
        localSessions: t.localSessions || 0,
        cloudSessions: t.cloudSessions || 0,
        chromeSessions: t.chromeSessions || 0,
        hardwareIncompatibleSessions: t.hardwareIncompatibleSessions || 0,
        totalOperations: t.totalOperations || 0,
        durations: (t.durations || []).slice(-TELEMETRY_WINDOW),
        providerDurations: {},
        lastOperation: t.lastOperation,
      };
      for (const provider of Object.keys(t.providerDurations || {})) {
        payload.providerDurations[provider] = (t.providerDurations[provider] || []).slice(-TELEMETRY_WINDOW);
      }
      localStorage.setItem(TELEMETRY_STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      // persistência é opcional — nunca deve quebrar a geração
    }
  }

  // ── Persistência de preferência (localStorage['eduplan_ai_settings']) ──

  _readSettings() {
    try {
      const raw = localStorage.getItem(PROVIDER_SETTINGS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  _writeSettings(patch) {
    try {
      const current = this._readSettings() || {};
      const next = Object.assign({}, current, patch);
      localStorage.setItem(PROVIDER_SETTINGS_KEY, JSON.stringify(next));
      return next;
    } catch (err) {
      console.warn('Could not save AI settings to localStorage:', err);
      return null;
    }
  }

  _resolvePreference(options) {
    if (options && VALID_PREFERENCES.indexOf(options.provider) !== -1) {
      return options.provider;
    }
    if (options && options.userPrefersLocal === false) return AIProviderName.CLOUD;
    if (options && options.userPrefersLocal === true) return AIProviderName.LOCAL;

    const stored = this._readSettings();
    if (stored && VALID_PREFERENCES.indexOf(stored.provider) !== -1) {
      return stored.provider;
    }

    let legacy = null;
    try {
      legacy = localStorage.getItem(LEGACY_PREF_KEY);
    } catch (err) {
      legacy = null;
    }
    if (legacy !== null) return legacy === 'true' ? AIProviderName.LOCAL : AIProviderName.CLOUD;

    // Sem preferência salva — usa Chrome AI (Gemini Nano) como padrão
    return CHROME_AI_CHAIN_DEFAULT;
  }

  getProviderPreference() {
    return this._providerPreference;
  }

  setProviderPreference(preference) {
    if (VALID_PREFERENCES.indexOf(preference) === -1) return this._providerPreference;
    this._providerPreference = preference;
    this._userPrefersLocal = preference === AIProviderName.LOCAL;
    this._saveUserPreference();
    return this._providerPreference;
  }

  // ── Main entry point — escolher provedor com fallback Chrome → Cloud → Local ---

  async getProvider() {
    const chain = await this._resolveProviders();
    if (!chain.length) {
      throw new Error('Nenhum provedor de IA disponível (ChromeAI, LocalAI e CloudAI).');
    }
    const chosen = chain[0];
    await this._finishProviderChoice(chosen.name, chosen.instance);
    return chosen.instance;
  }

  _chainNames() {
    return DECISION_CHAINS[this._providerPreference] || DECISION_CHAINS.auto;
  }

  async _resolveProviders(names) {
    const chain = [];
    for (const name of (names || this._chainNames())) {
      try {
        const instance = await this._instantiate(name);
        if (instance) chain.push({ name, instance });
      } catch (err) {
        console.warn(`AIFactory: provedor "${name}" indisponível:`, err && err.message ? err.message : err);
      }
    }
    return chain;
  }

  async _instantiate(name) {
    if (name === 'chrome') {
      if (!this._chrome) this._chrome = new ChromeAIProvider();
      this._attachProgress(this._chrome);
      const caps = await this._chrome.checkAvailability();
      const ready = caps && caps.supported && caps.available !== 'no' && caps.available !== 'unavailable';
      return ready ? this._chrome : null;
    }

    if (name === AIProviderName.LOCAL) {
      if (!this._local) this._local = new LocalAI();
      this._attachProgress(this._local);
      const caps = await this._local.checkAvailability();
      this._hardwareCheckDone = true;
      return caps && caps.supported ? this._local : null;
    }

    if (name === AIProviderName.CLOUD) {
      if (!this._cloud) {
        const CloudAI = (await import('./cloud-ai.js')).default;
        this._cloud = new CloudAI({ preferredProvider: this._cloudProvider });
      }
      this._attachProgress(this._cloud);
      return this._cloud;
    }

    return null;
  }

  // _withFallback(method, params, options)
  // options.chainNames — sobrescreve a chain de provedores (ex.: ['chrome']).
  // options.persist   — se false, NÃO grava a preferência do usuário em
  //                     localStorage (usado por generateSupportMaterial, que
  //                     força o Gemini Nano sem alterar o provedor global).
  async _withFallback(method, params, options = {}) {
    const start = nowMs();
    const chain = await this._resolveProviders(options.chainNames);
    if (!chain.length) {
      this.recordSessionResult({
        method,
        provider: null,
        ms: nowMs() - start,
        ok: false,
        error: 'Nenhum provedor de IA disponível para a operação solicitada.',
      });
      throw new Error('Nenhum provedor de IA disponível para a operação solicitada.');
    }

    const failures = [];
    for (let i = 0; i < chain.length; i += 1) {
      const entry = chain[i];
      const providerStart = nowMs();
      try {
        if (typeof entry.instance[method] !== 'function') {
          throw new Error(`Provedor ${entry.name} não implementa ${method}().`);
        }
        const result = await entry.instance[method](params);
        // Medição do piloto: só sucesso real de IA (chrome/cloud).
        // O provedor local é fallback determinístico e nunca conta;
        // contingência/recusa no resultado são filtradas na conta.
        // Fire-and-forget: falha do registro não quebra a geração.
        if (entry.name !== AIProviderName.LOCAL && METODOS_GERACAO_IA.indexOf(method) !== -1) {
          try {
            const conta = typeof window !== 'undefined' ? window.DocenteConta : null;
            if (conta && typeof conta.registrarUsoIa === 'function') {
              conta.registrarUsoIa(result);
            }
          } catch (e) { /* medição nunca quebra a geração */ }
        }
        await this._finishProviderChoice(entry.name, entry.instance, { persist: options.persist !== false });
        this.recordSessionResult({
          method,
          provider: entry.name,
          ms: nowMs() - start,
          providerMs: nowMs() - providerStart,
          ok: true,
        });
        return result;
      } catch (err) {
        const message = err && err.message ? err.message : String(err);
        failures.push(`${entry.name}: ${message}`);
        this.recordSessionResult({
          method,
          provider: entry.name,
          ms: nowMs() - start,
          providerMs: nowMs() - providerStart,
          ok: false,
          error: message,
          final: false,
        });
        console.warn(`AIFactory: ${method} falhou no provedor "${entry.name}":`, err);
      }
    }

    const error = new Error(`${method} falhou em todos os provedores — ${failures.join(' | ')}`);
    this.recordSessionResult({
      method,
      provider: chain[chain.length - 1].name,
      ms: nowMs() - start,
      ok: false,
      error: error.message,
    });
    throw error;
  }

  async generateObjectives(params) {
    return await this._withFallback('generateObjectives', params);
  }

  async generateLessonPlan(params) {
    return await this._withFallback('generateLessonPlan', params);
  }

  async refineField(params) {
    const result = await this._withFallback('refineField', params);
    if (result && typeof result === 'object' && !result.refined_value) {
      const value = result.corrected || result.refined || result.content;
      if (typeof value === 'string' && value.trim()) {
        return {
          status: 'success',
          refined_value: value.trim(),
          ai_engine: result.ai_engine || 'Gemini Nano (Local)',
        };
      }
    }
    return result;
  }

  async generateMaterial(params) {
    return await this._withFallback('generateMaterial', params);
  }

  // Material de apoio ao professor — SEMPRE via Gemini Nano (Prompt API).
  // Chain travada em ['chrome']; sem fallback para cloud/local/backend e sem
  // persistir a preferência do usuário (o provedor global não muda).
  async generateSupportMaterial(params) {
    return await this._withFallback('generateMaterial', params, {
      chainNames: ['chrome'],
      persist: false,
    });
  }

  async uploadContext(params) {
    return await this._withFallback('uploadContext', params);
  }

  async checkAvailability() {
    const chain = await this._resolveProviders();
    if (!chain.length) {
      return {
        available: 'no',
        status: 'unavailable',
        supported: false,
        message: 'Nenhum provedor de IA disponível neste ambiente.',
      };
    }
    const first = chain[0];
    let caps = null;
    if (typeof first.instance.checkAvailability === 'function') {
      caps = await first.instance.checkAvailability();
    }
    return Object.assign({}, caps || {}, { provider: first.name });
  }

  // ── Helper: finalizar escolha e salvar preferência do usuário ──

  _saveUserPreference() {
    try {
      localStorage.setItem(LEGACY_PREF_KEY, String(this._userPrefersLocal));
    } catch (e) {
      console.warn('Could not save AI preference to localStorage:', e);
    }
    this._writeSettings({ provider: this._providerPreference });
  }

  async _finishProviderChoice(providerName, instance, options = {}) {
    // Atualizar telemetria baseada na decisão final
    this._telemetry.totalSessions++;
    if (providerName === AIProviderName.LOCAL) {
      this._telemetry.localSessions++;
    } else if (providerName === 'chrome') {
      this._telemetry.chromeSessions = (this._telemetry.chromeSessions || 0) + 1;
    } else {
      this._telemetry.cloudSessions++;
    }

    this.name = providerName;
    this._userPrefersLocal = providerName === AIProviderName.LOCAL;

    // Salvar preferência do usuário (a menos que a chamada peça para não persistir)
    if (options.persist !== false) {
      this._saveUserPreference();
    }

    const meta = DECISION_META[providerName] || { reason: `Provedor ${providerName}`, confidence: 0.9 };
    const decision = {
      session: this._telemetry.totalSessions,
      provider: providerName,
      reason: meta.reason,
    };
    this.decisionHistory.push(decision);
    this._telemetry.decisionHistory = this.decisionHistory;

    if (instance && instance.getTelemetry) {
      try {
        const tel = instance.getTelemetry();
        // Só adota a média do provider quando a factory ainda não tem amostras próprias
        if (tel && typeof tel.avgLatency === 'number' && !(this._telemetry.durations || []).length) {
          this._telemetry.avgLatencyMs = tel.avgLatency;
        }
      } catch (e) {
      }
    }

    this._triggerProgress({
      type: 'decision',
      provider: providerName,
      reason: meta.reason,
      confidence: meta.confidence,
    });

    return instance || (providerName === 'chrome' ? this._chrome : providerName === AIProviderName.LOCAL ? this._local : this._cloud);
  }

  // ── Processar resultado de uma sessão (para telemetria local) ---

  recordSessionResult(result) {
    if (!result || typeof result !== 'object') return;

    const t = this._telemetry;
    const isAttempt = result.final === false;
    const ms = toMs(result.ms !== undefined ? result.ms : result.latencyMs);
    const providerMs = result.providerMs !== undefined ? toMs(result.providerMs) : null;
    const provider = typeof result.provider === 'string' ? result.provider : null;
    const ok = result.ok !== false;

    if (!isAttempt) {
      t.totalOperations = (t.totalOperations || 0) + 1;
      if (ms !== null) boundedPush(t.durations, ms, TELEMETRY_MAX_SAMPLES);
      t.avgLatencyMs = average(t.durations);
      const operation = {
        method: typeof result.method === 'string' ? result.method : null,
        provider,
        ms: ms === null ? 0 : ms,
        ok,
        at: Date.now(),
      };
      if (!ok && result.error) operation.error = String(result.error);
      t.lastOperation = operation;
      this._persistTelemetry();
    }

    if (provider && providerMs !== null) {
      const list = t.providerDurations[provider] || (t.providerDurations[provider] = []);
      boundedPush(list, providerMs, TELEMETRY_MAX_SAMPLES);
    }

    // Compat com o registro legado de sessão (session/fallbackReason)
    t.totalSessions = t.totalSessions || 0;
    t.localSessions = t.localSessions || 0;
    t.hardwareIncompatibleSessions = t.hardwareIncompatibleSessions || 0;
    if (result.session && result.session.name === 'local') t.localSessions++;
    if (result.fallbackReason === 'hardware_incompatible') t.hardwareIncompatibleSessions++;
  }

  // ── Getter para telemetria/estatísticas ---

  getTelemetry() {
    const t = this._telemetry;
    const total = t.totalSessions || 1; // evitar divisão por zero
    const localPct = Math.round((t.localSessions / total) * 100);
    const cloudPct = Math.round((t.cloudSessions / total) * 100);
    const durations = t.durations || [];
    const sample = durations.slice(-TELEMETRY_WINDOW);
    const avgPorProvider = {};
    for (const provider of ['chrome', 'cloud', 'local']) {
      const list = (t.providerDurations && t.providerDurations[provider]) || [];
      avgPorProvider[provider] = Math.round(average(list));
    }
    return {
      localUsage: localPct,
      cloudUsage: cloudPct,
      fallbackRate: Math.round((t.hardwareIncompatibleSessions / total) * 100),
      avgLatency: Math.round(t.avgLatencyMs || 0),
      totalSessions: t.totalSessions,
      hardwareIncompatibleSessions: t.hardwareIncompatibleSessions,
      decisionHistory: t.decisionHistory || [],
      chromeSessions: t.chromeSessions || 0,
      cloudSessions: t.cloudSessions || 0,
      localSessions: t.localSessions || 0,
      avgLatencyMs: Math.round(t.avgLatencyMs || 0),
      avgLatencyMsPorProvider: avgPorProvider,
      p50: percentile(sample, 50),
      p95: percentile(sample, 95),
      totalOperations: t.totalOperations || 0,
      durations: durations.slice(0),
      lastOperation: t.lastOperation ? Object.assign({}, t.lastOperation) : null,
    };
  }

  _attachProgress(instance) {
    if (instance && this._progressCb && typeof instance.onProgress === 'function') {
      instance.onProgress((progress) => this._deliverProgress(progress));
    }
    return instance;
  }

  onProgress(cb) {
    this._progressCb = cb;
    this._attachProgressBus();
    for (const provider of [this._chrome, this._local, this._cloud]) {
      if (provider && typeof provider.onProgress === 'function') {
        provider.onProgress((progress) => this._deliverProgress(progress));
      }
    }
  }

  _attachProgressBus() {
    if (this._progressBusUnsubscribe) return;
    const chrome = typeof window !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!chrome || typeof chrome.onProgress !== 'function') return;
    this._progressBusUnsubscribe = chrome.onProgress((progress) => this._forwardBusProgress(progress));
  }

  _markProgressDelivered(progress) {
    if (!this._deliveredProgress || !progress || typeof progress !== 'object') return false;
    if (this._deliveredProgress.has(progress)) return true;
    this._deliveredProgress.add(progress);
    return false;
  }

  _deliverProgress(progress) {
    this._markProgressDelivered(progress);
    if (typeof this._progressCb !== 'function') return;
    try {
      this._progressCb(progress);
    } catch (e) {
    }
  }

  _forwardBusProgress(progress) {
    if (this._markProgressDelivered(progress)) return;
    if (typeof this._progressCb !== 'function') return;
    try {
      this._progressCb(progress);
    } catch (e) {
    }
  }

// ── Private helpers──

  _triggerProgress(progress) {
    this._deliverProgress(progress);
    if (this._chrome && typeof this._chrome._triggerProgress === 'function') {
      this._chrome._triggerProgress(progress);
    }
    if (this._local && typeof this._local._triggerProgress === 'function') {
      this._local._triggerProgress(progress);
    }
    if (this._cloud && typeof this._cloud._triggerProgress === 'function') {
      this._cloud._triggerProgress(progress);
    }
  }
}

export default AIFactory;
