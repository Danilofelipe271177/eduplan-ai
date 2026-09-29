// AIFactory — Cadeia de providers de IA: chrome (Gemini Nano) → cloud (backend) → local (fallback pedagógico)
// chrome: Prompt API do navegador; cloud: nuvem/backend; local: regras pedagógicas BNCC determinísticas.
// O fallback local é o último recurso e responde sempre que a nuvem falhar (offline).

import { LocalAI } from './local-ai.js';
import { OBJECTIVE_SCHEMA, LESSON_PLAN_SCHEMA, MATERIAL_SCHEMA } from '../schemas/pedagogical-schemas.js';

// --- Parâmetros globais de configuração ---
// (Removido: decisão de provedor agora é dinâmica via getProvider())

// --- Importações necessárias para fallback ---

import { AIProviderName, AIProvider } from './ai-provider.js';
import { ChromeAIProvider } from './chrome-ai-provider.js';

const PROVIDER_SETTINGS_KEY = 'eduplan_ai_settings';
const LEGACY_PREF_KEY = 'eduplan_ai_pref_local';
const VALID_PREFERENCES = ['auto', 'chrome', AIProviderName.LOCAL, AIProviderName.CLOUD];

// Provedor padrão — Chrome AI (Gemini Nano) tem prioridade máxima
const CHROME_AI_CHAIN_DEFAULT = 'chrome';

const DECISION_CHAINS = {
  auto: ['chrome', AIProviderName.CLOUD, AIProviderName.LOCAL],
  chrome: ['chrome', AIProviderName.CLOUD, AIProviderName.LOCAL],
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
    };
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

  async _resolveProviders() {
    const chain = [];
    for (const name of this._chainNames()) {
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

  async _withFallback(method, params) {
    const chain = await this._resolveProviders();
    if (!chain.length) {
      throw new Error('Nenhum provedor de IA disponível para a operação solicitada.');
    }

    const failures = [];
    for (const entry of chain) {
      try {
        if (typeof entry.instance[method] !== 'function') {
          throw new Error(`Provedor ${entry.name} não implementa ${method}().`);
        }
        const result = await entry.instance[method](params);
        await this._finishProviderChoice(entry.name, entry.instance);
        return result;
      } catch (err) {
        failures.push(`${entry.name}: ${err && err.message ? err.message : err}`);
        console.warn(`AIFactory: ${method} falhou no provedor "${entry.name}":`, err);
      }
    }

    throw new Error(`${method} falhou em todos os provedores — ${failures.join(' | ')}`);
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

  async _finishProviderChoice(providerName, instance) {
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

    // Salvar preferência do usuário
    this._saveUserPreference();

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
        this._telemetry.avgLatencyMs = tel.avgLatency || this._telemetry.avgLatencyMs;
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
    if (!result) return;

    this._telemetry.totalSessions = this._telemetry.totalSessions || 0;
    this._telemetry.localSessions = this._telemetry.localSessions || 0;

    if (result.session && result.session.name === 'local') {
      this._telemetry.localSessions++;
    }
    if (result.fallbackReason === 'hardware_incompatible') {
      this._telemetry.hardwareIncompatibleSessions++;
    }

    // Atualizar latência média
    const latencies = this._telemetry.avgLatencyMs
      ? [this._telemetry.avgLatencyMs, result.latencyMs || 0]
      : [result.latencyMs || 0];
    this._telemetry.avgLatencyMs =
      latencies.reduce((a, b) => a + b, 0) / latencies.length;
  }

  // ── Getter para telemetria/estatísticas ---

  getTelemetry() {
    const t = this._telemetry;
    const total = t.totalSessions || 1; // evitar divisão por zero
    const localPct = Math.round((t.localSessions / total) * 100);
    const cloudPct = Math.round((t.cloudSessions / total) * 100);
    return {
      localUsage: localPct,
      cloudUsage: cloudPct,
      fallbackRate: Math.round((t.hardwareIncompatibleSessions / total) * 100),
      avgLatency: Math.round(t.avgLatencyMs || 0),
      totalSessions: t.totalSessions,
      hardwareIncompatibleSessions: t.hardwareIncompatibleSessions,
      decisionHistory: t.decisionHistory || [],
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
