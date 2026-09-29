// LEGACY — Mantido apenas para compatibilidade e possível reinício do provedor cloud no futuro.
// IA Factory agora força o uso do LocalAI (Prompt API / Gemini Nano). Este arquivo
// não é instanciado em produção, mas mantido como referência histórica.
// import AIProvider from './ai-provider.js';

// CloudAI — Wrapper dos endpoints /api/ai/* do backend
// Mantém compatibilidade total com provedores existentes:
// - Google Gemini Cloud (default)
// - Groq Cloud
// - Ollama Local
// - Motor Especialista BNCC (regras)

// Usado como fallback quando Prompt API (LocalAI) não está disponível
// ou quando o usuário preferir provedor cloud.

import AIProvider, { AIProviderName } from './ai-provider.js';

export class CloudAI extends AIProvider {
  constructor(options = {}) {
    super();
    this.name = AIProviderName.CLOUD;
    this._preferredProvider = options.preferredProvider || 'auto'; // 'gemini' | 'groq' | 'ollama' | 'auto'
    this._apiBase = '/api/ai';
    this._authHeader = {}; // Será preenchido dinamicamente com JWT
  }

  // ── Cycle: checkAvailability ──

  async checkAvailability() {
    // Cloud AI depende de rede e auth — verificar conectividade básica
    try {
      const res = await fetch('/api/health', { method: 'GET', cache: 'no-cache' });
      if (res.ok) {
        return {
          available: 'yes',
          status: 'available',
          supported: true,
          message: 'Servidor de IA acessível.',
        };
      }
      return {
        available: 'no',
        status: 'unavailable',
        supported: false,
        message: 'Servidor de IA não respondendo.',
      };
    } catch (err) {
      return {
        available: 'no',
        status: 'error',
        supported: false,
        message: `Erro de conexão com servidor: ${err.message}`,
      };
    }
  }

  // ── Cycle: generateObjectives ──

  async generateObjectives(params) {
    const provider = this._selectProvider();
    const endpoint = `/${provider}/generate-objectives`;

    try {
      const res = await fetch(`${this._apiBase}${endpoint}`, {
        method: 'POST',
        headers: {
          ...this._authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || `Falha ${res.status}: ${res.statusText}`
        );
      }

      const data = await res.json();
      return data.objectives || data.objective || [];
    } catch (err) {
      console.error(`CloudAI generateObjectives (${provider}) error:`, err);
      throw err;
    }
  }

  // ── Cycle: generateLessonPlan ──

  async generateLessonPlan(params) {
    const provider = this._selectProvider();
    const endpoint = `/${provider}/generate-lesson-plan`;

    try {
      const res = await fetch(`${this._apiBase}${endpoint}`, {
        method: 'POST',
        headers: {
          ...this._authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || `Falha ${res.status}: ${res.statusText}`
        );
      }

      const data = await res.json();
      return data.plan || data.plan_data || data;
    } catch (err) {
      console.error(`CloudAI generateLessonPlan (${provider}) error:`, err);
      throw err;
    }
  }

  // ── Cycle: generateMaterial ──

  async generateMaterial(params) {
    const provider = this._selectProvider();
    const endpoint = `/${provider}/generate-material`;

    try {
      const res = await fetch(`${this._apiBase}${endpoint}`, {
        method: 'POST',
        headers: {
          ...this._authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || `Falha ${res.status}: ${res.statusText}`
        );
      }

      const data = await res.json();
      return data.material || data;
    } catch (err) {
      console.error(`CloudAI generateMaterial (${provider}) error:`, err);
      throw err;
    }
  }

  // ── Cycle: refineField ──

  async refineField(params) {
    const provider = this._selectProvider();
    const endpoint = `/${provider}/refine-field`;

    try {
      const res = await fetch(`${this._apiBase}${endpoint}`, {
        method: 'POST',
        headers: {
          ...this._authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || `Falha ${res.status}: ${res.statusText}`
        );
      }

      const data = await res.json();
      return data;
    } catch (err) {
      console.error(`CloudAI refineField (${provider}) error:`, err);
      throw err;
    }
  }

  // ── Cycle: uploadContext ──

  async uploadContext(formData) {
    try {
      const res = await fetch('/api/ai/upload-context', {
        method: 'POST',
        headers: {
          ...this._authHeader,
          // FormData não precisa de Content-Type definido — navegador define automaticamente
        },
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || `Falha ${res.status}: ${res.statusText}`
        );
      }

      const data = await res.json();
      return {
        doc_id: data.doc_id,
        filename: data.filename || 'upload',
        text: data.text || '',
        pages: data.pages || 1,
        tables_count: data.tables_count || 0,
        markdown: data.markdown || '',
      };
    } catch (err) {
      console.error('CloudAI uploadContext error:', err);
      throw err;
    }
  }

  // ── Helper interno ──

  _selectProvider() {
    // Ollama removido do fluxo automático — use provider: 'ollama' para forçar
    // No modo 'auto' apenas Gemini Cloud e Groq são tentados.
    const mapping = {
      gemini: 'gemini',
      groq: 'groq',
      ollama: 'ollama', // Mantido apenas para compatibilidade quando explicitamente configurado
      auto: 'gemini', // Default: Gemini Cloud
    };

    return mapping[this._preferredProvider];
  }

  // ── Setter de auth ──

  setAuth(token) {
    if (token) {
      this._authHeader = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      };
    } else {
      this._authHeader = { 'Content-Type': 'application/json' };
    }
  }
}

export default CloudAI;