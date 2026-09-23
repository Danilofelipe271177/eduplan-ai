// AIFactory — Provedor de IA forçado Local (Prompt API / LanguageModel / Gemini Nano)
// Decisão 100% Local, sem fallback para CloudAI.
// Se o modelo LocalAI não estiver disponível, ainda assim tenta usar com aviso ao usuário.

import { LocalAI } from './local-ai.js';
import { OBJECTIVE_SCHEMA, LESSON_PLAN_SCHEMA, MATERIAL_SCHEMA } from './schemas/pedagogical-schemas.js';

// --- Parâmetros globais de configuração ---
// (Removido: decisão de provedor agora é dinâmica via getProvider())

// --- Importações necessárias para fallback ---

import { AIProviderName, AIProvider } from './ai-provider.js';

// --- Classe AIFactory ---

export class AIFactory {
  constructor(options = {}) {
    // Decisão: preferir LocalAI se usuário permitir e hardware compatível,
    // senão cair para CloudAI (Gemini/Groq/Ollama) via backend.
    // options: { userPrefersLocal: boolean, cloudProvider: 'auto'|'gemini'|'groq'|'ollama' }
    // Persistência de preferência do usuário em localStorage
    const storedPref = localStorage.getItem('eduplan_ai_pref_local');
    this._userPrefersLocal = storedPref !== null ? storedPref === 'true' : (options.userPrefersLocal !== false);
    this._cloudProvider = options.cloudProvider || 'auto'; // 'auto' | 'gemini' | 'groq' | 'ollama'
    this.name = 'factory';
    this._local = null;
    this._cloud = null;
    this._hardwareCheckDone = false;
    this._telemetry = {
      totalSessions: 0,
      localSessions: 0,
      cloudSessions: 0,
      hardwareIncompatibleSessions: 0,
      avgLatencyMs: 0,
    };
    // Se usuário já tinha escolhido, respeitar; senão, perguntar na primeira decisão
    this._preferenceAsked = storedPref === null;
  }

  // ── Main entry point — escolher provedor com fallback Local ↔ Cloud ---

