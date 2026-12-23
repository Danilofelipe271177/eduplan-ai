// EduPlan AI — API Service Layer
// Centralized fetch wrappers for all backend endpoints

// ── Auth (JWT): token em localStorage, Authorization em mutações, evento 401 ──
window.EduAuth = {
  KEY: 'eduplan_auth_token',
  USER_KEY: 'eduplan_auth_user',
  getToken() { try { return localStorage.getItem(this.KEY) || ''; } catch (e) { return ''; } },
  setToken(token, username) {
    try {
      if (token) { localStorage.setItem(this.KEY, token); localStorage.setItem(this.USER_KEY, username || ''); }
      else { localStorage.removeItem(this.KEY); localStorage.removeItem(this.USER_KEY); }
    } catch (e) {}
  },
  getUser() { try { return localStorage.getItem(this.USER_KEY) || ''; } catch (e) { return ''; } },
  headers(extra) {
    const h = Object.assign({}, extra);
    // Conta DocenteIA (ponte Sheets) primeiro; login antigo é reserva.
    const conta = window.DocenteConta ? window.DocenteConta.tokenGuardado() : '';
    const t = conta || this.getToken();
    if (t) h['Authorization'] = 'Bearer ' + t;
    return h;
  },
  async login(username, password) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || ('Login falhou: ' + res.status));
    }
    const data = await res.json();
    this.setToken(data.token, data.username);
    return data;
  },
  logout() { this.setToken(''); },
  async config() {
    try {
      const res = await fetch('/api/auth/config');
      if (!res.ok) return { login_required: false };
      return await res.json();
    } catch (e) { return { login_required: false }; }
  }
};

function _notifyUnauthorized(status) {
  if (status === 401) {
    window.dispatchEvent(new CustomEvent('eduplan:unauthorized'));
  }
}

