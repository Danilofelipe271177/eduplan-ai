(function () {
// Helpers puros do orquestrador (EDU-20: extraidos de app.jsx).
// Carregado antes de app.jsx; expoe window.AppHelpers.
const norm = (s) => (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const AI_PROVIDERS = ['auto', 'chrome', 'local', 'cloud'];

const normalizeAiProvider = (value) => {
  const raw = (value || '').toString().trim().toLowerCase();
  if (AI_PROVIDERS.indexOf(raw) !== -1) return raw;
  if (raw === 'ollama') return 'local';
  return 'chrome';
};

const toObjectiveLines = (list) => {
  const source = Array.isArray(list) ? list : [];
  return source
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        const desc = item.descricao || item.description || item.text || item.objetivo || '';
        if (!desc) return '';
        return item.codigo ? `- [${item.codigo}] ${desc}` : `- ${desc}`;
      }
      return '';
    })
    .filter((line) => line.length > 0);
};

const deriveComponente = (basket, pool) => {
  const skills = Array.isArray(pool) ? pool : [];
  const entries = Array.isArray(basket) ? basket : [];
  const buscar = (codigo) => skills.find(s => s && (s.codigo || s.code) === codigo);
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry) continue;
    if (typeof entry === 'object') {
      const proprio = entry.componente || entry.area || entry.disciplina || entry.subject;
      if (proprio) return proprio;
      const achado = buscar(entry.codigo || entry.code);
      const compProprio = achado && (achado.componente || achado.area);
      if (compProprio) return compProprio;
      continue;
    }
    const achado = buscar(entry);
    const comp = achado && (achado.componente || achado.area);
    if (comp) return comp;
  }
  return '';
};
window.deriveComponente = deriveComponente;

const componenteEmSerieComponente = (serieComponente) => {
  const texto = String(serieComponente || '').trim();
  if (!texto || texto.indexOf(':') === -1) return '';
  return texto.slice(texto.lastIndexOf(':') + 1).trim();
};

const normalizeFactoryPlan = (raw, fallback) => {
  const plan = Object.assign({}, raw);
  const fb = fallback || {};
  if (!plan.tema && plan.title) plan.tema = plan.title;
  if (!plan.visao_geral && plan.overview) plan.visao_geral = plan.overview;
  if (!plan.serie && fb.serie) plan.serie = fb.serie;
  const serie = plan.serie || '';
  const scBackend = String(plan.serie_componente || '').trim();
  const scComponente = componenteEmSerieComponente(scBackend);
  const derivada = fb.disciplinaDerivada || '';
  if (scBackend) {
    plan.serie_componente = scBackend;
    if (scComponente) plan.disciplina = scComponente;
    else if (!plan.disciplina && fb.disciplinaTouched) plan.disciplina = fb.disciplina;
  } else {
    if (!plan.disciplina) plan.disciplina = derivada || (fb.disciplinaTouched ? fb.disciplina : '');
    else if (derivada && !fb.disciplinaTouched && norm(plan.disciplina) !== norm(derivada)) plan.disciplina = derivada;
    if (plan.disciplina) plan.serie_componente = serie ? `${serie}: ${plan.disciplina}` : plan.disciplina;
    else if (serie) plan.serie_componente = serie;
  }
  const rawActivities = Array.isArray(plan.atividades) ? plan.atividades : (Array.isArray(plan.activities) ? plan.activities : []);
  const activities = rawActivities.filter((a) => a && typeof a === 'object').map((a) => Object.assign({}, a, {
    titulo: a.titulo || a.title || 'Atividade',
    visao_geral: a.visao_geral || a.overview || '',
    descricao: a.descricao || a.description || '',
    diferenciacao: a.diferenciacao || a.differentiation || '',
    equivoco_comum: a.equivoco_comum || a.equivoco || ''
  }));
  if (activities.length > 0) plan.atividades = activities;
  else delete plan.atividades;
  if (!plan.avaliacao) plan.avaliacao = plan.assessment || null;
  if (plan.avaliacao) {
    plan.avaliacao = Object.assign({}, plan.avaliacao, {
      tarefa: plan.avaliacao.tarefa || '',
      resposta_exemplar: plan.avaliacao.resposta_exemplar || ''
    });
    if (!plan.avaliacao.tarefa && !plan.avaliacao.resposta_exemplar) plan.avaliacao = null;
  }
  const materials = Array.isArray(plan.materiais_necessarios) ? plan.materiais_necessarios : (Array.isArray(plan.materials) ? plan.materials : []);
  if (materials.length > 0) plan.materiais_necessarios = materials;
  else delete plan.materiais_necessarios;
  const prep = Array.isArray(plan.preparacao_necessaria) ? plan.preparacao_necessaria : [];
  if (prep.length > 0) plan.preparacao_necessaria = prep;
  else delete plan.preparacao_necessaria;
  const equivocos = Array.isArray(plan.equivocos_comuns) ? plan.equivocos_comuns : [];
  if (equivocos.length > 0) plan.equivocos_comuns = equivocos;
  else delete plan.equivocos_comuns;
  return plan;
};

const deriveChromeAiPhase = (status) => {
  if (!status) return 'checking';
  const available = status.available !== undefined && status.available !== null ? status.available : status.status;
  if (available === 'checking' || status.status === 'checking' || available === undefined) return 'checking';
  if (available === 'downloading') return 'checking';
  const readyValues = ['readily', 'after-download', 'downloadable', 'yes', 'available', 'ready'];
  if (status.supported === true || readyValues.indexOf(available) !== -1) return 'ready';
  return 'unavailable';
};


window.AppHelpers = {
  norm, AI_PROVIDERS, normalizeAiProvider, toObjectiveLines,
  deriveComponente, componenteEmSerieComponente, normalizeFactoryPlan,
  deriveChromeAiPhase,
};
})();