  async getProvider() {
    // 1. Se usuário já escolheu uma vez, respeitar imediatamente
    if (!this._preferenceAsked && this._userPrefersLocal !== undefined) {
      // Usuário já escolheu — ir direto para o provedor escolhido
      if (this._userPrefersLocal) {
        // Garantir instância LocalAI
        if (!this._local) {
          this._local = new LocalAI({
            systemPrompt:
              'Você é um assistente pedagógico especializado em planejamento de aulas alinhado à BNCC e Diretrizes do RN.',
            samplingMode: 'creative',
          });
        }
        // Tentar verificar disponibilidade
        let caps = { supported: false, available: 'no' };
        if (this._local) {
          caps = await this._local.checkAvailability();
          this._hardwareCheckDone = true;
        }
        const localSupported = caps.supported && caps.available !== 'no' && caps.available !== 'unavailable';
        if (localSupported) {
          // LocalAI disponível — usar
          return this._finishProviderChoice('local');
        }
        // LocalAI não disponível — cair para cloud
        this._userPrefersLocal = false;
      } else {
        // Usuário escolheu CloudAI — usar provedor cloud
        if (!this._cloud) {
          const CloudAI = (await import('./cloud-ai.js')).default;
          this._cloud = new CloudAI({
            preferredProvider: this._cloudProvider,
          });
        }
        return this._finishProviderChoice('cloud');
      }
    }

    // 2. Primeira vez — perguntar ao usuário ou tentar LocalAI
    // 2. Garantir instância LocalAI (se usuário prefere local ou ainda não decidiu)
    if (this._userPrefersLocal !== false && !this._local) {
      this._local = new LocalAI({
        systemPrompt:
          'Você é um assistente pedagógico especializado em planejamento de aulas alinhado à BNCC e Diretrizes do RN.',
        samplingMode: 'creative',
      });
    }

    // 3. Verificar disponibilidade do LocalAI
    let caps = { supported: false, available: 'no' };
    if (this._local) {
      caps = await this._local.checkAvailability();
      this._hardwareCheckDone = true;
    }

    // 4. Decidir provedor: LocalAI se disponível e usuário prefere (ou ainda não decidiu)
    const localSupported = caps.supported && caps.available !== 'no' && caps.available !== 'unavailable';

    let providerName, providerInstance, decisionReason, decisionConfidence;

    // Se usuário disse que não quer mais LocalAI, pular para cloud
    if (!this._userPrefersLocal) {
      // Usuário explicitamente escolheu CloudAI
      if (!this._cloud) {
        const CloudAI = (await import('./cloud-ai.js')).default;
        this._cloud = new CloudAI({
          preferredProvider: this._cloudProvider,
        });
      }
      providerName = 'cloud';
      providerInstance = this._cloud;
      decisionReason = 'Configuração: CloudAI preferencial';
      decisionConfidence = 0.9;
    } else if (localSupported && this._userPrefersLocal) {
      // LocalAI disponível e usuário prefere (ou ainda não decidiu)
      providerName = 'local';
      providerInstance = this._local;
      decisionReason = 'Prompt API disponível — uso LocalAI';
      decisionConfidence = 1.0;
    } else {
      // Fallback para CloudAI
      this._userPrefersLocal = false; // não tentar local novamente nesta sessão

      if (!this._cloud) {
        const CloudAI = (await import('./cloud-ai.js')).default;
        this._cloud = new CloudAI({
          preferredProvider: this._cloudProvider,
        });
      }

      providerName = 'cloud';
      providerInstance = this._cloud;
      decisionReason = 'LocalAI indisponível — fallback CloudAI';
      decisionConfidence = 0.8;
    }

    // 5. Atualizar telemetria
    this._telemetry.totalSessions++;
    if (providerName === 'local') {
      this._telemetry.localSessions++;
    } else {
      this._telemetry.cloudSessions++;
      this._telemetry.hardwareIncompatibleSessions++; // conta como "incompatível" para o fluxo de fallback
    }

    // Capturar latência do provedor selecionado
    if (providerInstance && providerInstance.getTelemetry) {
      const tel = providerInstance.getTelemetry();
      this._telemetry.avgLatencyMs = tel.avgLatency || this._telemetry.avgLatencyMs;
    }

    // Trigger progress event for UI
    this._triggerProgress({
      type: 'decision',
      provider: providerName,
      reason: decisionReason,
      confidence: decisionConfidence,
    });

    // Register decision history for telemetry
    this._telemetry.decisionHistory = this._telemetry.decisionHistory || [];
    this._telemetry.decisionHistory.push({
      session: this._telemetry.totalSessions,
      provider: providerName,
      reason: decisionReason,
    });

    // 6. Se foi a primeira decisão, perguntar ao usuário e salvar preferência
    if (this._preferenceAsked) {
      this._preferenceAsked = false;
      this._saveUserPreference();
    }

    return providerInstance; // Retorna a instância escolhida (LocalAI ou CloudAI)
  }

  // ── Helper: finalizar escolha e salvar preferência do usuário ──

  _saveUserPreference() {
    try {
      localStorage.setItem('eduplan_ai_pref_local', String(this._userPrefersLocal));
    } catch (e) {
      console.warn('Could not save AI preference to localStorage:', e);
    }
  }

  _finishProviderChoice(providerName) {
    // Atualizar telemetria baseada na decisão final
    this._telemetry.totalSessions++;
    if (providerName === 'local') {
      this._telemetry.localSessions++;
    } else {
      this._telemetry.cloudSessions++;
    }

    // Salvar preferência do usuário
    this._saveUserPreference();

    // Retornar a instância apropriada
    if (providerName === 'local') {
      return this._local;
    } else {
      if (!this._cloud) {
        const CloudAI = (await import('./cloud-ai.js')).default;
        this._cloud = new CloudAI({
          preferredProvider: this._cloudProvider,
        });
      }
      return this._cloud;
    }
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

// ── Private helpers──

  _triggerProgress(progress) {
    if (this._local && typeof this._local._triggerProgress === 'function') {
      this._local._triggerProgress(progress);
    }
    if (this._cloud && typeof this._cloud._triggerProgress === 'function') {
      this._cloud._triggerProgress(progress);
    }
  }
}