window.api = {

  // Upload de Documento Contextual (RAG) — DEPRECATED: use window.UploadApi.upload()
  // Mantido para compatibilidade; o novo fluxo assíncrono usa UploadApi direto.
  async uploadContext(formData) {
    console.warn('[DEPRECATED] api.uploadContext: use window.UploadApi.upload()');
    const res = await fetch('/api/ai/upload-context', {
      method: 'POST',
      headers: window.EduAuth.headers(),
      body: formData
    });
    _notifyUnauthorized(res.status);
    if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
    return res.json();
  },

  // Gerar Objetivos de Aprendizagem com IA
  async generateObjectives(params) {
    const resp = await fetch('/api/ai/generate-objectives', {
      method: 'POST',
      headers: window.EduAuth.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params)
    });
    _notifyUnauthorized(resp.status);
    if (!resp.ok) throw new Error(`Generate objectives failed: ${resp.status}`);
    return resp.json();
  },

  // Gerar Plano de Aula com IA
  async generateLessonPlan(params) {
    const response = await fetch('/api/ai/generate-lesson-plan', {
      method: 'POST',
      headers: window.EduAuth.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params)
    });
    _notifyUnauthorized(response.status);
    if (!response.ok) throw new Error(`Generate plan failed: ${response.status}`);
    return response.json();
  },

  // Gerar Material Didatico com IA
  async generateMaterial(params) {
    const response = await fetch('/api/ai/generate-material', {
      method: 'POST',
      headers: window.EduAuth.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params)
    });
    _notifyUnauthorized(response.status);
    if (!response.ok) throw new Error(`Generate material failed: ${response.status}`);
    return response.json();
  },

  // Refinar campo individual com IA
  async refineField(params) {
    const res = await fetch('/api/ai/refine-field', {
      method: 'POST',
      headers: window.EduAuth.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params)
    });
    _notifyUnauthorized(res.status);
    if (!res.ok) throw new Error(`Refine field failed: ${res.status}`);
    return res.json();
  },

  /** @deprecated O Ollama foi substituído pelo Chrome AI (Gemini Nano) como provedor padrão. Este método é mantido apenas para compatibilidade. */
  // Diagnostico Ollama
  async getOllamaDiagnostic() {
    const resp = await fetch('/api/ai/ollama-diagnostic');
    if (!resp.ok) throw new Error(`Ollama diagnostic failed: ${resp.status}`);
    return resp.json();
  },

  // Fale Conosco — POST /api/contact (timeout 15s, guard offline)
  async sendContact({ name, email, subject, message, page, website }) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('OFFLINE: conexão indisponível. Verifique sua internet.');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message, page, website }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        throw new Error('Limite de envios atingido. Tente novamente mais tarde.');
      }
      if (res.status === 422) {
        throw new Error(data.detail || 'Dados inválidos no formulário de contato.');
      }
      if (!res.ok) {
        throw new Error(data.detail || `Falha no envio: ${res.status}`);
      }
      return data;
    } catch (e) {
      if (e && e.name === 'AbortError') {
        throw new Error('Tempo esgotado ao enviar mensagem. Tente novamente.');
      }
      throw e;
    } finally {
      clearTimeout(timer);
    }
  },

  // Buscar habilidades via API (fallback quando nao ha cache local)
  // Normaliza os dois shapes do backend:
  // - /api/skills -> {items, total, total_pages}
  // - /api/semantic-search -> {results, total_results, total_pages, ...}
  // Garante sempre semanticMatch = round(semantic_score*100) para o badge do Explorador.
  async fetchSkillsFromAPI(params) {
    const endpoint = params.q ? `/api/semantic-search?${params.toString()}` : `/api/skills?${params.toString()}`;
    let res = await fetch(endpoint);
    if (!res.ok && params.q) {
      res = await fetch(`/api/skills?${params.toString()}`);
    }
    if (!res.ok) throw new Error(`Fetch skills failed: ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data.results)) {
      const items = data.results.map(r => ({
        ...r,
        semantic_score: typeof r.semantic_score === 'number' ? r.semantic_score : 0,
        semanticMatch: (typeof r.semanticMatch === 'number')
          ? r.semanticMatch
          : Math.round((typeof r.semantic_score === 'number' ? r.semantic_score : 0) * 100)
      }));
      return {
        ...data,
        items,
        total: data.total_results ?? items.length,
        total_pages: data.total_pages ?? 1
      };
    }
    if (Array.isArray(data.items)) {
      return {
        ...data,
        items: data.items.map(r => ({
          ...r,
          semanticMatch: (typeof r.semanticMatch === 'number')
            ? r.semanticMatch
            : Math.round((typeof r.semantic_score === 'number' ? r.semantic_score : 0) * 100)
        }))
      };
    }
    return data;
  },

  // Buscar skill unica por codigo
  async getSkill(codigo) {
    const res = await fetch(`/api/skill/${encodeURIComponent(codigo)}`);
    if (!res.ok) throw new Error('Skill not found');
    return res.json();
  },

  // Estatisticas
  async getStats() {
    const res = await fetch('/api/stats');
    if (!res.ok) throw new Error('Stats fetch failed');
    return res.json();
  },

  // Filtros
  async getFilters() {
    const res = await fetch('/api/filters');
    if (!res.ok) throw new Error('Filters fetch failed');
    return res.json();
  },

  // Exportar plano para DOCX via backend
  async exportDocx(plan) {
    const response = await fetch('/api/export/docx', {
      method: 'POST',
      headers: window.EduAuth.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(plan),
    });
    _notifyUnauthorized(response.status);
    if (!response.ok) throw new Error(`Export docx failed: ${response.status}`);
    return response.blob();
  },

  // Exportar ficha do aluno via backend
  async exportStudentWorksheet(plan) {
    const response = await fetch('/api/export/docx/student-worksheet', {
      method: 'POST',
      headers: window.EduAuth.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(plan),
    });
    _notifyUnauthorized(response.status);
    if (!response.ok) throw new Error(`Export student worksheet failed: ${response.status}`);
    return response.blob();
  },

  // Exportar roteiro do professor via backend
  async exportTeacherGuide(plan, rubric) {
    const response = await fetch('/api/export/docx/teacher-guide', {
      method: 'POST',
      headers: window.EduAuth.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ plan, rubric }),
    });
    _notifyUnauthorized(response.status);
    if (!response.ok) throw new Error(`Export teacher guide failed: ${response.status}`);
    return response.blob();
  }
};

// ── Busca semantica de habilidades (funcão standalone com fallback) ──
// Extrapola do useCallback original do app.jsx
window.fetchSkillsFromServer = async function(filters, currentPage) {
  const params = new URLSearchParams({
    q: filters.q,
    etapa: filters.etapa,
    componente: filters.componente,
    ano: filters.ano,
    apenas_foco: filters.apenas_foco,
    apenas_computacao: filters.apenas_computacao,
    apenas_rn_comp: filters.apenas_rn_comp,
    page: currentPage,
    page_size: 18
  });

  return window.api.fetchSkillsFromAPI(params);
};
