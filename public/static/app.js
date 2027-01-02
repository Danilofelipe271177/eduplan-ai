"use strict";

// EduPlan AI - Main Application Orchestrator
// Decomposed architecture: constants, utils, services, components, views
// Tombstone à prova de falha: se deleted-ids.js não carregar, nada é filtrado (sem crash).
const {
  isDeleted = () => false
} = window.DeletedIds || {};
const {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef
} = React;
const norm = s => (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const AI_PROVIDERS = ['auto', 'chrome', 'local', 'cloud'];
const normalizeAiProvider = value => {
  const raw = (value || '').toString().trim().toLowerCase();
  if (AI_PROVIDERS.indexOf(raw) !== -1) return raw;
  if (raw === 'ollama') return 'local';
  return 'chrome';
};
const toObjectiveLines = list => {
  const source = Array.isArray(list) ? list : [];
  return source.map(item => {
    if (typeof item === 'string') return item.trim();
    if (item && typeof item === 'object') {
      const desc = item.descricao || item.description || item.text || item.objetivo || '';
      if (!desc) return '';
      return item.codigo ? `- [${item.codigo}] ${desc}` : `- ${desc}`;
    }
    return '';
  }).filter(line => line.length > 0);
};
const deriveComponente = (basket, pool) => {
  const skills = Array.isArray(pool) ? pool : [];
  const entries = Array.isArray(basket) ? basket : [];
  const buscar = codigo => skills.find(s => s && (s.codigo || s.code) === codigo);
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
const componenteEmSerieComponente = serieComponente => {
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
    if (scComponente) plan.disciplina = scComponente;else if (!plan.disciplina && fb.disciplinaTouched) plan.disciplina = fb.disciplina;
  } else {
    if (!plan.disciplina) plan.disciplina = derivada || (fb.disciplinaTouched ? fb.disciplina : '');else if (derivada && !fb.disciplinaTouched && norm(plan.disciplina) !== norm(derivada)) plan.disciplina = derivada;
    if (plan.disciplina) plan.serie_componente = serie ? `${serie}: ${plan.disciplina}` : plan.disciplina;else if (serie) plan.serie_componente = serie;
  }
  const rawActivities = Array.isArray(plan.atividades) ? plan.atividades : Array.isArray(plan.activities) ? plan.activities : [];
  const activities = rawActivities.filter(a => a && typeof a === 'object').map(a => Object.assign({}, a, {
    titulo: a.titulo || a.title || 'Atividade',
    visao_geral: a.visao_geral || a.overview || '',
    descricao: a.descricao || a.description || '',
    diferenciacao: a.diferenciacao || a.differentiation || '',
    equivoco_comum: a.equivoco_comum || a.equivoco || ''
  }));
  if (activities.length > 0) plan.atividades = activities;else delete plan.atividades;
  if (!plan.avaliacao) plan.avaliacao = plan.assessment || null;
  if (plan.avaliacao) {
    plan.avaliacao = Object.assign({}, plan.avaliacao, {
      tarefa: plan.avaliacao.tarefa || '',
      resposta_exemplar: plan.avaliacao.resposta_exemplar || ''
    });
    if (!plan.avaliacao.tarefa && !plan.avaliacao.resposta_exemplar) plan.avaliacao = null;
  }
  const materials = Array.isArray(plan.materiais_necessarios) ? plan.materiais_necessarios : Array.isArray(plan.materials) ? plan.materials : [];
  if (materials.length > 0) plan.materiais_necessarios = materials;else delete plan.materiais_necessarios;
  const prep = Array.isArray(plan.preparacao_necessaria) ? plan.preparacao_necessaria : [];
  if (prep.length > 0) plan.preparacao_necessaria = prep;else delete plan.preparacao_necessaria;
  const equivocos = Array.isArray(plan.equivocos_comuns) ? plan.equivocos_comuns : [];
  if (equivocos.length > 0) plan.equivocos_comuns = equivocos;else delete plan.equivocos_comuns;
  return plan;
};
const deriveChromeAiPhase = status => {
  if (!status) return 'checking';
  const available = status.available !== undefined && status.available !== null ? status.available : status.status;
  if (available === 'checking' || status.status === 'checking' || available === undefined) return 'checking';
  if (available === 'downloading') return 'checking';
  const readyValues = ['readily', 'after-download', 'downloadable', 'yes', 'available', 'ready'];
  if (status.supported === true || readyValues.indexOf(available) !== -1) return 'ready';
  return 'unavailable';
};

// Fonte única: definido em js/utils/formatters.js (carregado antes deste arquivo).
const AREA_CROSS_MAP = window.AREA_CROSS_MAP || {
  'fisica': 'ciencias da natureza e suas tecnologias',
  'quimica': 'ciencias da natureza e suas tecnologias',
  'biologia': 'ciencias da natureza e suas tecnologias',
  'ciencias da natureza': 'ciencias da natureza e suas tecnologias',
  'ciencias': 'ciencias da natureza e suas tecnologias',
  'historia': 'ciencias humanas e sociais aplicadas',
  'geografia': 'ciencias humanas e sociais aplicadas',
  'sociologia': 'ciencias humanas e sociais aplicadas',
  'filosofia': 'ciencias humanas e sociais aplicadas',
  'lingua portuguesa': 'linguagens e suas tecnologias',
  'arte': 'linguagens e suas tecnologias',
  'educacao fisica': 'linguagens e suas tecnologias',
  'lingua inglesa': 'linguagens e suas tecnologias',
  'lingua espanhola': 'linguagens e suas tecnologias',
  'matematica': 'matematica e suas tecnologias'
};
class SavedPlansErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      retry: 0
    };
    this.handleRetry = this.handleRetry.bind(this);
  }
  static getDerivedStateFromError() {
    return {
      hasError: true
    };
  }
  componentDidCatch(error, info) {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('[SavedPlansErrorBoundary]', error, info);
    }
  }
  handleRetry() {
    this.setState(s => ({
      hasError: false,
      retry: (s.retry || 0) + 1
    }));
  }
  render() {
    if (this.state.hasError) {
      return /*#__PURE__*/React.createElement("div", {
        className: "w-full min-w-0 p-6 text-center",
        role: "alert"
      }, /*#__PURE__*/React.createElement("h2", {
        id: "saved-plans-title",
        className: "font-extrabold text-xl text-foreground"
      }, "Meus Planos de Aula"), /*#__PURE__*/React.createElement("p", {
        className: "text-muted-foreground text-sm mt-2"
      }, "N\xE3o foi poss\xEDvel carregar Meus Planos."), /*#__PURE__*/React.createElement("button", {
        onClick: this.handleRetry,
        className: "mt-4 rounded-full bg-primary text-primary-foreground font-bold text-sm px-4 py-2 cursor-pointer min-h-[44px]"
      }, "Tentar novamente"));
    }
    return /*#__PURE__*/React.createElement(React.Fragment, {
      key: this.state.retry
    }, this.props.children);
  }
}
;

// ---------------------------------------------------------------------------
// Modal do material de apoio (T6–T9): presets + helpers de export/cópia.
// No escopo do módulo (fora do App) p/ serem testáveis em Jest
// (tests/lessonplan-support-materials.test.jsx) — expostos via window.
// ---------------------------------------------------------------------------

// Os custom_prompt são a INSTRUÇÃO ESPECÍFICA que o provider do navegador injeta no
// template do material (chrome-ai-provider.generateMaterial). Eles definem a entrega de
// cada botão; o padrão profissional (contextualização no cotidiano, temas atuais sem
// inventar dados, formato de item do ENEM em Anos Finais/EM, Bloom, DUA/AEE) vive no
// SUPPORT_QUALITY_RULES do provider, para valer em todo material gerado.
const SUPPORT_PRESETS = {
  dever_casa: {
    label: 'Dever de casa',
    icon: 'home_work',
    material_type: 'exercises',
    num_questions: 5,
    num_options: 4,
    custom_prompt: 'Crie um dever de casa que consolide o que foi trabalhado nesta aula e que o estudante consiga fazer sozinho, em casa, sem internet e sem laboratório. Ancore cada questão no cotidiano dele (rotina da casa, bairro, transporte, mercado, água e energia, esporte, redes sociais) e peça pelo menos um registro simples da própria realidade (medida, lista, desenho ou foto descrita). Use 4 alternativas por questão, progredindo da compreensão à aplicação, e traga pelo menos uma questão ligada a um tema contemporâneo (meio ambiente, tecnologia, saúde ou cidadania). Nas orientações ao estudante, deixe claro o que fazer, o tempo estimado (10 a 20 minutos), o que entregar e o critério de conclusão. No comentário do gabarito, mostre o erro típico de quem escolhe a principal distratora e sugira uma retomada rápida.'
  },
  mais_opcoes: {
    label: 'Mais opções',
    icon: 'diversity_3',
    material_type: 'lesson_plan',
    custom_prompt: 'Para cada atividade do plano, crie pelo menos três versões equivalentes no objetivo e diferentes no acesso: nível de apoio (com passo a passo, exemplo resolvido ou andaime), formato de registro (oral, desenho, tabela, áudio ou produção digital) e agrupamento (duo, trio ou turma inteira), sempre prevendo adaptação para estudantes com deficiência (DUA/AEE). Registre cada versão como um momento do roteiro, usando o campo de tempo para nomear a versão e a duração (ex.: "Versão apoio — 15 min"), ligue cada versão a uma situação real e atual do cotidiano do estudante e feche dizendo o que o professor observa para saber se a turma aprendeu.'
  },
  avaliacoes_formativas: {
    label: 'Avaliações formativas',
    icon: 'quiz',
    material_type: 'lesson_plan',
    custom_prompt: 'Desenhe uma avaliação formativa rápida (2 a 5 minutos) para cada momento do plano, que caiba na própria aula: bilhete de saída, papel de um minuto, dedos de 1 a 5, votação rápida, mini-checagem com uma questão contextualizada ou uma produção curta. Para cada uma, escreva o comando exato para o estudante, o critério de êxito observável (o que a resposta precisa mostrar para indicar aprendizagem), o que o professor faz com o resultado (retomada imediata, agrupamento por necessidade ou desafio extra) e uma versão adaptada (oral, apoio visual ou tempo adicional) para DUA/AEE. Termine com o procedimento de fechamento da aula, quando o professor olha os dados do dia.'
  },
  ganchos: {
    label: 'Mais ganchos',
    icon: 'bolt',
    material_type: 'lesson_plan',
    custom_prompt: 'Crie aberturas engajadoras de 5 a 10 minutos para cada momento da aula, cada uma com uma pergunta disparadora ou um desafio ligado ao cotidiano e ao mundo atual do estudante (tecnologia e inteligência artificial, meio ambiente e clima, saúde, esporte, mídia e desinformação, cultura local), sempre verificável e sem inventar dados, notícias ou estatísticas. Cada gancho deve terminar com a ponte explícita para o objetivo da aula, prever a primeira fala do professor e a reação esperada da turma, e trazer uma variação mais simples para a Educação Infantil e os Anos Iniciais quando for o caso.'
  },
  teste_10x5: {
    label: 'Teste 10x5',
    icon: 'assignment',
    material_type: 'exercises',
    num_questions: 10,
    num_options: 5,
    custom_prompt: 'Crie um teste diagnóstico com 10 questões objetivas e 5 alternativas cada (A a E), sendo apenas uma correta. Em Anos Finais e Ensino Médio, siga o formato dos itens do ENEM: cada questão começa com um contexto/situação-problema atual e do cotidiano (2 a 4 linhas) e só depois apresenta o comando; as alternativas têm extensão e estrutura parecidas e os distratores vêm de erros conceituais típicos da etapa. Distribua a dificuldade pela Taxonomia de Bloom, com pelo menos dois itens de aplicação ou análise, e apoie dois itens em tabela, gráfico, esquema ou texto de divulgação, sempre com dados simplificados e plausíveis. Feche com o gabarito comentado: por que a correta está certa, qual erro o distrator principal revela e uma recomendação de retomada.'
  }
};

// Fallback do material_type quando NÃO há preset_id: mapa do supportMaterial.type
// gerado pela IA (o type da IA é instável — com preset, o preset sempre vence).
const SUPPORT_DOCX_TYPE_FALLBACK = {
  exercises: 'exercises',
  lesson_plan: 'lesson_script',
  summary: 'summary',
  lesson_script: 'lesson_script',
  presentation: 'presentation'
};

// Chaves técnicas não renderizadas como conteúdo (espelha _TECHNICAL_KEYS do
// docx_generator.py) — fora delas, TODO campo vira texto na cópia (G3).
const SUPPORT_COPY_TECHNICAL = ['type', 'material_type', 'preset_id', 'plan_context', 'status', 'ai_engine', 'provider', 'id', 'gerado_em'];
const copyJson = value => {
  try {
    return JSON.stringify(value, null, 2);
  } catch (e) {
    return String(value);
  }
};

// String folha → texto; não-string (ex.: objeto malformado da IA) → JSON
// indentado — nunca "[object Object]" (G3: nada de conteúdo se perde).
const copyAsText = value => typeof value === 'string' ? value : copyJson(value);

// Valor sem conteúdo (vazio) não gera linha nem extra na cópia; 0/false são conteúdo.
const copyVazio = v => v == null || v === '' || Array.isArray(v) && v.length === 0 || typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0;

// Campos de `obj` fora de `handled` (não renderizados acima) → JSON indentado
// (nada se perde na cópia); chaves técnicas e vazios são ignorados.
const copyExtras = (obj, handled) => {
  const extras = {};
  let temExtras = false;
  Object.keys(obj || {}).forEach(k => {
    if (handled.indexOf(k) === -1 && SUPPORT_COPY_TECHNICAL.indexOf(k) === -1 && !copyVazio(obj[k])) {
      extras[k] = obj[k];
      temExtras = true;
    }
  });
  return temExtras ? copyJson(extras) : '';
};

// T8 — slug do tema p/ filename (mesmo critério do _slugify do backend).
const slugifyDocxName = text => String(text || '').normalize('NFD').replace(/[^\x00-\x7F]/g, '') // não-ascii → removido
.toLowerCase().replace(/[^a-z0-9]+/g, '-') // espaços/pontuação → hífen
.replace(/^-+|-+$/g, '').slice(0, 40).replace(/^-+|-+$/g, '');

// T6 — payload do export DOCX: preset_id vence o type da IA no backend e
// material_type deriva do preset.id; supportMaterial.type só faz fallback.
const buildSupportDocxPayload = (material, preset, plan) => {
  const mat = material || {};
  const p = plan || {};
  const presetId = preset && preset.id ? String(preset.id) : '';
  const presetCfg = presetId ? SUPPORT_PRESETS[presetId] : null;
  const materialType = presetCfg && presetCfg.material_type || SUPPORT_DOCX_TYPE_FALLBACK[mat.type] || 'exercises';
  const habilidades = Array.isArray(p.habilidades) ? p.habilidades : [];
  const planContext = {};
  const tema = p.tema || mat.tema || mat.theme || mat.title || '';
  if (tema) planContext.tema = tema;
  const bncc = habilidades[0] && habilidades[0].codigo || mat.bncc_code || mat.codigo_bncc || '';
  if (bncc) planContext.bncc_code = bncc;
  const level = p.serie || mat.education_level || '';
  if (level) planContext.level = level;
  const payload = {
    material_type: materialType,
    material_data: mat
  };
  if (presetId) payload.preset_id = presetId;
  if (Object.keys(planContext).length > 0) payload.plan_context = planContext;
  return payload;
};

// T8 — material-<preset_id>-<slug-do-tema>.docx (espelha o backend); sem tema,
// omite o slug; sem preset_id, usa 'apoio'.
const buildSupportDocxFilename = payload => {
  const presetSafe = String(payload && payload.preset_id || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').slice(0, 30).replace(/^[-_]+|[-_]+$/g, '') || 'apoio';
  const ctx = payload && payload.plan_context || {};
  const slug = slugifyDocxName(ctx.tema);
  return slug ? `material-${presetSafe}-${slug}.docx` : `material-${presetSafe}.docx`;
};

// T7 — texto da cópia SEM truncamento: seções legíveis dos campos estruturados
// (instructions, timeline tempo→professor→aluno, gabarito completo…) + JSON
// indentado dos campos não cobertos — escolha documentada: nenhum campo extra é
// perdido (G3). `handled` é montado campo a campo, apenas com o que foi de fato
// renderizado: campo estruturado malformado (ex.: questions como objeto em vez
// de array) NÃO é marcado e vira JSON em CAMPOS ADICIONAIS.
const buildSupportCopyText = material => {
  const m = material || {};
  const partes = [];
  const handled = [];
  if (!copyVazio(m.title)) {
    partes.push(copyAsText(m.title));
    handled.push('title');
  }
  if (!copyVazio(m.overview)) {
    partes.push(`Visão geral: ${copyAsText(m.overview)}`);
    handled.push('overview');
  }
  if (!copyVazio(m.objective)) {
    partes.push(`Objetivo: ${copyAsText(m.objective)}`);
    handled.push('objective');
  }
  if (!copyVazio(m.instructions)) {
    partes.push(typeof m.instructions === 'string' ? `Instruções: ${m.instructions}` : `Instruções:\n${copyJson(m.instructions)}`);
    handled.push('instructions');
  }
  if (Array.isArray(m.questions) && m.questions.length > 0) {
    partes.push('QUESTÕES:');
    m.questions.forEach((q, i) => {
      const quest = q || {};
      const cobertos = [];
      if (!copyVazio(quest.statement)) {
        partes.push(`${i + 1}. ${copyAsText(quest.statement)}`);
        cobertos.push('statement');
      }
      if (Array.isArray(quest.options)) {
        quest.options.forEach((o, j) => partes.push(`   ${String.fromCharCode(65 + j)}) ${typeof o === 'string' ? o : copyJson(o)}`));
        cobertos.push('options');
      }
      if (!copyVazio(quest.explanation)) {
        partes.push(`   Comentário: ${copyAsText(quest.explanation)}`);
        cobertos.push('explanation');
      }
      const extras = copyExtras(quest, cobertos);
      if (extras) partes.push(extras);
    });
    handled.push('questions');
  }
  if (Array.isArray(m.timeline) && m.timeline.length > 0) {
    partes.push('MOMENTOS:');
    m.timeline.forEach((t, i) => {
      const tl = t || {};
      const cobertos = [];
      if (!copyVazio(tl.time)) {
        partes.push(`- ${copyAsText(tl.time)}`);
        cobertos.push('time');
      } else {
        partes.push(`- Momento ${i + 1}`);
      }
      if (!copyVazio(tl.teacher_action)) {
        partes.push(`  Professor: ${copyAsText(tl.teacher_action)}`);
        cobertos.push('teacher_action');
      }
      if (!copyVazio(tl.student_activity)) {
        partes.push(`  Estudante: ${copyAsText(tl.student_activity)}`);
        cobertos.push('student_activity');
      }
      const extras = copyExtras(tl, cobertos);
      if (extras) partes.push(extras);
    });
    handled.push('timeline');
  }
  if (!copyVazio(m.formative_eval)) {
    partes.push(`Avaliação formativa: ${copyAsText(m.formative_eval)}`);
    handled.push('formative_eval');
  }
  if (Array.isArray(m.answer_key) && m.answer_key.length > 0) {
    partes.push('GABARITO:');
    m.answer_key.forEach((g, i) => {
      const gab = g || {};
      const cobertos = [];
      if (!copyVazio(gab.number)) cobertos.push('number');
      const temResposta = !copyVazio(gab.answer);
      if (temResposta) cobertos.push('answer');
      const resposta = temResposta ? typeof gab.answer === 'string' ? gab.answer : copyJson(gab.answer) : '';
      let linha = `${!copyVazio(gab.number) ? gab.number : i + 1}: ${resposta}`;
      if (!copyVazio(gab.comment)) {
        linha += ` — ${copyAsText(gab.comment)}`;
        cobertos.push('comment');
      }
      partes.push(linha);
      const extras = copyExtras(gab, cobertos);
      if (extras) partes.push(`   ${extras}`);
    });
    handled.push('answer_key');
  }
  const extrasMaterial = copyExtras(m, handled);
  if (extrasMaterial) {
    partes.push('CAMPOS ADICIONAIS:');
    partes.push(extrasMaterial);
  }
  return partes.join('\n');
};
const copySupportMaterial = (material, notify) => {
  try {
    const promessa = navigator.clipboard.writeText(buildSupportCopyText(material));
    // writeText rejeita fora do try (ex.: permissão negada) → catch explícito:
    // sem ele, unhandled rejection com o toast de sucesso já exibido.
    if (promessa && typeof promessa.catch === 'function') promessa.catch(() => notify('Não foi possível copiar.'));
    notify('Material copiado!');
  } catch (e) {
    notify('Não foi possível copiar.');
  }
};

// T6 — handler do "Baixar DOCX" (antes inline no modal). doFetch = checkedFetch
// do App; injetável p/ teste (mock de fetch + asserção do payload e do filename).
// A falha é explicada por status: 401 abre o login (evento eduplan:unauthorized),
// 403 = exportação indisponível neste ambiente, 5xx = erro do servidor,
// sem status = queda de rede. O `detail` do servidor vai para o console.
const runSupportDocxExport = async ({
  material,
  preset,
  plan,
  notify,
  doFetch
}) => {
  notify('Gerando DOCX do material...');
  try {
    const payload = buildSupportDocxPayload(material, preset, plan);
    const fetchFn = doFetch || ((u, o) => fetch(u, o));
    const resp = await fetchFn('/api/export/material-docx', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) {
      let detalhe = '';
      try {
        const texto = await resp.text();
        try {
          const j = JSON.parse(texto);
          detalhe = j && j.detail || texto || '';
        } catch (e) {
          detalhe = texto || '';
        }
      } catch (e) {/* corpo ilegível: segue sem detalhe */}
      const erro = new Error(`status ${resp.status}${detalhe ? ` — ${detalhe}` : ''}`);
      erro.status = resp.status;
      erro.detalhe = detalhe;
      throw erro;
    }
    const blob = await resp.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildSupportDocxFilename(payload);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    notify('Download concluído!');
  } catch (e) {
    const status = e && e.status;
    if (status === 401) {
      window.dispatchEvent(new CustomEvent('eduplan:unauthorized'));
      notify('Entre para exportar o material.');
    } else if (status === 403) {
      console.warn('[support-docx] 403 na exportação:', e && e.detalhe || e);
      notify('Exportação indisponível neste ambiente (o servidor exigiu autenticação).');
    } else if (status >= 500) {
      console.warn(`[support-docx] erro ${status} na exportação:`, e && e.detalhe || e);
      notify('O servidor não conseguiu gerar o arquivo. Tente de novo.');
    } else {
      console.warn('[support-docx] falha na exportação:', e);
      notify('Não foi possível gerar o DOCX (sem conexão com o servidor?).');
    }
  }
};

// Helpers do modal expostos p/ teste Jest (tests/lessonplan-support-materials.test.jsx).
window.EduPlanSupportDocx = {
  buildPayload: buildSupportDocxPayload,
  buildFilename: buildSupportDocxFilename,
  buildCopyText: buildSupportCopyText,
  copyMaterial: copySupportMaterial,
  runExport: runSupportDocxExport
};

// ── Material de apoio — fallback da nuvem ────────────────────────────────
// Normaliza a resposta de /api/ai/generate-material para o MESMO shape que o
// modal renderiza (title, overview, instructions, questions, answer_key,
// objective, timeline, formative_eval, ai_engine). O backend devolve o dict do
// material_engine (nomes em inglês, mas às vezes em português); campos vazios
// são omitidos para o modal cair no bloco "formato bruto" quando não houver
// nada estruturado para mostrar.
// F2 — resposta vazia não pode terminar em modal em branco silencioso: só há
// material utilizável quando algum bloco renderizável veio preenchido.
const temConteudoMaterial = material => {
  const m = material || {};
  const texto = v => typeof v === 'string' && v.trim() !== '';
  const temLista = v => Array.isArray(v) && v.length > 0;
  return texto(m.overview) || texto(m.instructions) || texto(m.objective) || texto(m.formative_eval) || temLista(m.questions) || temLista(m.timeline) || temLista(m.answer_key) || temLista(m.slides) || temLista(m.core_concepts);
};
const normalizeSupportMaterialResponse = (raw, engineFallback) => {
  const src = raw && typeof raw === 'object' && raw.material && typeof raw.material === 'object' ? raw.material : raw && typeof raw === 'object' ? raw : {};
  const lista = v => Array.isArray(v) ? v : [];
  const texto = v => {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return v.map(texto).filter(Boolean).join('\n');
    return Object.keys(v).map(k => `${k}: ${texto(v[k])}`).join('\n');
  };
  const primeiraChave = (obj, chaves) => {
    for (let i = 0; i < chaves.length; i++) {
      if (obj && obj[chaves[i]] != null && obj[chaves[i]] !== '') return obj[chaves[i]];
    }
    return '';
  };
  const questions = lista(primeiraChave(src, ['questions', 'questoes'])).map(q => {
    if (!q || typeof q !== 'object') return {
      statement: texto(q),
      options: [],
      explanation: ''
    };
    return {
      statement: texto(primeiraChave(q, ['statement', 'question', 'enunciado', 'pergunta', 'text'])),
      options: lista(primeiraChave(q, ['options', 'alternativas', 'choices'])).map(texto),
      explanation: texto(primeiraChave(q, ['explanation', 'comment', 'comentario', 'justificativa']))
    };
  }).filter(q => q.statement);
  const timeline = lista(primeiraChave(src, ['timeline', 'momentos', 'roteiro'])).map(t => {
    if (!t || typeof t !== 'object') return null;
    return {
      time: texto(primeiraChave(t, ['time', 'tempo', 'duration'])),
      teacher_action: texto(primeiraChave(t, ['teacher_action', 'teacher', 'professor'])),
      student_activity: texto(primeiraChave(t, ['student_activity', 'student', 'estudante']))
    };
  }).filter(t => t && (t.teacher_action || t.student_activity));
  const answerKey = lista(primeiraChave(src, ['answer_key', 'gabarito'])).map((g, gi) => {
    if (!g || typeof g !== 'object') return {
      number: gi + 1,
      answer: texto(g),
      comment: ''
    };
    return {
      number: g.number || gi + 1,
      answer: texto(primeiraChave(g, ['answer', 'resposta'])),
      comment: texto(primeiraChave(g, ['comment', 'comentario', 'explanation']))
    };
  }).filter(g => g.answer);
  const normalizado = Object.assign({}, src);
  const definir = (chave, valor) => {
    const vazio = valor == null || valor === '' || Array.isArray(valor) && valor.length === 0;
    if (vazio) delete normalizado[chave];else normalizado[chave] = valor;
  };
  normalizado.title = texto(primeiraChave(src, ['title', 'titulo'])) || 'Material de apoio';
  definir('overview', texto(primeiraChave(src, ['overview', 'visao_geral', 'contextualizacao'])));
  definir('instructions', texto(primeiraChave(src, ['instructions', 'orientacoes', 'instrucoes'])));
  definir('questions', questions);
  definir('answer_key', answerKey);
  definir('objective', texto(primeiraChave(src, ['objective', 'objetivo'])));
  definir('timeline', timeline);
  definir('formative_eval', texto(primeiraChave(src, ['formative_eval', 'avaliacao_formativa'])));
  normalizado.ai_engine = texto(src.ai_engine) || texto(engineFallback) || 'nuvem';
  return normalizado;
};
window.EduPlanSupportMaterial = {
  normalize: normalizeSupportMaterialResponse,
  hasContent: temConteudoMaterial
};

// Medição de uso de IA do piloto (ponte v4): registra só sucesso
// real do backend. O caminho Nano/factory registra na AIFactory,
// então aqui não há contagem dupla. Fire-and-forget: falha do
// registro nunca quebra nem atrasa a geração.
const registrarUsoIaBackend = (resultado, engine) => {
  try {
    if (window.DocenteConta && typeof window.DocenteConta.registrarUsoIa === 'function') {
      window.DocenteConta.registrarUsoIa(resultado, engine);
    }
  } catch (e) {/* medição nunca quebra a geração */}
};
function App() {
  // Views: 'explorer' | 'temas_atualidades' | 'novo_plano' (fluxo interno) | 'lesson_plan' (fluxo interno) | 'saved_plans' | 'edit_plan' (fluxo interno) | 'second_brain'
  const [currentView, setCurrentView] = useState('explorer');

  // PWA & Conectividade Offline/Online
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [canInstallPWA, setCanInstallPWA] = useState(false);
  const [isPWAInstalled, setIsPWAInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  });

  // Theme State
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('eduplan_theme') === 'dark');

  // Planos Salvos com Armazenamento Hibrido IndexedDB + LocalStorage Fallback
  const [savedPlans, setSavedPlans] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_saved_plans_v2');
      if (!stored) return INITIAL_RECENT_PLANS;
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return INITIAL_RECENT_PLANS;
      const existingIds = new Set(parsed.map(p => p.id));
      const filteredParsed = parsed.filter(p => !isDeleted(p.id));
      const existingFilteredIds = new Set(filteredParsed.map(p => p.id));
      const missingDefaults = INITIAL_RECENT_PLANS.filter(p => !existingFilteredIds.has(p.id) && !isDeleted(p.id));
      if (missingDefaults.length > 0) {
        const merged = [...missingDefaults, ...filteredParsed].filter(p => !isDeleted(p.id));
        try {
          localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(merged));
        } catch (e) {}
        return merged;
      }
      return filteredParsed;
    } catch {
      return INITIAL_RECENT_PLANS;
    }
  });

  // Estados de Busca e Filtro para a Lista de Planos
  const [savedPlansSearch, setSavedPlansSearch] = useState('');
  const [savedPlansFilterDisc, setSavedPlansFilterDisc] = useState('todas');
  const [savedPlansFilterClass, setSavedPlansFilterClass] = useState('todas');

  // Estados de Ordenacao e Periodo para a Lista de Planos (Sort + Periodo)
  const [savedPlansSort, setSavedPlansSort] = useState('recentes');
  const [savedPlansDateFilter, setSavedPlansDateFilter] = useState('todos');

  // Estados para o Menu de 3 Pontinhos (Acoes: Editar, Compartilhar, Deletar)
  const [activeDropdownPlanId, setActiveDropdownPlanId] = useState(null);
  const [editingPlanModal, setEditingPlanModal] = useState(null);
  const [sharePlanModal, setSharePlanModal] = useState(null);
  // Compartilhamento com professores (níveis estilo Google Docs).
  const [compartilharPlan, setCompartilharPlan] = useState(null);
  const nivelDoPlanoApp = plan => window.DocenteBanco && window.DocenteBanco.nivelDoPlano ? window.DocenteBanco.nivelDoPlano(plan) : 'dono';
  const podeEditarPlanoApp = plan => {
    const nivel = nivelDoPlanoApp(plan);
    return nivel === 'dono' || nivel === 'editar';
  };
  const [deleteConfirmPlan, setDeleteConfirmPlan] = useState(null);

  // Estados do Modal de Backup & Restauracao (.json)
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [backupDragActive, setBackupDragActive] = useState(false);
  const [backupImportFile, setBackupImportFile] = useState(null);
  const [backupPreviewData, setBackupPreviewData] = useState(null);
  const [backupImportMode, setBackupImportMode] = useState('merge');
  const [isProcessingBackup, setIsProcessingBackup] = useState(false);
  const [backupError, setBackupError] = useState(null);

  // === Editor Profissional de Plano de Aula ===
  const [editPlanData, setEditPlanData] = useState(null);
  const [editFieldModal, setEditFieldModal] = useState(null);
  const [aiRefineModal, setAiRefineModal] = useState(false);
  const [aiRefineInstruction, setAiRefineInstruction] = useState('');
  const [isAiRefining, setIsAiRefining] = useState(false);

  // === Configuracoes de Conexao com IA (H3: chaves SOMENTE no servidor via env) ===
  const [aiSettings, setAiSettings] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_ai_settings');
      const parsed = stored ? JSON.parse(stored) : null;
      return {
        provider: normalizeAiProvider(parsed?.provider),
        ollamaUrl: parsed?.ollamaUrl || 'http://localhost:11434',
        ollamaModel: parsed?.ollamaModel || 'gemma3:4b'
      };
    } catch (e) {
      return {
        provider: 'auto',
        ollamaUrl: 'http://localhost:11434',
        ollamaModel: 'gemma3:4b'
      };
    }
  });
  const [isAiSettingsModalOpen, setIsAiSettingsModalOpen] = useState(false);

  // === Conta DocenteIA (e-mail institucional + senha, ponte Sheets) ===
  const [authUser, setAuthUser] = useState(() => {
    const u = window.DocenteConta ? window.DocenteConta.usuarioGuardado() : null;
    return u ? u.nome || u.email : '';
  });
  const [authUsuario, setAuthUsuario] = useState(() => window.DocenteConta ? window.DocenteConta.usuarioGuardado() : null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginTelaInicial, setLoginTelaInicial] = useState('entrar');
  const [loginEmailInicial, setLoginEmailInicial] = useState('');
  const [isPerfilModalOpen, setIsPerfilModalOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  // Porta de entrada (2026-12-25, pedido do Danilo: retirar o
  // botão de visitante): sem sessão, só boas-vindas e conta —
  // o app não renderiza para visitante, nem com a dispensa antiga
  // guardada no aparelho. Token sem usuário guardado é sessão
  // restaurando: espera a restauração antes de mostrar a porta.
  const [restaurandoSessao, setRestaurandoSessao] = useState(() => !!(window.DocenteConta && window.DocenteConta.tokenGuardado() && !window.DocenteConta.usuarioGuardado()));
  const abrirConta = (tela, email) => {
    setLoginTelaInicial(['cadastrar', 'recuperar'].indexOf(tela) !== -1 ? tela : 'entrar');
    setLoginEmailInicial(email || '');
    setIsLoginModalOpen(true);
  };
  const [activePlanView, setActivePlanView] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_saved_plans_v2');
      const list = stored ? JSON.parse(stored) : INITIAL_RECENT_PLANS;
      return list[0] || INITIAL_RECENT_PLANS[0];
    } catch {
      return INITIAL_RECENT_PLANS[0];
    }
  });

  // Cesta de Habilidades (Basket)
  const [basket, setBasket] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('eduplan_basket_v1') || '["EF07CI07", "EF07CI08"]');
    } catch {
      return ['EF07CI07', 'EF07CI08'];
    }
  });

  // Estado do Formulario Novo Plano
  const [novoPlanoForm, setNovoPlanoForm] = useState({
    class_id: '',
    class_name: '',
    serie: '9º Ano - Ensino Fundamental',
    disciplina: '',
    disciplinaTouched: false,
    tema: '',
    duracao: '100',
    recursos: '',
    metodologia: 'investigativa',
    bloom_level: 'compreender',
    dua_ativo: false
  });

  // Quem pré-preenche o plano (grafo/caderno) marca preservação: o reset ao
  // entrar em 'novo_plano' não pode apagar turma/tema/descrição recém-postos.
  // Tema de atualidades escolhido (boletim aprovado): contexto
  // com fonte citada para a geração existente — sem chamada
  // extra de IA, quota intacta. Limpar aqui tira do gerador.
  const [temaAtualidadeContexto, setTemaAtualidadeContexto] = useState(null);
  const preserveNovoPlanoRef = React.useRef(false);
  const preserveNovoPlanoForm = React.useCallback(() => {
    preserveNovoPlanoRef.current = true;
  }, []);

  // "Usar no plano de aula" (Temas de atualidades): habilidade
  // ligada entra na cesta existente (união, sem apagar o que já
  // estava), tema/componente/ano pré-preenchem o gerador e o
  // contexto com fonte citada acompanha a geração.
  const usarTemaAtualidade = (tema, boletim) => {
    if (!tema || !window.TemasAtualidades) return;
    const lig = tema.ligacao_curricular || {};
    const codigos = Array.isArray(lig.habilidades) ? lig.habilidades : [];
    // Ligada primeiro: o componente deriva da 1ª habilidade da
    // cesta, então o gerador abre no componente do tema sem
    // aviso de divergência; o resto da cesta é preservado.
    setBasket(prev => Array.from(new Set([...codigos, ...(prev || [])])));
    setTemaAtualidadeContexto(window.TemasAtualidades.contextoParaPlano(tema, boletim));
    const ano = (lig.anos || [])[0];
    // Disciplina e turma do card já selecionadas (Danilo,
    // 2027-01-02): turma cadastrada do mesmo ano + disciplina
    // entra vinculada; sem correspondência exata, a turma
    // anterior é limpa (ficaria inconsistente com o card) e
    // disciplina + ano/série do card ficam selecionados.
    const turma = window.TemasAtualidades.selecionarTurma(classesList, lig, novoPlanoForm.class_id);
    setNovoPlanoForm(prev => ({
      ...prev,
      tema: tema.titulo || prev.tema,
      disciplina: lig.componente || prev.disciplina,
      disciplinaTouched: !!lig.componente,
      serie: ano ? `${ano}º Ano - Ensino Fundamental` : prev.serie,
      class_id: turma ? turma.id : '',
      class_name: turma ? turma.name || '' : ''
    }));
    setTurmaDescricao(turma ? `Turma: ${turma.name} (${turma.students_count || 25} alunos, turno ${turma.shift || 'Matutino'}). Requisitos DUA: ${turma.aee_notes || ''} | Estilo Didático: ${turma.pedagogical_style || ''}` : '');
    preserveNovoPlanoForm();
    setCurrentView('novo_plano');
    showNotification(turma ? `Tema no gerador: ${lig.componente} · ${ano}º ano, turma "${turma.name}" selecionada, ${codigos.join(', ')} na cesta.` : `Tema no gerador: ${lig.componente || ''} · ${ano ? ano + 'º ano' : ''} selecionados, ${codigos.join(', ')} na cesta. Nenhuma turma cadastrada desse ano e disciplina — plano geral.`);
  };
  const [isDurationDropdownOpen, setIsDurationDropdownOpen] = useState(false);
  const [isMethodologyDropdownOpen, setIsMethodologyDropdownOpen] = useState(false);
  const [isBloomDropdownOpen, setIsBloomDropdownOpen] = useState(false);

  // Novos Estados: Fluxo em 2 Etapas (Objetivos de Aprendizagem + Turma)
  const [sugestedObjectives, setSugestedObjectives] = useState('');
  const [isGeneratingObjectives, setIsGeneratingObjectives] = useState(false);
  const [objectivesApproved, setObjectivesApproved] = useState(false);
  const [turmaDescricao, setTurmaDescricao] = useState('');
  const [objectivesFeedback, setObjectivesFeedback] = useState(null);

  // ESTADOS DO SEGUNDO CEREBRO & MEMORIA DE TURMAS
  const [classesList, setClassesList] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_classes_v1');
      return stored ? JSON.parse(stored) : INITIAL_CLASSES;
    } catch {
      return INITIAL_CLASSES;
    }
  });
  const [journalEntries, setJournalEntries] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_journal_entries');
      return stored ? JSON.parse(stored) : INITIAL_JOURNAL_ENTRIES;
    } catch {
      return INITIAL_JOURNAL_ENTRIES;
    }
  });

  // === Banco Sheets (Fase 2): sincronização isolada por professor ===
  // Logado: planos/turmas/diário vêm da ponte e toda mudança grava
  // nela (fila offline se cair). Visitante: tudo local, como antes.
  const [syncEstado, setSyncEstado] = useState({
    fase: 'visitante',
    pendentes: 0,
    mensagem: ''
  });
  const motorSyncRef = useRef(null);
  if (!motorSyncRef.current && window.DocenteBanco) {
    motorSyncRef.current = window.DocenteBanco.criarMotor({
      aoMudarEstado: setSyncEstado,
      filaStore: window.DocenteArmazenamento ? window.DocenteArmazenamento.padrao() : null
    });
  }
  // Cache local no IndexedDB (Dexie), chaveado pelo dono. Até a
  // migração/leitura inicial terminar, a persistência segue no
  // localStorage como antes — nada é sobrescrito às cegas.
  const cacheLocalRef = useRef({
    pronto: false,
    idb: false
  });
  // Dono do cache que a tela está mostrando agora. Persistir usa
  // este dono — nunca o da sessão recém-trocada com dados antigos.
  const donoCacheRef = useRef(null);
  const CHAVES_CACHE_LOCAL = {
    planos: 'eduplan_saved_plans_v2',
    turmas: 'eduplan_classes_v1',
    diario: 'eduplan_journal_entries'
  };
  const persistirCacheLocal = (entidade, itens) => {
    const estadoCache = cacheLocalRef.current;
    if (estadoCache.pronto && estadoCache.idb && window.DocenteArmazenamento && window.DocenteBanco) {
      window.DocenteArmazenamento.padrao().salvarCache(donoCacheRef.current || window.DocenteBanco.donoLocal(), entidade, itens);
    } else {
      try {
        localStorage.setItem(CHAVES_CACHE_LOCAL[entidade], JSON.stringify(itens));
      } catch (e) {}
    }
  };
  const syncAtivoRef = useRef(''); // usuario_id com sync ligado
  const authUsuarioRef = useRef(null);
  authUsuarioRef.current = authUsuario;
  const syncBaselineRef = useRef(null); // foto sincronizada p/ diff
  const dadosAtuaisRef = useRef({});
  dadosAtuaisRef.current = {
    planos: savedPlans,
    turmas: classesList,
    diario: journalEntries
  };

  // Item de exemplo (seed) inalterado não é importado para a conta.
  const semSeedInalterado = (itens, seeds) => {
    const porId = {};
    (seeds || []).forEach(s => {
      porId[s.id] = s;
    });
    const canon = o => {
      const c = Object.assign({}, o);
      delete c.data;
      delete c.date;
      return JSON.stringify(c);
    };
    return (itens || []).filter(item => {
      if (!item || !item.id || isDeleted(item.id)) return false;
      const seed = porId[item.id];
      return !seed || canon(seed) !== canon(item);
    });
  };
  const iniciarSync = usuario => {
    const motor = motorSyncRef.current;
    if (!motor || !usuario || !usuario.id) return;
    syncAtivoRef.current = String(usuario.id);
    syncBaselineRef.current = null;
    // Só importa o local se ele for do visitante ou do próprio
    // professor — nunca o de outro professor neste aparelho.
    const dono = window.DocenteBanco.donoLocal();
    const podeImportar = dono === 'visitante' || dono === String(usuario.id);
    const atuais = dadosAtuaisRef.current;
    const locais = podeImportar ? {
      planos: semSeedInalterado(atuais.planos, INITIAL_RECENT_PLANS),
      turmas: semSeedInalterado(atuais.turmas, INITIAL_CLASSES),
      diario: semSeedInalterado(atuais.diario, INITIAL_JOURNAL_ENTRIES)
    } : {
      planos: [],
      turmas: [],
      diario: []
    };
    motor.iniciar(usuario, locais).then(resultado => {
      if (syncAtivoRef.current !== String(usuario.id)) return;
      syncBaselineRef.current = resultado;
      window.DocenteBanco.marcarDonoLocal(String(usuario.id));
      donoCacheRef.current = String(usuario.id);
      setSavedPlans(resultado.planos);
      setClassesList(resultado.turmas);
      setJournalEntries(resultado.diario);
      setActivePlanView(atual => atual && resultado.planos.some(p => p.id === atual.id) ? atual : resultado.planos[0] || null);
    }).catch(() => {
      // Ponte fora do ar (offline na abertura): a tela vem do cache
      // local deste professor no IndexedDB, nunca do anterior.
      if (!window.DocenteArmazenamento || syncBaselineRef.current) return;
      const loja = window.DocenteArmazenamento.padrao();
      Promise.all([loja.lerCache(String(usuario.id), 'planos'), loja.lerCache(String(usuario.id), 'turmas'), loja.lerCache(String(usuario.id), 'diario')]).then(([planos, turmas, diario]) => {
        if (syncAtivoRef.current !== String(usuario.id) || syncBaselineRef.current) return;
        donoCacheRef.current = String(usuario.id);
        if (Array.isArray(planos)) setSavedPlans(planos.filter(pl => !isDeleted(pl.id)));
        if (Array.isArray(turmas)) setClassesList(turmas);
        if (Array.isArray(diario)) setJournalEntries(diario);
      }).catch(() => {});
    });
  };
  useEffect(() => {
    if (authUsuario && authUsuario.id && syncAtivoRef.current !== String(authUsuario.id)) {
      iniciarSync(authUsuario);
    }
  }, [authUsuario]);

  // Toda mudança logado vira operação na fila (debounce no motor).
  useEffect(() => {
    const motor = motorSyncRef.current;
    const base = syncBaselineRef.current;
    if (!motor || !syncAtivoRef.current || !base) return;
    motor.registrar('planos', base.planos, savedPlans);
    motor.registrar('turmas', base.turmas, classesList);
    motor.registrar('diario', base.diario, journalEntries);
    syncBaselineRef.current = {
      planos: savedPlans,
      turmas: classesList,
      diario: journalEntries
    };
  }, [savedPlans, classesList, journalEntries]);
  const tentarSyncNovamente = () => {
    if (!authUsuario) return;
    if (!syncBaselineRef.current) iniciarSync(authUsuario);else if (motorSyncRef.current) motorSyncRef.current.tentarNovamente();
  };
  const [secondBrainTab, setSecondBrainTab] = useState('turmas');
  const [isNewClassModalOpen, setIsNewClassModalOpen] = useState(false);
  const [isNewJournalModalOpen, setIsNewJournalModalOpen] = useState(false);
  const [selectedGraphClass, setSelectedGraphClass] = useState(null);
  const [activeGraphNode, setActiveGraphNode] = useState(null);
  const [graphFilterType, setGraphFilterType] = useState('all');
  const [graphZoom, setGraphZoom] = useState(1.0);
  const [graphNodePositions, setGraphNodePositions] = useState({});
  const [graphDraggingNodeId, setGraphDraggingNodeId] = useState(null);
  const [graphPanOffset, setGraphPanOffset] = useState({
    x: 0,
    y: 0
  });
  const [isPanningGraph, setIsPanningGraph] = useState(false);
  const [panStartCoords, setPanStartCoords] = useState({
    x: 0,
    y: 0
  });
  const [graphMouseParallax, setGraphMouseParallax] = useState({
    x: 0,
    y: 0
  });
  const [selectedClassForJournal, setSelectedClassForJournal] = useState(null);

  // Notas e Subnotas Personalizadas no Grafo da Turma
  const [customGraphNotes, setCustomGraphNotes] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_graph_notes_v2');
      return stored ? JSON.parse(stored) : [{
        id: 'note-sample-1',
        classId: 'turma-7c',
        type: 'note',
        parentId: 'bncc-EF07CI08',
        titleLines: ['Excelente assimilacao', 'com maquetes'],
        title: 'Excelente assimilacao com maquetes',
        subtitle: 'Nota de Campo',
        desc: 'Os alunos criaram esquemas ilustrativos sobre impactos ambientais com facilidade e engajamento acima da media.',
        x: 100,
        y: 160,
        radius: 26,
        color: '#f8fafc',
        icon: 'sticky_note_2',
        badge: 'Nota de Campo'
      }, {
        id: 'note-sample-2',
        classId: 'turma-7c',
        type: 'subnote',
        parentId: 'mth-maker',
        titleLines: ['Insight IA', 'Potencial Maker'],
        title: 'Insight IA: Potencial Maker',
        subtitle: 'Subnota / Insight IA',
        desc: 'Turma responde 40% melhor quando as aulas teoricas de ciencias sao combinadas com prototipagem rapida e tarefas manuais.',
        x: 770,
        y: 130,
        radius: 26,
        color: '#f472b6',
        icon: 'psychology',
        badge: 'Subnota / Insight IA'
      }];
    } catch {
      return [];
    }
  });
  const [isAddNoteModalOpen, setIsAddNoteModalOpen] = useState(false);
  const [newNoteForm, setNewNoteForm] = useState({
    type: 'note',
    title: '',
    desc: '',
    parentId: 'root'
  });
  const [newClassForm, setNewClassForm] = useState({
    name: '',
    subject: 'Geografia',
    grade: '8 Ano - Ensino Fundamental',
    shift: 'Matutino',
    students_count: 30,
    aee_notes: '',
    pedagogical_style: ''
  });
  const [newJournalForm, setNewJournalForm] = useState({
    class_id: '',
    theme: '',
    what_worked: '',
    what_to_improve: '',
    rating: 5,
    bncc_codes: ''
  });

  // Upload RAG Context State
  const [ragDocId, setRagDocId] = useState(null);
  const [ragDocName, setRagDocName] = useState('');
  const [ragDocText, setRagDocText] = useState(null);
  const [ragDocPages, setRagDocPages] = useState(null);
  const [ragDocTables, setRagDocTables] = useState(0);
  const [isUploadingRag, setIsUploadingRag] = useState(false);
  const [isRagPreviewOpen, setIsRagPreviewOpen] = useState(false);
  // Upload assíncrono (Fase 2): progresso do polling do job
  const [ragUploadProgress, setRagUploadProgress] = useState(null);
  const [ragCurrentJobId, setRagCurrentJobId] = useState(null);

  // Geracao com IA
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingStep, setGeneratingStep] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  // Estados do Motor de IA Multi-Provedor Universal
  const [isTestingAi, setIsTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState(null);
  const [aiActiveEngineName, setAiActiveEngineName] = useState('Gemini 3.5 & Groq Llama');
  const [chromeAiStatus, setChromeAiStatus] = useState({
    available: 'checking',
    status: 'checking',
    supported: false,
    message: 'Detectando Gemini Nano no Chrome...'
  });

  // Explorador Curricular State
  const [skills, setSkills] = useState([]);
  const [loadingSkills, setLoadingSkills] = useState(false);
  const [totalSkills, setTotalSkills] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(167);
  const [statsData, setStatsData] = useState(null);
  const [filterOptions, setFilterOptions] = useState({
    etapas: [],
    componentes: [],
    anos_grupos: []
  });
  const [semanticLatencyMs, setSemanticLatencyMs] = useState(null);
  const [activeQuickChip, setActiveQuickChip] = useState('');
  const [isSemanticActive, setIsSemanticActive] = useState(true);
  const [filters, setFilters] = useState({
    q: '',
    etapa: '',
    componente: '',
    ano: '',
    apenas_bncc: false,
    apenas_computacao: false,
    apenas_rn_comp: false,
    // Fase 3 MEC: filtro da matriz EDM (só recorta as 109).
    apenas_matriz: false,
    matriz_etapa: '',
    matriz_objeto: '',
    matriz_eixo_cognitivo: ''
  });
  const [activeSkillModal, setActiveSkillModal] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [allLocalSkills, setAllLocalSkills] = useState([]);

  // ============================================================
  // EFFECTS
  // ============================================================

  // PWA Online/Offline listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showNotification('Conexao restabelecida! Voce esta online.');
      // Fila offline drena ao reconectar; sem foto sincronizada,
      // tenta carregar da ponte de novo.
      if (syncAtivoRef.current && !syncBaselineRef.current && authUsuarioRef.current) {
        iniciarSync(authUsuarioRef.current);
      } else if (motorSyncRef.current) {
        motorSyncRef.current.tentarNovamente();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      showNotification('Voce esta offline. Modo PWA ativo com banco local BNCC!');
    };
    const handlePwaInstallable = () => {
      setCanInstallPWA(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('pwa-installable', handlePwaInstallable);
    if (window.deferredPWAInstallPrompt) {
      setCanInstallPWA(true);
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pwa-installable', handlePwaInstallable);
    };
  }, []);

  // Theme persistence
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('eduplan_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('eduplan_theme', 'light');
    }
  }, [isDarkMode]);

  // Migração localStorage -> IndexedDB (Dexie) + leitura do cache
  // do dono atual. Logado, a ponte manda quando responde; o cache
  // só entra se a sincronização ainda não trouxe a foto (offline).
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        if (!window.DocenteArmazenamento || !window.DocenteBanco) {
          cacheLocalRef.current = {
            pronto: true,
            idb: false
          };
          return;
        }
        const loja = window.DocenteArmazenamento.padrao();
        const dono = window.DocenteBanco.donoLocal();
        donoCacheRef.current = dono;
        const migracao = await loja.migrar(dono, CHAVES_CACHE_LOCAL);
        if (!isMounted) return;
        if (!migracao.disponivel) {
          cacheLocalRef.current = {
            pronto: true,
            idb: false
          };
          return;
        }
        const [planos, turmas, diario] = await Promise.all([loja.lerCache(dono, 'planos'), loja.lerCache(dono, 'turmas'), loja.lerCache(dono, 'diario')]);
        if (!isMounted) return;
        cacheLocalRef.current = {
          pronto: true,
          idb: true
        };
        if (syncBaselineRef.current) return; // ponte já respondeu
        if (Array.isArray(planos) && planos.length > 0) {
          const validos = planos.filter(pl => !isDeleted(pl.id));
          if (dono === 'visitante') {
            const ids = new Set(validos.map(pl => pl.id));
            const faltantes = INITIAL_RECENT_PLANS.filter(pl => !ids.has(pl.id) && !isDeleted(pl.id));
            setSavedPlans([...faltantes, ...validos]);
          } else {
            setSavedPlans(validos);
          }
        }
        if (Array.isArray(turmas) && turmas.length > 0) setClassesList(turmas);
        if (Array.isArray(diario) && diario.length > 0) setJournalEntries(diario);
      } catch (err) {
        cacheLocalRef.current = {
          pronto: true,
          idb: false
        };
        console.warn('[DocenteArmazenamento] Cache local indisponível, seguindo no localStorage:', err);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  // Persistencia continua do cache local (IndexedDB por dono,
  // localStorage só como reserva sem IndexedDB)
  useEffect(() => {
    persistirCacheLocal('planos', savedPlans);
  }, [savedPlans]);

  // Sincroniza activePlanView com a lista salva — se o plano ativo foi excluído,
  // limpa-o para evitar que o viewer tente renderizar um plano inexistente.
  useEffect(() => {
    if (activePlanView && !savedPlans.some(p => p.id === activePlanView.id)) {
      setActivePlanView(null);
    }
  }, [activePlanView, savedPlans]);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleGlobalClick = () => setActiveDropdownPlanId(null);
    if (activeDropdownPlanId) {
      window.addEventListener('click', handleGlobalClick);
      return () => window.removeEventListener('click', handleGlobalClick);
    }
  }, [activeDropdownPlanId]);
  useEffect(() => {
    localStorage.setItem('eduplan_basket_v1', JSON.stringify(basket));
  }, [basket]);

  // Click outside + Escape dos dropdowns: tratados pelo componente Dropdown (FASE 3)

  // Persistencia continua Segundo Cerebro
  useEffect(() => {
    persistirCacheLocal('turmas', classesList);
  }, [classesList]);
  useEffect(() => {
    persistirCacheLocal('diario', journalEntries);
  }, [journalEntries]);

  // Persistencia de Notas do Grafo
  useEffect(() => {
    try {
      localStorage.setItem('eduplan_graph_notes_v2', JSON.stringify(customGraphNotes));
    } catch (e) {
      console.warn('Erro ao salvar notas do grafo:', e);
    }
  }, [customGraphNotes]);

  // Executa verificacao inicial do Chrome AI na inicializacao
  useEffect(() => {
    refreshChromeAiStatus();
  }, []);

  // Resetar formulário de novo plano ao navegar para a view 'novo_plano'
  useEffect(() => {
    if (currentView === 'novo_plano') {
      if (preserveNovoPlanoRef.current) {
        preserveNovoPlanoRef.current = false;
        return;
      }
      setNovoPlanoForm({
        class_id: '',
        class_name: '',
        serie: '9º Ano - Ensino Fundamental',
        disciplina: '',
        disciplinaTouched: false,
        tema: '',
        duracao: '100',
        recursos: '',
        metodologia: 'investigativa',
        bloom_level: 'compreender',
        dua_ativo: false
      });
      setSugestedObjectives('');
      setObjectivesApproved(false);
      setObjectivesFeedback(null);
      setTurmaDescricao('');
      setRagDocName('');
      setRagDocText(null);
      setRagDocPages(null);
      setRagDocTables(0);
      setRagDocId(null);
      setIsRagPreviewOpen(false);
      setTemaAtualidadeContexto(null);
    }
  }, [currentView]);

  // Carregar Catalogo Completo de Habilidades (BNCC + Computacao + Diretrizes RN)
  useEffect(() => {
    fetch('./static/bncc_all_skills.json?v=3.36').then(res => {
      if (!res.ok) throw new Error('Not static');
      return res.json();
    }).then(data => {
      if (Array.isArray(data) && data.length > 0) {
        window._bncc_skills_cache = data;
        setAllLocalSkills(data);
        const etapasSet = new Set();
        const compSet = new Set();
        const anosSet = new Set();
        let compCount = 0;
        let rnCount = 0;
        data.forEach(item => {
          if (item.etapa) etapasSet.add(item.etapa);
          if (item.componente) compSet.add(item.componente);
          if (item.ano_faixa) anosSet.add(item.ano_faixa);
          if (Array.isArray(item.anos)) item.anos.forEach(a => anosSet.add(a));
          if (norm(item.componente) === 'computacao' || item.codigo && item.codigo.includes('CO') || item.codigo && item.codigo.startsWith('RN-COMP')) compCount++;
          if (item.tag === 'Diretrizes do RN' || item.codigo && item.codigo.startsWith('RN-COMP') || item.codigo && item.codigo.startsWith('RNLG')) rnCount++;
        });
        const extraHighSchool = ["Física", "Química", "Biologia", "Sociologia", "Filosofia", "Língua Espanhola"];
        extraHighSchool.forEach(c => compSet.add(c));
        setFilterOptions({
          etapas: Array.from(etapasSet),
          componentes: Array.from(compSet).sort((a, b) => a.localeCompare(b, 'pt-BR')),
          anos_grupos: [{
            grupo: "Educação Infantil",
            opcoes: [{
              valor: "Bebes (0 a 1a6m)",
              label: "Bebês (0 a 1 ano e 6 meses)"
            }, {
              valor: "Criancas bem pequenas",
              label: "Crianças bem pequenas (1a7m a 3a11m)"
            }, {
              valor: "Criancas pequenas",
              label: "Crianças pequenas (4a a 5a11m)"
            }]
          }, {
            grupo: "Ensino Fundamental - Anos Iniciais",
            opcoes: [{
              valor: "1 Ano",
              label: "1º Ano"
            }, {
              valor: "2 Ano",
              label: "2º Ano"
            }, {
              valor: "3 Ano",
              label: "3º Ano"
            }, {
              valor: "4 Ano",
              label: "4º Ano"
            }, {
              valor: "5 Ano",
              label: "5º Ano"
            }]
          }, {
            grupo: "Ensino Fundamental - Anos Finais",
            opcoes: [{
              valor: "6 Ano",
              label: "6º Ano"
            }, {
              valor: "7 Ano",
              label: "7º Ano"
            }, {
              valor: "8 Ano",
              label: "8º Ano"
            }, {
              valor: "9 Ano",
              label: "9º Ano"
            }]
          }, {
            grupo: "Ensino Médio",
            opcoes: [{
              valor: "1 Serie - Ensino Medio",
              label: "1ª Série"
            }, {
              valor: "2 Serie - Ensino Medio",
              label: "2ª Série"
            }, {
              valor: "3 Serie - Ensino Medio",
              label: "3ª Série"
            }]
          }]
        });
        setStatsData({
          total_habilidades: data.length,
          por_etapa: {
            'Ensino Fundamental': data.filter(s => s.etapa === 'Ensino Fundamental').length,
            'Ensino Médio': data.filter(s => norm(s.etapa) === 'ensino medio').length,
            'Educação Infantil': data.filter(s => norm(s.etapa) === 'educacao infantil').length
          },
          computacao: compCount,
          diretrizes_rn: rnCount,
          fontes: {
            bncc: data.filter(s => s.tag === 'BNCC').length,
            bncc_computacao: data.filter(s => s.tag === 'BNCC Computação').length,
            rn: data.filter(s => String(s.tag || '').startsWith('RN') || s.tag === 'Diretrizes do RN').length
          }
        });
        // Fonte única dos KPIs: API quando no ar;
        // catálogo local é só fallback offline.
        fetch('/api/stats').then(r => {
          if (!r.ok) throw new Error('stats');
          return r.json();
        }).then(d => {
          if (d && d.total_habilidades) setStatsData(d);
        }).catch(() => {});
      }
    }).catch(() => {
      fetch('/api/stats').then(r => r.json()).then(d => setStatsData(d)).catch(() => {});
      fetch('/api/filters').then(r => r.json()).then(d => setFilterOptions(d)).catch(() => {});
    });
  }, []);

  // Carregar Catálogo de Recursos Digitais (cache em window.__RECURSOS_CATALOG)
  useEffect(() => {
    if (window.RecursosSelector && typeof window.RecursosSelector.loadRecursosCatalog === 'function') {
      window.RecursosSelector.loadRecursosCatalog();
    }
  }, []);

  // Carregar e Filtrar Habilidades no Explorer
  const fetchSkills = useCallback(async () => {
    setLoadingSkills(true);
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (allLocalSkills && allLocalSkills.length > 0) {
      let res = allLocalSkills;
      if (filters.etapa) {
        res = res.filter(item => item.etapa === filters.etapa);
      }
      if (filters.componente) {
        res = res.filter(item => {
          const c = norm(filters.componente);
          const compMatch = norm(item.componente) === c;
          const targetArea = AREA_CROSS_MAP[c];
          if (compMatch) return true;
          if (targetArea && norm(item.area) === targetArea) return true;
          return false;
        });
      }
      if (filters.ano) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isComputacao = cod.includes('CO') || norm(item.componente) === 'computacao' || norm(item.tag) === 'bncc computacao';
          if (isComputacao && filters.apenas_computacao) return true;
          const sel = String(filters.ano || '');
          const selKey = window.normKey(sel);
          if (!selKey) return false;
          if (selKey.indexOf('ensino medio') !== -1) return norm(item.etapa) === 'ensino medio';
          if (selKey.indexOf('bebes') !== -1 || selKey.indexOf('criancas') !== -1) {
            const esperado = window.normKey(sel.split('(')[0]);
            const atual = window.normKey(String(item.ano_ou_faixa || '').split('(')[0]);
            return !!esperado && esperado === atual;
          }
          const anoSel = sel.match(/(\d)/);
          if (!anoSel) return false;
          if (norm(item.etapa) !== 'ensino fundamental') return false;
          const anos = window.skillSelection && window.skillSelection.anosDeSkill ? window.skillSelection.anosDeSkill(item) : [];
          return anos.indexOf(Number(anoSel[1])) !== -1;
        });
      }
      if (filters.apenas_bncc) {
        // Origem pela tag explícita: BNCC geral (1.580 oficiais), sem vazar RN/Computação.
        res = res.filter(item => window.SkillOrigin.isBncc(item));
      }
      if (filters.apenas_computacao) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isRNExclusivo = cod.endsWith('RN') || cod.startsWith('RN-');
          return !isRNExclusivo && (cod.includes('CO') || norm(item.componente) === 'computacao' || norm(item.tag) === 'bncc computacao');
        });
      }
      if (filters.apenas_rn_comp) {
        // Diretrizes RN = habilidades próprias do RN (tag RN*, 609).
        // diretriz_rn é a camada sobreposta (640) e não entra aqui.
        res = res.filter(item => window.SkillOrigin.isRn(item));
      }
      if (filters.apenas_matriz || filters.matriz_etapa || filters.matriz_objeto || filters.matriz_eixo_cognitivo) {
        // Matriz EDM (MEC/SEB dez/2026): interseção honesta com os
        // demais filtros, só sobre as 109. Sem o dado carregado,
        // resultado vazio em vez de fingir que filtrou.
        const dadosMatriz = window.loadMatrizEdm ? await window.loadMatrizEdm() : null;
        const codigosMatriz = dadosMatriz && window.codigosFiltroMatrizEdm ? new Set(window.codigosFiltroMatrizEdm({
          etapa: filters.matriz_etapa || '',
          objeto: filters.matriz_objeto || '',
          eixo_cognitivo: filters.matriz_eixo_cognitivo || ''
        }, dadosMatriz)) : new Set();
        res = res.filter(item => codigosMatriz.has(item.codigo));
      }
      const queryTrim = (filters.q || '').trim();
      if (queryTrim) {
        // Busca híbrida Orama (BM25 + stemming PT + grafo de conceitos),
        // com os filtros já aplicados como conjunto permitido. Sem
        // fallback por substring: termo fora do domínio retorna zero e
        // a UI mostra o estado vazio. Se o Orama não carregar, o motor
        // anterior assume (ver utils/orama-search.js).
        const hybrid = await window.searchSkillsHybrid(queryTrim, allLocalSkills, res);
        res = hybrid.map(r => ({
          ...r.item,
          semantic_score: r.score,
          semanticMatch: r.percent
        }));
        const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        setSemanticLatencyMs(Math.max(1, Math.round(endTime - startTime)));
      } else {
        setSemanticLatencyMs(null);
        res = res.map(item => ({
          ...item,
          semanticMatch: 0,
          semantic_score: 0
        }));
      }
      const total = res.length;
      const pageSize = 12;
      const totalP = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(Math.max(1, currentPage), totalP);
      const start = (page - 1) * pageSize;
      const pagedItems = res.slice(start, start + pageSize);
      setSkills(pagedItems);
      setTotalSkills(total);
      setTotalPages(totalP);
      setLoadingSkills(false);
      return;
    }
    try {
      const params = new URLSearchParams({
        q: filters.q,
        etapa: filters.etapa,
        componente: filters.componente,
        ano: filters.ano,
        apenas_computacao: filters.apenas_computacao,
        apenas_rn_comp: filters.apenas_rn_comp,
        page: currentPage,
        page_size: 12
      });
      const endpoint = filters.q ? `/api/semantic-search?${params.toString()}` : `/api/skills?${params.toString()}`;
      let res = await fetch(endpoint);
      if (!res.ok && filters.q) {
        res = await fetch(`/api/skills?${params.toString()}`);
      }
      if (res.ok) {
        const data = await res.json();
        const rawItems = data.items || data.results || null;
        if (rawItems) {
          const normalized = rawItems.map(item => ({
            ...item,
            semanticMatch: typeof item.semanticMatch === 'number' ? item.semanticMatch : Math.round((typeof item.semantic_score === 'number' ? item.semantic_score : 0) * 100)
          }));
          setSkills(normalized);
          setTotalSkills(data.total ?? data.total_results ?? normalized.length);
          setTotalPages(data.total_pages ?? 1);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (filters.q) {
        setSemanticLatencyMs(Math.max(1, Math.round(endTime - startTime)));
      }
      setLoadingSkills(false);
    }
  }, [filters, currentPage, allLocalSkills]);
  useEffect(() => {
    fetchSkills();
  }, [fetchSkills]);

  // ============================================================
  // HANDLER FUNCTIONS
  // ============================================================

  const handleTriggerPWAInstall = async () => {
    if (window.deferredPWAInstallPrompt) {
      window.deferredPWAInstallPrompt.prompt();
      const choice = await window.deferredPWAInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        showNotification('Obrigado por instalar o DocenteIA!');
        setCanInstallPWA(false);
      }
      window.deferredPWAInstallPrompt = null;
    } else {
      showNotification('Para instalar no iOS/Safari: toque em Compartilhar e selecione "Adicionar a Tela de Inicio"');
    }
  };
  const showNotification = msg => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  // Fetch autenticado: injeta Bearer JWT e abre o login em 401
  const checkedFetch = async (url, options) => {
    const opts = Object.assign({}, options);
    opts.headers = window.EduAuth ? window.EduAuth.headers(opts.headers) : opts.headers;
    const res = await fetch(url, opts);
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('eduplan:unauthorized'));
    }
    return res;
  };
  const handleLogout = () => {
    if (window.DocenteConta) window.DocenteConta.sair();
    if (window.EduAuth) window.EduAuth.logout();
    syncAtivoRef.current = '';
    syncBaselineRef.current = null;
    if (motorSyncRef.current) motorSyncRef.current.parar();
    // Aparelho compartilhado: cache do professor que saiu não fica
    // para o próximo. A fila pendente dele fica guardada sob o
    // usuario_id (outbox), invisível e drenável no próximo login.
    if (window.DocenteArmazenamento && window.DocenteBanco) {
      window.DocenteArmazenamento.padrao().limparCacheDono(window.DocenteBanco.donoLocal());
    }
    if (window.DocenteBanco) window.DocenteBanco.marcarDonoLocal('visitante');
    donoCacheRef.current = 'visitante';
    setAuthUsuario(null);
    setAuthUser('');
    setSavedPlans(INITIAL_RECENT_PLANS);
    setClassesList(INITIAL_CLASSES);
    setJournalEntries(INITIAL_JOURNAL_ENTRIES);
    setActivePlanView(INITIAL_RECENT_PLANS[0] || null);
    showNotification('Sessão encerrada. Seus dados ficam salvos na sua conta.');
  };
  useEffect(() => {
    let cancelled = false;
    if (window.DocenteConta) {
      window.DocenteConta.restaurarSessao().then(u => {
        if (cancelled) return;
        setAuthUser(u ? u.nome || u.email : '');
        setAuthUsuario(u || null);
        setRestaurandoSessao(false);
      });
    }
    const onUnauthorized = () => {
      abrirConta('entrar');
      showNotification('Entre com sua conta DocenteIA para continuar.');
    };
    window.addEventListener('eduplan:unauthorized', onUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener('eduplan:unauthorized', onUnauthorized);
    };
  }, []);

  // F4 — gate de disponibilidade TOLERANTE. `'readily'` é o valor do API
  // antigo do Chrome e `'available'` do novo: os dois significam "pronto".
  // Quando o modelo está baixando não bloqueamos em silêncio: devolvemos null,
  // registramos o motivo em `nanoAvailabilityRef` e o chamador cai no fallback
  // da nuvem avisando o professor.
  const nanoAvailabilityRef = useRef(null);
  const getEduPlanFactory = async () => {
    try {
      const chrome = window.ChromeAI;
      nanoAvailabilityRef.current = null;
      // 1) Só devolve factory se o Gemini Nano estiver realmente disponível.
      if (chrome && typeof chrome.detectCapabilities === 'function') {
        const caps = await chrome.detectCapabilities();
        const disponibilidade = caps && caps.prompt && caps.prompt.availability || (caps && caps.supported ? 'readily' : null);
        nanoAvailabilityRef.current = disponibilidade;
        const pronto = disponibilidade === 'available' || disponibilidade === 'readily';
        if (!pronto) {
          console.info('[support-material] Gemini Nano não está pronto (disponibilidade:', disponibilidade, ') — seguindo para o fallback.');
          return null;
        }
      } else if (typeof window.checkChromeAICapabilities === 'function') {
        const legado = await window.checkChromeAICapabilities();
        const disponibilidade = legado && (legado.available || legado.status) || null;
        nanoAvailabilityRef.current = disponibilidade === 'available' ? 'readily' : disponibilidade;
        if (disponibilidade !== 'available' && disponibilidade !== 'readily') {
          console.info('[support-material] Gemini Nano não está pronto (disponibilidade:', disponibilidade, ') — seguindo para o fallback.');
          return null;
        }
      } else {
        return null;
      }
      // 2) Devolve a factory real (AIFactory com generateSupportMaterial) via ponte.
      if (typeof chrome.getEduPlanAI === 'function') {
        const factory = await chrome.getEduPlanAI();
        if (factory && (typeof factory.generateSupportMaterial === 'function' || typeof factory.generateMaterial === 'function')) {
          return factory;
        }
      }
      const bridge = window.__EduPlanAI__;
      const b = bridge && bridge.factory;
      if (b && (typeof b.generateSupportMaterial === 'function' || typeof b.generateMaterial === 'function')) {
        return b;
      }
      return null;
    } catch (err) {
      console.warn('[support-material] Erro ao obter factory Gemini Nano:', err);
      return null;
    }
  };
  const refreshChromeAiStatus = async () => {
    try {
      let caps = null;
      const chrome = window.ChromeAI;
      if (chrome && typeof chrome.detectCapabilities === 'function') {
        const detected = await chrome.detectCapabilities();
        caps = {
          available: detected && detected.prompt && detected.prompt.availability || (detected && detected.supported ? 'readily' : 'no'),
          status: detected && detected.prompt && detected.prompt.availability || (detected && detected.supported ? 'readily' : 'unavailable'),
          supported: !!(detected && detected.supported),
          message: detected && detected.message || 'Gemini Nano verificado no navegador.',
          hardware: detected && detected.hardware ? detected.hardware : null,
          prompt: detected && detected.prompt ? detected.prompt : null,
          summarizer: detected && detected.summarizer ? detected.summarizer : null,
          writer: detected && detected.writer ? detected.writer : null
        };
      } else if (typeof window.checkChromeAICapabilities === 'function') {
        const legacy = await window.checkChromeAICapabilities();
        caps = {
          available: legacy.available,
          status: legacy.status || legacy.available,
          supported: !!legacy.supported,
          message: legacy.message
        };
      } else {
        caps = {
          available: 'no',
          status: 'unavailable',
          supported: false,
          message: 'Gemini Nano indisponível: módulo ChromeAI não carregado.'
        };
      }
      setChromeAiStatus(caps);
      return caps;
    } catch (err) {
      const res = {
        available: 'no',
        status: 'error',
        supported: false,
        message: err && err.message ? err.message : 'Falha ao detectar Gemini Nano.'
      };
      setChromeAiStatus(res);
      return res;
    }
  };
  const runChromeAiTest = async () => {
    setIsTestingAi(true);
    setAiTestResult(null);
    const connector = window.ChromeAI && typeof window.ChromeAI.testChromeAIConnection === 'function' ? window.ChromeAI.testChromeAIConnection : typeof window.testChromeAIConnection === 'function' ? window.testChromeAIConnection : null;
    if (!connector) {
      const fail = {
        success: false,
        message: 'Gemini Nano indisponível: módulo ChromeAI não carregado.',
        latency_ms: 0
      };
      setAiTestResult(fail);
      setIsTestingAi(false);
      showNotification(fail.message);
      return fail;
    }
    try {
      const result = await connector.call(window.ChromeAI || window);
      setAiTestResult(result);
      if (result.success) {
        const detected = await refreshChromeAiStatus();
        const pending = detected && ['downloadable', 'downloading', 'after-download', 'download'].indexOf(detected.available) !== -1;
        if (pending) {
          setChromeAiStatus(prev => ({
            ...prev,
            available: 'readily',
            status: 'readily',
            supported: true,
            message: result.message
          }));
        } else {
          setChromeAiStatus(prev => ({
            ...prev,
            message: result.message
          }));
        }
        showNotification(`${result.message} (${result.latency_ms}ms)`);
      } else {
        showNotification(`${result.message}`);
      }
      return result;
    } catch (err) {
      const fail = {
        success: false,
        message: `Falha no teste: ${err.message}`,
        latency_ms: 0
      };
      setAiTestResult(fail);
      showNotification('Erro ao executar teste do Gemini Nano.');
      return fail;
    } finally {
      setIsTestingAi(false);
    }
  };
  const chromeAiPhase = deriveChromeAiPhase(chromeAiStatus);
  const factoryAvailable = !!(window.__EduPlanAI__ && window.__EduPlanAI__.factory);
  const aiEnginePhase = (() => {
    if (chromeAiPhase === 'checking') return 'checking';
    if (aiSettings.provider === 'chrome') return chromeAiPhase;
    return chromeAiPhase === 'ready' || factoryAvailable ? 'ready' : 'unavailable';
  })();
  const toggleBasket = codigo => {
    setBasket(prev => {
      const exists = prev.includes(codigo);
      const updated = exists ? prev.filter(c => c !== codigo) : [...prev, codigo];
      showNotification(exists ? `Habilidade ${codigo} removida do plano.` : `Habilidade ${codigo} adicionada ao plano!`);
      return updated;
    });
  };
  const handleFileUpload = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingRag(true);
    setRagUploadProgress({
      phase: 'enviando',
      pct: 0
    });
    showNotification(`Enviando ${file.name}...`);
    try {
      const token = window.DocenteConta && window.DocenteConta.tokenGuardado() || window.EduAuth?.getToken?.() || '';
      // 1) Upload multipart -> 202 queued com job_id
      const uploadResp = await window.UploadApi.upload(file, {
        token,
        nome: file.name,
        onProgress: p => {
          if (p && typeof p.pct === 'number') setRagUploadProgress({
            phase: 'enviando',
            pct: p.pct
          });
        }
      });
      if (!uploadResp.job_id) {
        // Resposta síncrona (dedup 200) - fallback para compatibilidade
        if (uploadResp.material_id) {
          await finalizarUploadComMaterial(uploadResp.material_id, token, file.name);
        } else {
          showNotification('Resposta inesperada do servidor.');
        }
        return;
      }
      // 2) Polling do job (1 s) até status final
      setRagCurrentJobId(uploadResp.job_id);
      const job = await window.UploadApi.poll(uploadResp.job_id, {
        token,
        onTick: j => {
          if (j.progress && j.status === 'processing') {
            setRagUploadProgress({
              phase: j.progress.phase || 'extraindo',
              pages_done: j.progress.pages_done,
              pages_total: j.progress.pages_total,
              pct: j.progress.pct
            });
          }
        },
        intervaloMs: 1000
      });
      if (job.status === 'done' && job.result?.material_id) {
        await finalizarUploadComMaterial(job.result.material_id, token, file.name);
      } else if (job.status === 'error') {
        const msg = job.error?.message || 'Erro ao processar o arquivo.';
        const code = job.error?.code;
        if (code === 'pdf_sem_texto') {
          showNotification(`PDF escaneado: ${msg}`);
        } else {
          showNotification(msg);
        }
      } else if (job.status === 'interrupted') {
        showNotification('A extração foi interrompida por um deploy; envie o arquivo de novo.');
      }
    } catch (err) {
      console.error(err);
      const msg = err?.message || 'Erro ao processar arquivo.';
      if (err?.code === 'pdf_sem_texto') showNotification(`PDF escaneado: ${msg}`);else showNotification(msg);
    } finally {
      setIsUploadingRag(false);
      setRagUploadProgress(null);
      setRagCurrentJobId(null);
      if (e.target) e.target.value = '';
    }
  };
  const finalizarUploadComMaterial = async (materialId, token, fileName) => {
    try {
      // Buscar o material para obter texto citado e metadados
      const materias = await window.UploadApi.searchMaterials(token, '', 1);
      const mat = materias.find(m => m.material_id === materialId) || materias[0];
      if (mat) {
        setRagDocId(mat.material_id);
        setRagDocName(mat.filename || fileName);
        setRagDocPages(mat.pages || 1);
        setRagDocTables(0); // chunks_count seria melhor; o índice não expõe tabelas hoje
        // Texto para o RAG: montar a partir dos chunks citados (searchMaterials não retorna chunks)
        // Por ora, usamos um placeholder; a integração real virá quando o material for consultado no RAG
        setRagDocText(`[Material RAG: ${mat.material_id} - ${mat.filename || 'documento'} - ${mat.pages || 1} páginas]`);
        showNotification(`${mat.filename || fileName} (${mat.pages || 1} pág${(mat.pages || 1) > 1 ? 'inas' : 'ina'}) pronto para uso no RAG!`);
      } else {
        setRagDocId(materialId);
        setRagDocName(fileName);
        setRagDocText(`[Material RAG: ${materialId}]`);
        showNotification(`${fileName} integrado ao RAG!`);
      }
    } catch (err) {
      console.error(err);
      setRagDocId(materialId);
      setRagDocName(fileName);
      setRagDocText(`[Material RAG: ${materialId}]`);
      showNotification(`${fileName} integrado (metadados parciais).`);
    }
  };
  const handleRemoveRagDoc = async () => {
    const token = window.DocenteConta && window.DocenteConta.tokenGuardado() || window.EduAuth?.getToken?.() || '';
    if (ragDocId && token) {
      try {
        await window.UploadApi.removeMaterial(token, ragDocId);
      } catch (err) {
        console.warn('Falha ao excluir material no servidor:', err);
      }
    }
    setRagDocId(null);
    setRagDocName('');
    setRagDocText(null);
    setRagDocPages(null);
    setRagDocTables(0);
    setIsRagPreviewOpen(false);
    showNotification('Documento complementar desanexado.');
  };
  const handleGenerateObjectives = async () => {
    if (basket.length === 0) {
      showNotification('Selecione ao menos uma habilidade da BNCC antes de gerar os objetivos!');
      return;
    }
    setIsGeneratingObjectives(true);
    try {
      const bloomLabel = (window.getBloomInfo ? window.getBloomInfo(novoPlanoForm.bloom_level) : null)?.nome || novoPlanoForm.bloom_level || 'Compreender (Entender)';
      const paramsLocais = {
        skill_codes: basket,
        theme: novoPlanoForm.tema,
        target_grade: novoPlanoForm.serie,
        subject: novoPlanoForm.disciplina || deriveComponente(basket, allLocalSkills && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || []),
        material_id: ragDocId || null,
        document_text: ragDocText || null,
        filename: ragDocName || null,
        provider: aiSettings.provider || 'auto',
        bloom_level: novoPlanoForm.bloom_level || 'compreender',
        bloom_label: bloomLabel,
        dua_ativo: !!novoPlanoForm.dua_ativo,
        custom_prompt: window.TemasAtualidades && temaAtualidadeContexto ? window.TemasAtualidades.instrucaoContexto(temaAtualidadeContexto) : ''
      };
      const factory = await getEduPlanFactory();
      if (factory && typeof factory.generateObjectives === 'function') {
        try {
          const factoryResult = await factory.generateObjectives(paramsLocais);
          const factoryList = Array.isArray(factoryResult) ? factoryResult : factoryResult && (factoryResult.objectives || factoryResult.objective) || [];
          const factoryObjs = toObjectiveLines(factoryList);
          if (factoryObjs.length > 0) {
            setSugestedObjectives(factoryObjs.join('\n'));
            setObjectivesApproved(true);
            const factoryEngine = !Array.isArray(factoryResult) && factoryResult && factoryResult.ai_engine || 'Gemini Nano (Local)';
            setAiActiveEngineName(factoryEngine);
            showNotification('Objetivos pedagogicos gerados com IA com sucesso!');
            return;
          }
        } catch (factoryErr) {
          console.warn('Factory de IA falhou nos objetivos, seguindo para o backend:', factoryErr);
        }
      }
      const resp = await checkedFetch('/api/ai/generate-objectives', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(paramsLocais)
      });
      if (resp.ok) {
        const data = await resp.json();
        const objs = toObjectiveLines(data.objectives || []);
        if (objs.length > 0) {
          registrarUsoIaBackend(data, data.ai_engine);
          setSugestedObjectives(objs.join('\n'));
          setObjectivesApproved(true);
          if (data.ai_engine) setAiActiveEngineName(data.ai_engine);
          showNotification('Objetivos pedagogicos gerados com IA com sucesso!');
        } else {
          throw new Error('Nenhum objetivo retornado.');
        }
      } else {
        throw new Error('Falha no endpoint de objetivos');
      }
    } catch (e) {
      console.warn('Fallback para geracao contextual de objetivos:', e);
      const fallbackObjs = [`- Compreender as caracteristicas e conceitos centrais de ${novoPlanoForm.tema || 'conteudo curricular'}, articulando os conhecimentos previos.`, `- Analisar criticamente as causas, impactos e aplicacoes praticas atraves das habilidades da BNCC.`, `- Elaborar sinteses colaborativas demonstrando dominio conceitual e argumentativo.`];
      setSugestedObjectives(fallbackObjs.join('\n'));
      setObjectivesApproved(true);
      showNotification('Objetivos sugeridos gerados com sucesso!');
    } finally {
      setIsGeneratingObjectives(false);
    }
  };
  const handleGeneratePlan = async e => {
    if (e) e.preventDefault();
    if (basket.length === 0) {
      showNotification('Selecione ao menos uma habilidade da BNCC antes de gerar!');
      return;
    }
    if (!novoPlanoForm.serie || novoPlanoForm.serie.trim() === '') {
      showNotification('Preencha todos os campos obrigatorios.');
      return;
    }
    setIsGenerating(true);
    setGeneratingStep('Sintetizando plano pedagógico com Inteligência Artificial...');
    let planData = null;
    let usedEngine = 'Google Gemini Cloud';
    let generatedByFactory = false;
    let generationFailure = '';
    const skillsPool = allLocalSkills && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || [];
    const disciplinaDerivada = deriveComponente(basket, skillsPool);
    const disciplinaManual = novoPlanoForm.disciplinaTouched && novoPlanoForm.disciplina ? novoPlanoForm.disciplina : '';
    try {
      const bloomInfo = window.getBloomInfo ? window.getBloomInfo(novoPlanoForm.bloom_level) : null;
      const bloomLabel = bloomInfo ? `${bloomInfo.nome} (Nível ${bloomInfo.nivel} — ${bloomInfo.verbos})` : novoPlanoForm.bloom_level || 'Compreender (Entender)';
      const planParams = {
        skill_codes: basket,
        target_grade: novoPlanoForm.serie,
        duration: `${novoPlanoForm.duracao} minutos`,
        methodology: novoPlanoForm.metodologia,
        bloom_level: novoPlanoForm.bloom_level || 'compreender',
        bloom_label: bloomLabel,
        dua_ativo: !!novoPlanoForm.dua_ativo,
        custom_instructions: `${window.TemasAtualidades && temaAtualidadeContexto ? window.TemasAtualidades.instrucaoContexto(temaAtualidadeContexto) + ' ' : ''}Tema: ${novoPlanoForm.tema}. Recursos: ${novoPlanoForm.recursos}. Nível da Taxonomia de Bloom escolhido pelo usuário: ${bloomLabel}. Objetivos e ticket de saída nesse nível cognitivo; atividades progridem até ele (sondagem pode ficar abaixo).`,
        classroom_description: turmaDescricao,
        curated_objectives: sugestedObjectives,
        document_id: ragDocId || null,
        document_text: ragDocText || null,
        material_id: ragDocId || null,
        filename: ragDocName || null,
        provider: aiSettings.provider || 'auto',
        ai_provider: aiSettings.provider || 'auto',
        ollama_url: aiSettings.ollamaUrl || null
      };
      const factory = await getEduPlanFactory();
      if (factory && typeof factory.generateLessonPlan === 'function') {
        try {
          const factoryPlan = await factory.generateLessonPlan(planParams);
          if (factoryPlan && typeof factoryPlan === 'object' && Object.keys(factoryPlan).length > 0) {
            planData = normalizeFactoryPlan(factoryPlan, {
              serie: novoPlanoForm.serie,
              disciplina: novoPlanoForm.disciplina,
              disciplinaDerivada,
              disciplinaTouched: !!disciplinaManual
            });
            usedEngine = factoryPlan.ai_engine || 'Gemini Nano (Local)';
            setAiActiveEngineName(usedEngine);
            generatedByFactory = true;
          }
        } catch (factoryErr) {
          console.warn('Factory de IA falhou no plano, seguindo para o backend:', factoryErr);
          generationFailure = factoryErr && factoryErr.message || '';
        }
      }
      if (!generatedByFactory) {
        const response = await checkedFetch('/api/ai/generate-lesson-plan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(planParams)
        });
        if (response.ok) {
          const data = await response.json();
          planData = data.plan && Object.keys(data.plan).length > 0 ? data.plan : null;
          if (!planData) throw new Error('O servidor não retornou um plano válido.');
          registrarUsoIaBackend(data, data.ai_engine);
          if (data.ai_engine) {
            usedEngine = data.ai_engine.includes('gemini') ? 'Google Gemini Cloud' : data.ai_engine.includes('groq') ? 'Groq Cloud' : data.ai_engine.includes('ollama') ? 'Ollama Local' : 'Motor Especialista BNCC';
          }
        } else {
          let detail = '';
          try {
            const errData = await response.json();
            detail = errData.detail || errData.message || '';
          } catch (parseErr) {/* sem corpo JSON */}
          throw new Error(detail || `Erro na resposta do servidor (${response.status}).`);
        }
      }
    } catch (serverErr) {
      console.warn('Erro na geração do plano:', serverErr);
      generationFailure = serverErr && serverErr.message || generationFailure || 'erro desconhecido';
      planData = null;
    }
    // Falha/recusa não vira plano genérico nem selo: aviso honesto e
    // tentar de novo, sem criar plano (DUA ligado ou desligado).
    if (!planData || Object.keys(planData).length === 0) {
      const motivo = String(generationFailure || '').replace(/^fora_de_escopo:\s*/, '');
      showNotification(`Não foi possível gerar o plano${motivo ? `: ${motivo}` : ''}. Nenhum plano foi criado. Ajuste o tema/habilidade ou tente de novo.`, 'error');
      setIsGenerating(false);
      return;
    }
    const planoContingencia = !!(planData._contingencia || planData.aviso_contingencia);
    try {
      const currentMethodInfo = window.getMethodologyInfo(novoPlanoForm.metodologia);
      const methodLabel = `${currentMethodInfo.nome} (${currentMethodInfo.exemplos})`;
      const currentBloomInfo = window.getBloomInfo ? window.getBloomInfo(novoPlanoForm.bloom_level) : null;
      const bloomLabelShort = currentBloomInfo ? currentBloomInfo.nome : novoPlanoForm.bloom_level || 'Compreender (Entender)';
      const serieFinal = novoPlanoForm.serie || '9º Ano - Ensino Fundamental';
      const disciplinaFinal = disciplinaManual || disciplinaDerivada || planData && planData.disciplina || 'Componente Curricular';
      const temaFinal = planData.title || planData.tema || novoPlanoForm.tema || 'Plano de Aula Personalizado';
      const scBackend = String(planData && planData.serie_componente || '').trim();
      const scComponente = componenteEmSerieComponente(scBackend);
      const serieComponenteFinal = scBackend && norm(scComponente) === norm(disciplinaFinal) ? scBackend : `${serieFinal}: ${disciplinaFinal}`;
      const recursosDigitais = (() => {
        const seletor = window.RecursosSelector || {};
        const resolvidos = typeof window.recursosDigitaisDoPlano === 'function' ? window.recursosDigitaisDoPlano(planData) : [];
        if (resolvidos.length > 0) return resolvidos;
        if (typeof seletor.selectRecursos !== 'function') return [];
        return seletor.selectRecursos({
          disciplina: disciplinaFinal,
          serie: serieFinal,
          habilidades: basket,
          tema: temaFinal
        }, 8) || [];
      })();
      const _todayISO = typeof window !== 'undefined' && window.todayISO ? window.todayISO() : function () {
        var n = new Date();
        var mm = String(n.getMonth() + 1).padStart(2, '0');
        var dd = String(n.getDate()).padStart(2, '0');
        return n.getFullYear() + '-' + mm + '-' + dd;
      }();
      const newPlanObj = {
        id: `plan-${Date.now()}`,
        class_id: novoPlanoForm.class_id || null,
        class_name: novoPlanoForm.class_name || null,
        turmaDescricao: turmaDescricao || '',
        serie_componente: serieComponenteFinal,
        tema: temaFinal,
        disciplina: disciplinaFinal,
        disciplinaTouched: !!disciplinaManual,
        serie: serieFinal,
        duracao: `${novoPlanoForm.duracao || 100} min`,
        metodologia: methodLabel,
        bloom_level: novoPlanoForm.bloom_level || 'compreender',
        bloom_label: bloomLabelShort,
        // Selo só com geração real com diretiva DUA: contingência
        // nunca carimba, mesmo com o toggle ligado no formulário.
        dua_ativo: !planoContingencia && planData.dua_ativo === true,
        aviso_contingencia: planData.aviso_contingencia || '',
        data: _todayISO,
        created_at: _todayISO,
        badge_cor: 'border-l-primary',
        ai_engine: usedEngine,
        visao_geral: planData.visao_geral || `Esta aula orienta os alunos na investigacao critica e reflexao tematica sobre ${temaFinal}, articulando os conceitos de ${disciplinaFinal} com fontes primarias e secundarias.`,
        materiais_necessarios: planData.materiais_necessarios || [`Copias de textos, imagens e fontes documentais sobre ${temaFinal}.`, `Cartoes de estudo de caso e questoes orientadoras para pequenos grupos de ${disciplinaFinal}.`, 'Papel pardo, cartolinas e marcadores para producao coletiva.'],
        preparacao_necessaria: planData.preparacao_necessaria || ['Organizar a sala em grupos de quatro a cinco alunos para promover a colaboracao.', `Selecionar e imprimir as fontes de estudo e documentos orientadores de ${disciplinaFinal}.`, 'Preparar um quadro comparativo coletivo para a sintese.'],
        equivocos_comuns: planData.equivocos_comuns || [{
          equivoco: `Compreensao superficial do contexto de ${temaFinal} em ${disciplinaFinal}.`,
          onde_abordar: 'Atividade 1',
          estrategias: 'Mediação com perguntas reflexivas baseadas em evidencias.'
        }],
        atividades: planData.atividades || [{
          titulo: 'Atividade 1: Investigacao e Analise',
          visao_geral: `Compreensao das fontes documentais sobre ${temaFinal}.`,
          descricao: 'Apresentacao das fontes disparadoras e debate mediado.',
          equivoco_comum: 'Compreensao simplista do tema abordado.',
          diferenciacao: 'Fornecer glossarios com termos-chave e apoio visual.'
        }],
        avaliacao: planData.avaliacao || {
          tarefa: `Os alunos devem responder em 5 a 8 linhas sobre as transformacoes estudadas em ${temaFinal}.`,
          resposta_exemplar: 'O aluno deve argumentar demonstrando dominio conceitual e citando evidencias e exemplos concretos.'
        },
        habilidades: basket.map(code => {
          const found = allLocalSkills.find(s => s.codigo === code) || skills.find(s => s.codigo === code);
          return {
            codigo: code,
            descricao: found?.habilidade || found?.descricao || `Desenvolver competencias curriculares essenciais associadas ao codigo ${code}.`,
            eixo: found?.eixo || ''
          };
        }),
        recursos_digitais: recursosDigitais,
        tema_atualidade: temaAtualidadeContexto || null
      };
      setSavedPlans(prev => [newPlanObj, ...prev]);
      setActivePlanView(newPlanObj);
      setCurrentView('lesson_plan');
      if (planoContingencia) {
        showNotification('Plano de contingência criado: a IA não retornou um plano válido. Revise antes de usar; sem selo DUA.', 'error');
      } else {
        showNotification(`Plano gerado com sucesso via ${usedEngine}!`);
      }
    } catch (err) {
      console.error(err);
      showNotification('Erro ao gerar plano. Tente novamente.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };
  const exportPlanToA4PDF = async planToExport => {
    const plan = planToExport || activePlanView;
    if (!plan) {
      window.print();
      return;
    }
    if (planToExport && planToExport.id !== activePlanView?.id) {
      setActivePlanView(planToExport);
      setCurrentView('lesson_plan');
    }
    const pool = allLocalSkills && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || [];
    const normalizado = window.normalizePlanData ? window.normalizePlanData(plan, pool) : plan;
    const plano = window.conservaRecursosDigitais ? window.conservaRecursosDigitais(normalizado, plan) : normalizado;
    const tema = String(plano.tema || plano.title || 'bncc').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase().trim() || 'bncc';
    const filename = `plano_aula_${tema}.pdf`;
    showNotification('Gerando PDF A4 vetorial (reportlab)...');
    try {
      const response = await checkedFetch('/api/export/pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(plano)
      });
      const ctype = response.headers && response.headers.get('content-type') || '';
      if (!response.ok || ctype.indexOf('pdf') === -1) throw new Error(`Serviço de PDF retornou status ${response.status}`);
      const blob = await response.blob();
      if (!blob || !blob.size) throw new Error('PDF vazio');
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showNotification('Download do PDF do Plano concluido com sucesso!');
      return;
    } catch (pdfErr) {
      console.warn('Backend /api/export/pdf indisponivel. Fallback html2pdf (foto do DOM):', pdfErr);
      showNotification('Servidor indisponivel: gerando PDF localmente...');
    }
    setTimeout(() => {
      const element = document.getElementById('a4-plan-sheet');
      if (!element) {
        window.print();
        return;
      }
      if (window.html2pdf) {
        const opt = {
          margin: [8, 8, 8, 8],
          filename,
          image: {
            type: 'jpeg',
            quality: 0.98
          },
          html2canvas: {
            scale: 2.5,
            useCORS: true,
            letterRendering: true,
            scrollY: 0,
            onclone: clonedDoc => {
              const el = clonedDoc.getElementById('a4-plan-sheet');
              if (el) {
                el.style.border = 'none';
                el.style.borderRadius = '0px';
                el.style.boxShadow = 'none';
                el.style.outline = 'none';
              }
            }
          },
          jsPDF: {
            unit: 'mm',
            format: 'a4',
            orientation: 'portrait'
          },
          pagebreak: {
            mode: ['avoid-all', 'css', 'legacy']
          }
        };
        window.html2pdf().set(opt).from(element).save().then(() => {
          showNotification('Download do PDF do Plano concluido com sucesso!');
        }).catch(err => {
          console.error('Erro no html2pdf, abrindo impressao nativa:', err);
          window.print();
        });
      } else {
        window.print();
      }
    }, 200);
  };
  const exportPlanToDocx = async planToExport => {
    const rawPlan = planToExport || activePlanView;
    const pool = allLocalSkills && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || [];
    const plan = window.normalizePlanData(rawPlan, pool);
    const filenameTema = (plan.tema || 'plano_aula').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase().trim() || 'plano_aula';
    showNotification('Gerando arquivo Word (.docx) oficial...');
    try {
      const response = await checkedFetch('/api/export/docx', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(plan)
      });
      if (!response.ok) throw new Error(`Servidor de exportacao retornou status ${response.status}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `plano_aula_${filenameTema}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showNotification('Download do documento Word (.docx) concluido com sucesso!');
      return;
    } catch (apiErr) {
      console.warn('Backend /api/export/docx offline ou falhou. Ativando fallback resiliente (.doc)...', apiErr);
      showNotification('Gerando arquivo Word (.doc) alternativo...');
    }
    try {
      const escapeHtml = str => {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      };
      const formatText = text => {
        if (!text) return '';
        return escapeHtml(text).replace(/\n\n+/g, '</p><p style="margin: 0 0 6pt 0; text-align: justify; line-height: 1.45;">').replace(/\n/g, '<br/>');
      };
      const tema = escapeHtml(plan.tema || 'Plano de Aula');
      const serieComponente = escapeHtml(window.resolveSerieComponente(plan, pool));
      const auditoria = escapeHtml(window.linhaAuditoriaHabilidades(plan, pool));
      const duracao = escapeHtml(plan.duracao || '2 aulas (100 min)');
      const metodologia = escapeHtml(plan.metodologia || 'Metodologias Ativas');
      const aiEngine = escapeHtml(plan.ai_engine || 'EduPlan AI');
      const visaoGeral = formatText(plan.visao_geral);
      const habilidades = Array.isArray(plan.habilidades) ? plan.habilidades : [];
      const materiais = Array.isArray(plan.materiais_necessarios) ? plan.materiais_necessarios : [];
      const preparacao = Array.isArray(plan.preparacao_necessaria) ? plan.preparacao_necessaria : [];
      const equivocos = Array.isArray(plan.equivocos_comuns) ? plan.equivocos_comuns : [];
      const atividades = Array.isArray(plan.atividades) ? plan.atividades : [];
      const avaliacao = plan.avaliacao || {};
      const htmlContent = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${tema}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
<style>@page Section1 { size: 595.3pt 841.9pt; margin: 56.7pt; } div.Section1 { page: Section1; } body { font-family: 'Calibri','Aptos',Arial,sans-serif; font-size: 11pt; line-height: 1.4; color: #0f172a; } p { margin: 0 0 6pt 0; line-height: 1.45; } h1 { font-size: 18pt; font-weight: bold; } h2 { font-size: 11.5pt; font-weight: bold; text-transform: uppercase; border-bottom: 1.5pt solid #cbd5e1; padding-bottom: 3pt; margin-top: 13pt; margin-bottom: 7pt; } table { width: 100%; border-collapse: collapse; margin-bottom: 7pt; } .avoid-break { page-break-inside: avoid; }</style>
</head><body><div class="Section1">
<table style="width:100%;border-bottom:2.5pt solid #1e1b4b;padding-bottom:8pt;margin-bottom:12pt;"><tr><td><span style="font-size:9.5pt;font-weight:bold;color:#312e81;text-transform:uppercase;">${serieComponente}</span></td><td style="text-align:right;"><span style="background-color:#eef2ff;border:1pt solid #c7d2fe;border-radius:10pt;padding:2pt 8pt;font-size:8.5pt;font-weight:bold;color:#3730a3;">Alinhado a BNCC & Diretrizes do RN</span></td></tr>
<tr><td colspan="2" style="padding-top:6pt;"><h1>${tema}</h1></td></tr>
${auditoria ? `<tr><td colspan="2" style="padding-top:2pt;font-size:9pt;color:#475569;">${auditoria}</td></tr>` : ''}
${plan.dua_ativo ? `<tr><td colspan="2" style="padding-top:4pt;"><span style="background-color:#00b87a;color:#ffffff;border-radius:10pt;padding:2pt 8pt;font-size:8.5pt;font-weight:bold;">DUA ATIVO</span></td></tr>` : ''}
<tr><td colspan="2"><table style="background-color:#f8fafc;border:1pt solid #e2e8f0;border-radius:6pt;padding:6pt 10pt;"><tr><td style="font-size:9.5pt;"><strong>Duracao:</strong> ${duracao}</td><td style="font-size:9.5pt;"><strong>Metodologia:</strong> ${metodologia}</td><td style="font-size:9.5pt;text-align:right;"><strong>Motor IA:</strong> <span style="font-family:Consolas,monospace;color:#64748b;">${aiEngine}</span></td></tr></table></td></tr></table>
<div class="avoid-break"><h2>1. Visao Geral da Aula</h2><p style="text-align:justify;">${visaoGeral}</p></div>
<div class="avoid-break"><h2>2. Habilidades da BNCC & Diretrizes do RN</h2>${habilidades.map(h => `<table style="background-color:#f8fafc;border:1pt solid #cbd5e1;border-radius:6pt;margin-bottom:6pt;"><tr><td style="width:85pt;background-color:#1e1b4b;color:#fff;font-weight:bold;font-family:Consolas,monospace;font-size:9.5pt;text-align:center;padding:6pt 4pt;">${escapeHtml(h.codigo || 'BNCC')}</td><td style="padding:6pt 10pt;font-size:10pt;color:#1e293b;text-align:justify;">${escapeHtml(h.descricao)}</td></tr></table>`).join('')}</div>
<div class="avoid-break"><table style="width:100%;"><tr><td style="width:48%;vertical-align:top;padding-right:2%;"><h2>3. Materiais Necessarios</h2><table style="background-color:#f8fafc;border:1pt solid #e2e8f0;border-radius:6pt;padding:6pt 8pt;"><tr><td><ul style="margin:0;padding-left:14pt;font-size:9.5pt;">${materiais.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></td></tr></table></td>
<td style="width:48%;vertical-align:top;padding-left:2%;"><h2>4. Preparacao Previa</h2><table style="background-color:#f8fafc;border:1pt solid #e2e8f0;border-radius:6pt;padding:6pt 8pt;"><tr><td><ul style="margin:0;padding-left:14pt;font-size:9.5pt;">${preparacao.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></td></tr></table></td></tr></table></div>
<div class="avoid-break"><h2>5. Equívocos Comuns & Estrategias Pedagogicas</h2>${equivocos.map(eq => `<table style="background-color:#fffdf5;border-left:3pt solid #d97706;border:1pt solid #fef3c7;border-radius:4pt;margin-bottom:6pt;padding:6pt 8pt;"><tr><td><p style="margin:0 0 2pt 0;font-size:9.5pt;font-weight:bold;color:#92400e;">Atencao: ${escapeHtml(eq.equivoco || eq)} ${eq.onde_abordar ? `<span style="font-weight:normal;color:#b45309;">(Onde abordar: ${escapeHtml(eq.onde_abordar)})</span>` : ''}</p>${eq.estrategias ? `<p style="margin:0;font-size:9pt;color:#78350f;text-align:justify;"><strong>Estrategia:</strong> ${escapeHtml(eq.estrategias)}</p>` : ''}</td></tr></table>`).join('')}</div>
<div><h2>6. Sequencia Didatica (Atividades)</h2>${atividades.map((atv, idx) => `<div class="avoid-break" style="margin-bottom:8pt;"><table style="border:1pt solid #cbd5e1;border-top:2.5pt solid #312e81;border-radius:6pt;padding:8pt 10pt;margin-bottom:4pt;"><tr><td><h3 style="margin-bottom:4pt;">${escapeHtml(atv.titulo || `Atividade ${idx + 1}`)}</h3>${atv.visao_geral ? `<p style="font-size:9.5pt;color:#334155;margin-bottom:4pt;"><strong>Visao Geral:</strong> ${escapeHtml(atv.visao_geral)}</p>` : ''}${atv.descricao ? `<p style="font-size:9.5pt;color:#1e293b;text-align:justify;margin-bottom:4pt;"><strong>Desenvolvimento:</strong> ${formatText(atv.descricao)}</p>` : ''}${atv.equivoco_comum ? `<div style="background-color:#fffdf0;border-left:2.5pt solid #f59e0b;padding:4pt 6pt;font-size:9pt;color:#78350f;margin-bottom:4pt;"><strong>Intervencao:</strong> ${escapeHtml(atv.equivoco_comum)}</div>` : ''}${atv.diferenciacao ? `<div style="background-color:#f0fdf4;border-left:2.5pt solid #10b981;padding:4pt 6pt;font-size:9pt;color:#065f46;"><strong>Diferenciacao:</strong> ${escapeHtml(atv.diferenciacao)}</div>` : ''}</td></tr></table></div>`).join('')}</div>
<div class="avoid-break"><h2>7. Avaliacao da Aprendizagem & Ticket de Saida</h2><table style="background-color:#f5f3ff;border:1.5pt solid #c4b5fd;border-radius:6pt;padding:8pt 10pt;"><tr><td><p style="font-size:10pt;font-weight:bold;color:#4c1d95;margin-bottom:2pt;">Tarefa / Ticket de Saida:</p><div style="background-color:#fff;border:1pt solid #ddd6fe;border-radius:4pt;padding:5pt 8pt;font-size:9.5pt;text-align:justify;margin-bottom:6pt;">${formatText(avaliacao.ticket_saida || avaliacao.tarefa || 'Sintese reflexiva dos conceitos trabalhados.')}</div><p style="font-size:10pt;font-weight:bold;color:#4c1d95;margin-bottom:2pt;">Resposta Exemplar Esperada:</p><div style="background-color:#fff;border:1pt solid #ddd6fe;border-radius:4pt;padding:5pt 8pt;font-size:9.5pt;text-align:justify;">${formatText(avaliacao.resposta_exemplar || 'Demonstracao de pensamento critico e dominio dos objetivos da aula.')}</div></td></tr></table></div>
<div class="avoid-break" style="margin-top:20pt;padding-top:10pt;border-top:1.5pt solid #94a3b8;"><table style="width:100%;"><tr><td style="width:45%;text-align:center;"><div style="border-bottom:1pt solid #475569;width:85%;margin:24pt auto 4pt auto;"></div><strong style="font-size:9.5pt;">Assinatura do(a) Professor(a)</strong><br/><span style="font-size:8.5pt;color:#64748b;">Docente Responsavel</span></td><td style="width:10%;"></td><td style="width:45%;text-align:center;"><div style="border-bottom:1pt solid #475569;width:85%;margin:24pt auto 4pt auto;"></div><strong style="font-size:9.5pt;">Coordenacao Pedagogica</strong><br/><span style="font-size:8.5pt;color:#64748b;">Validacao Curricular</span></td></tr></table></div>
</div></body></html>`;
      const filename = `plano_aula_${filenameTema}.doc`;
      const blob = new Blob(['\ufeff' + htmlContent], {
        type: 'application/msword;charset=utf-8'
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showNotification('Download do documento Word (.doc) concluido com sucesso!');
    } catch (err) {
      console.error('Erro no fallback DOC:', err);
      showNotification('Falha ao exportar documento Word.');
    }
  };
  const exportStudentWorksheetDocx = async planToExport => {
    const rawPlan = planToExport || activePlanView;
    const pool = allLocalSkills && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || [];
    const plan = window.normalizePlanData(rawPlan, pool);
    const filenameTema = (plan.tema || 'ficha_aluno').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase().trim() || 'ficha_aluno';
    showNotification('Gerando Ficha de Atividades do Aluno (.docx)...');
    try {
      const response = await checkedFetch('/api/export/docx/student-worksheet', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(plan)
      });
      if (!response.ok) throw new Error(`Servidor retornou status ${response.status}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ficha_aluno_${filenameTema}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showNotification('Download da Ficha do Aluno (.docx) concluido!');
    } catch (err) {
      console.warn('Erro ao exportar Ficha do Aluno:', err);
      showNotification('Nao foi possivel gerar a Ficha do Aluno pelo servidor.');
    }
  };
  const exportTeacherGuideDocx = async planToExport => {
    const rawPlan = planToExport || activePlanView;
    const pool = allLocalSkills && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || [];
    const plan = window.normalizePlanData(rawPlan, pool);
    const filenameTema = (plan.tema || 'roteiro_professor').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase().trim() || 'roteiro_professor';
    showNotification('Gerando Roteiro do Professor com Gabarito (.docx)...');
    try {
      const response = await checkedFetch('/api/export/docx/teacher-guide', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          plan: plan,
          rubric: plan.rubrica_analitica || plan.estagio_2_evidencias?.rubrica_analitica
        })
      });
      if (!response.ok) throw new Error(`Servidor retornou status ${response.status}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `roteiro_professor_${filenameTema}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showNotification('Download do Roteiro do Professor (.docx) concluido!');
    } catch (err) {
      console.warn('Erro ao exportar Roteiro do Professor:', err);
      showNotification('Nao foi possivel gerar o Roteiro do Professor pelo servidor.');
    }
  };
  const handleExportBackupJSON = () => {
    try {
      let plansToExport = savedPlans;
      if (!plansToExport || plansToExport.length === 0) {
        try {
          const stored = localStorage.getItem('eduplan_saved_plans_v2');
          if (stored) plansToExport = JSON.parse(stored);
        } catch (e) {}
      }
      if (!plansToExport || plansToExport.length === 0) {
        showNotification('Nao ha planos salvos para exportar.');
        return;
      }
      const now = new Date();
      const backupData = {
        app: "DocenteIA",
        version: "3.35",
        export_date: now.toISOString(),
        total_plans: plansToExport.length,
        plans: plansToExport
      };
      const jsonString = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonString], {
        type: 'application/json;charset=utf-8;'
      });
      const url = URL.createObjectURL(blob);
      const dateStr = now.toISOString().split('T')[0];
      const fileName = `docenteia_backup_planos_${dateStr}.json`;
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.setAttribute('download', fileName);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      document.body.removeChild(downloadAnchor);
      URL.revokeObjectURL(url);
      showNotification(`Backup exportado com sucesso! (${plansToExport.length} planos)`);
    } catch (err) {
      console.error('Erro ao exportar backup:', err);
      showNotification('Erro ao gerar backup JSON.');
    }
  };

  // Exportar meus dados (LGPD): JSON com conta/planos/turmas/diário
  // (foto fresca da ponte quando online; senão o estado local) +
  // compartilhamentos/comentários consultados plano a plano, com
  // teto declarado para não martelar a ponte. Sem senha/token.
  const handleExportarMeusDados = async () => {
    if (!window.DocenteExportarDados) throw new Error('Exportação indisponível nesta versão.');
    const observacoes = [];
    let planos = savedPlans || [];
    let turmas = classesList || [];
    let diario = journalEntries || [];
    let fonte = 'aparelho (estado local)';
    if (window.DocenteConta && window.DocenteConta.tokenGuardado()) {
      try {
        const remoto = await window.DocenteConta.listarTudo();
        const converter = (entidade, linhas) => (linhas || []).map(linha => {
          try {
            return JSON.parse(linha.dados_json || '');
          } catch (e) {
            return linha;
          }
        }).filter(i => i && typeof i === 'object');
        planos = converter('planos', remoto.planos);
        turmas = converter('turmas', remoto.turmas);
        diario = converter('diario', remoto.diario);
        fonte = 'planilha privada via ponte (foto no momento da exportação)';
      } catch (e) {
        observacoes.push('Não foi possível consultar a base no servidor; o arquivo traz o estado deste aparelho, que pode estar desatualizado.');
      }
    }
    const compartilhamentos = [];
    const comentarios = [];
    const LIMITE_PLANOS_CONSULTA = 50;
    const planosConsulta = planos.slice(0, LIMITE_PLANOS_CONSULTA);
    if (planos.length > LIMITE_PLANOS_CONSULTA) {
      observacoes.push('Compartilhamentos e comentários foram consultados nos primeiros ' + LIMITE_PLANOS_CONSULTA + ' de ' + planos.length + ' planos.');
    }
    for (const plano of planosConsulta) {
      if (!plano || !plano.id || !window.DocenteConta) break;
      try {
        const comp = await window.DocenteConta.listarCompartilhamentos(plano.id);
        (comp.compartilhamentos || comp.acessos || comp.itens || []).forEach(c => compartilhamentos.push({
          plano_id: plano.id,
          ...c
        }));
      } catch (e) {/* plano sem acesso de dono: segue sem travar a exportação */}
      try {
        const com = await window.DocenteConta.listarComentarios(plano.id);
        (com.comentarios || com.itens || []).forEach(c => comentarios.push({
          plano_id: plano.id,
          ...c
        }));
      } catch (e) {/* idem */}
    }
    window.DocenteExportarDados.baixarExportacao({
      usuario: authUsuario || {},
      planos,
      turmas,
      diario,
      compartilhamentos,
      comentarios,
      cienciaPrivacidade: window.DocenteConta && authUsuario ? window.DocenteConta.cienciaLocal(authUsuario.email) : null,
      fonte,
      observacoes
    });
    showNotification('Arquivo com seus dados baixado (JSON).');
  };
  const handleImportBackupJSON = async (fileContent, mode = 'merge') => {
    setIsProcessingBackup(true);
    setBackupError(null);
    try {
      let parsedData = typeof fileContent === 'string' ? JSON.parse(fileContent) : fileContent;
      if (parsedData === null || parsedData === undefined || typeof parsedData !== 'object') {
        throw new Error('O arquivo nao contem um objeto JSON valido.');
      }
      let incomingPlans = [];
      if (Array.isArray(parsedData)) {
        incomingPlans = parsedData;
      } else if (parsedData && Array.isArray(parsedData.plans)) {
        incomingPlans = parsedData.plans;
      } else if (parsedData && Array.isArray(parsedData.planos)) {
        incomingPlans = parsedData.planos;
      } else if (parsedData && Array.isArray(parsedData.savedPlans)) {
        incomingPlans = parsedData.savedPlans;
      } else {
        throw new Error('O arquivo nao contem uma lista de planos de aula reconhecivel.');
      }
      if (incomingPlans.length === 0) {
        throw new Error('Nenhum plano de aula encontrado no arquivo.');
      }
      const validPlans = incomingPlans.filter(p => p && typeof p === 'object').map((p, idx) => ({
        ...p,
        id: p.id || `imported-plan-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 6)}`,
        tema: p.tema || 'Plano Sem Titulo',
        disciplina: p.disciplina || 'Geral',
        serie: p.serie || 'Ensino Fundamental',
        duracao: p.duracao || '50 min',
        badge_cor: p.badge_cor || 'border-l-primary',
        habilidades: Array.isArray(p.habilidades) ? p.habilidades : [],
        objetivos: Array.isArray(p.objetivos) ? p.objetivos : []
      }));
      // Restauração explícita tem precedência sobre tombstones antigos: sem esta
      // limpeza, um backup (feito antes da exclusão) traria o plano de volta à
      // força do tombstone e o "Restaurar acervo" perderia planos silenciosamente.
      validPlans.forEach(p => {
        try {
          if (window.DeletedIds && window.DeletedIds.removeDeletedId) window.DeletedIds.removeDeletedId(p.id);
        } catch (e) {}
      });
      let finalPlans = [];
      let addedCount = 0;
      let updatedCount = 0;
      if (mode === 'replace') {
        finalPlans = validPlans;
        addedCount = validPlans.length;
        setSavedPlans(finalPlans);
        if (finalPlans.length > 0) {
          setActivePlanView(finalPlans[0]);
        }
      } else {
        const existingMap = new Map(savedPlans.map(p => [p.id, p]));
        const newPlansToPrepend = [];
        validPlans.forEach(plan => {
          if (existingMap.has(plan.id)) {
            existingMap.set(plan.id, {
              ...existingMap.get(plan.id),
              ...plan
            });
            updatedCount++;
          } else {
            newPlansToPrepend.push(plan);
            addedCount++;
          }
        });
        // Filtra IDs excluídos do mapa existente
        const filteredExisting = Array.from(existingMap.values()).filter(p => !isDeleted(p.id));
        finalPlans = [...newPlansToPrepend, ...filteredExisting].filter(p => !isDeleted(p.id));
        addedCount = finalPlans.length - updatedCount;
        try {
          localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(finalPlans));
        } catch (e) {}
        setSavedPlans(finalPlans);
        if (finalPlans.length > 0) {
          setActivePlanView(finalPlans[0]);
        }
      }
      const msg = mode === 'replace' ? `Acervo restaurado com sucesso! (${finalPlans.length} planos)` : `Importacao concluida: ${addedCount} novos planos adicionados${updatedCount > 0 ? `, ${updatedCount} atualizados` : ''}!`;
      showNotification(msg);
      setIsBackupModalOpen(false);
      setBackupImportFile(null);
      setBackupPreviewData(null);
    } catch (err) {
      console.error('Erro na importacao de backup:', err);
      setBackupError(err.message || 'Erro ao processar backup.');
      showNotification(`Falha na importacao: ${err.message}`);
    } finally {
      setIsProcessingBackup(false);
    }
  };
  const handleFileSelection = file => {
    setBackupError(null);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const content = e.target.result;
        const parsed = JSON.parse(content);
        const plansList = Array.isArray(parsed) ? parsed : parsed.plans || parsed.planos || parsed.savedPlans || [];
        setBackupImportFile(file);
        setBackupPreviewData({
          app: parsed.app && parsed.app !== 'EduPlan AI' ? parsed.app : 'DocenteIA',
          version: parsed.version || '3.35',
          export_date: parsed.export_date ? new Date(parsed.export_date).toLocaleString('pt-BR') : 'Nao informada',
          total_plans: plansList.length,
          rawContent: content,
          samplePlans: plansList.slice(0, 3)
        });
      } catch (err) {
        setBackupError('O arquivo selecionado nao contem um JSON valido.');
        setBackupPreviewData(null);
        setBackupImportFile(null);
      }
    };
    reader.readAsText(file);
  };
  const openSkillDetail = codigo => {
    if (!codigo) return;
    const local = allLocalSkills.find(s => s.codigo === codigo) || skills.find(s => s.codigo === codigo);
    if (local) {
      setActiveSkillModal(local);
      setIsModalOpen(true);
    }
    fetch(`/api/skill/${encodeURIComponent(codigo)}`).then(res => {
      if (!res.ok) throw new Error('Not found');
      return res.json();
    }).then(data => {
      if (data && data.codigo && data.habilidade) {
        setActiveSkillModal(prev => ({
          ...prev,
          ...data,
          conteudo_complementar: data.conteudo_complementar && data.conteudo_complementar.objetivos_aprendizagem ? data.conteudo_complementar : prev?.conteudo_complementar || local?.conteudo_complementar || data.conteudo_complementar
        }));
        setIsModalOpen(true);
      }
    }).catch(() => {});
  };
  const viewPlanDetail = plan => {
    setActivePlanView(plan);
    setCurrentView('lesson_plan');
  };

  // === Materiais de apoio ao professor (5 botões pós-plano) ===
  const [supportLoadingId, setSupportLoadingId] = useState(null);
  const [supportMaterial, setSupportMaterial] = useState(null);
  const [supportPreset, setSupportPreset] = useState(null);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  // Janela de instruções do Google Docs (EduDocs.abrir dispara o evento
  // com o resultado real da cópia/aba; ver services/google-docs.js).
  const [docsExport, setDocsExport] = useState(null);
  useEffect(() => {
    const aoExportarDocs = evento => setDocsExport(evento.detail || null);
    window.addEventListener('eduplan:docs-export', aoExportarDocs);
    return () => window.removeEventListener('eduplan:docs-export', aoExportarDocs);
  }, []);
  const [geminiNanoReady, setGeminiNanoReady] = useState(false);
  const [geminiNanoMessage, setGeminiNanoMessage] = useState('');
  const GEMINI_NANO_HINT = 'Gemini Nano indisponível — use Chrome 131+ (desktop) e ative em chrome://flags/#optimization-guide-on-device-model.';

  // Reavalia a disponibilidade do Gemini Nano e atualiza a mensagem.
  const refreshGeminiNanoState = async () => {
    try {
      const chrome = typeof window !== 'undefined' ? window.ChromeAI : null;
      let availability = null;
      let supported = false;
      if (chrome && typeof chrome.detectCapabilities === 'function') {
        const caps = await chrome.detectCapabilities();
        supported = !!(caps && caps.supported);
        availability = caps && caps.prompt && caps.prompt.availability || null;
      } else if (typeof window !== 'undefined' && typeof window.checkChromeAICapabilities === 'function') {
        const caps = await window.checkChromeAICapabilities();
        supported = !!(caps && caps.supported);
        availability = caps && caps.available || null;
        if (availability === 'readily') availability = 'available';
      }
      const ready = supported && availability === 'available';
      setGeminiNanoReady(ready);
      if (ready) {
        setGeminiNanoMessage('');
      } else if (availability === 'downloadable' || availability === 'downloading' || availability === 'after-download') {
        setGeminiNanoMessage('Gemini Nano está baixando o modelo (~4 GB). Aguarde a conclusão para gerar materiais de apoio.');
      } else {
        setGeminiNanoMessage(GEMINI_NANO_HINT);
      }
      return ready;
    } catch (err) {
      setGeminiNanoReady(false);
      setGeminiNanoMessage(GEMINI_NANO_HINT);
      return false;
    }
  };
  useEffect(() => {
    let cancelled = false;
    let recheckTimer = null;
    refreshGeminiNanoState();
    // Reavalia quando o download do modelo termina (evento de progresso do ChromeAI).
    const onProgress = e => {
      const detail = e && e.detail;
      if (!detail || detail.type !== 'download') return;
      if (detail.percent !== undefined && detail.percent < 100) return;
      clearTimeout(recheckTimer);
      recheckTimer = setTimeout(() => {
        if (!cancelled) refreshGeminiNanoState();
      }, 1500);
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('chromeai:progress', onProgress);
    }
    return () => {
      cancelled = true;
      clearTimeout(recheckTimer);
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('chromeai:progress', onProgress);
      }
    };
  }, []);
  const buildSupportPayload = (presetId, plan) => {
    const preset = SUPPORT_PRESETS[presetId];
    const p = plan || activePlanView || {};
    const habilidades = Array.isArray(p.habilidades) ? p.habilidades : [];
    const bncc_code = habilidades[0] && habilidades[0].codigo || '';
    const contextParts = [`Tema: ${p.tema || ''}`, `Série: ${p.serie || ''}`, `Componente: ${p.disciplina || ''}`, `Duração: ${p.duracao || ''}`, `Metodologia: ${p.metodologia || ''}`, `Habilidades: ${habilidades.map(h => `${h.codigo}: ${h.descricao || ''}`).join(' | ').slice(0, 1200)}`, `Visão geral: ${String(p.visao_geral || '').slice(0, 800)}`, `Atividades: ${Array.isArray(p.atividades) ? p.atividades.map((a, i) => `${i + 1}. ${a.titulo || ''} — ${String(a.descricao || a.visao_geral || '').slice(0, 300)}`).join(' | ').slice(0, 1500) : ''}`];
    // F5 — "Gerar novamente" precisa produzir uma versão NOVA: a instrução
    // abaixo pede explicitamente conteúdo diferente (sem mudar tema, série nem
    // habilidade) e o nonce muda o payload a cada clique.
    //
    // Verdade técnica do nonce: ele NÃO chega ao modelo. O provider do Nano lê
    // apenas o `custom_prompt` (chrome-ai-provider.js:348) e o backend descarta
    // campo extra (Pydantic `GenerateRequest`). A variação efetiva vem da
    // instrução em `custom_prompt` + da amostragem do modelo; o nonce serve só
    // para tornar o payload distinto/rastreável a cada clique.
    const variationNonce = Date.now();
    const instrucaoVariacao = 'Produza uma versão NOVA e DIFERENTE da anterior: novos exemplos, nova contextualização e novos enunciados, sem repetir frases nem questões já usadas, preservando o tema, a série e a habilidade da BNCC.';
    return {
      material_type: preset.material_type || 'exercises',
      theme: p.tema || '',
      education_level: p.serie || '',
      bncc_code,
      tone: 'neutro',
      bloom_level: p.bloom_level || 'compreender',
      dua_ativo: !!p.dua_ativo,
      num_questions: preset.num_questions || 5,
      num_slides: 6,
      num_options: preset.num_options || 4,
      custom_prompt: [preset.custom_prompt || '', instrucaoVariacao].filter(Boolean).join('\n\n'),
      variation_nonce: variationNonce,
      duration: typeof p.duracao === 'string' ? p.duracao : '1 Aula (50 min)',
      methodology: typeof p.metodologia === 'string' ? p.metodologia.split('(')[0].trim() : 'Investigativa',
      rag_context: contextParts.join('\n').slice(0, 4000),
      // Materiais de apoio: SEMPRE Gemini Nano (navegador) na primeira tentativa.
      // O fallback da nuvem monta o próprio payload (provider 'auto').
      provider: 'chrome'
    };
  };

  // Gera (ou REGERA, no botão "Gerar novamente" do modal) o material de apoio
  // do preset indicado. Nunca sai em silêncio: todo caminho devolve
  // `{ ok, engine, error }` e todo erro mostra um toast acionável.
  // Ordem dos motores: (1) Gemini Nano, 100% local; (2) nuvem via
  // /api/ai/generate-material (helper window.api.generateMaterial).
  const handleGenerateSupportMaterial = async (presetId, planOverride) => {
    const preset = SUPPORT_PRESETS[presetId];
    if (!preset) {
      showNotification('Não foi possível gerar o material: tipo de material desconhecido. Recarregue a página e tente de novo.');
      return {
        ok: false,
        engine: null,
        error: 'preset-desconhecido'
      };
    }
    const plan = planOverride || activePlanView;
    if (!plan) {
      showNotification('Gere um plano antes de criar materiais de apoio.');
      return {
        ok: false,
        engine: null,
        error: 'sem-plano'
      };
    }
    if (!podeEditarPlanoApp(plan)) {
      showNotification('Seu acesso a este plano não permite gerar materiais nele.');
      return {
        ok: false,
        engine: null,
        error: 'sem-permissao'
      };
    }
    // Já existia material deste `tipo` no plano? Decide o verbo do toast
    // (primeira geração dos 5 botões = "gerado"; clique em "Gerar novamente"
    // = "gerado novamente"), lido ANTES de a geração mexer no plano.
    const haviaMaterial = Array.isArray(plan.materiais_de_apoio_professor) && plan.materiais_de_apoio_professor.some(m => m && m.tipo === presetId);
    setSupportLoadingId(presetId);
    setSupportPreset({
      id: presetId,
      ...preset
    });
    try {
      const payload = buildSupportPayload(presetId, plan);
      const factory = await getEduPlanFactory();
      const disponibilidadeNano = nanoAvailabilityRef.current;
      const nanoPendente = ['downloadable', 'downloading', 'after-download', 'download'].indexOf(disponibilidadeNano) !== -1;
      let data = null;
      let engine = '';

      // (1) Gemini Nano — primeira opção (não grava preferência: persist:false).
      if (factory && typeof factory.generateSupportMaterial === 'function') {
        try {
          const local = await factory.generateSupportMaterial(payload);
          if (local && local.status === 'success' && temConteudoMaterial(local)) {
            data = local;
            engine = local.ai_engine || 'Gemini Nano';
          } else {
            console.warn('[support-material] Gemini Nano não retornou conteúdo utilizável:', local);
          }
        } catch (nanoErr) {
          console.warn('[support-material] Gemini Nano falhou — seguindo para o motor na nuvem:', nanoErr);
        }
      }

      // (2) Nuvem — garante que o botão SEMPRE gere alguma versão.
      if (!data) {
        const api = window.api;
        if (!api || typeof api.generateMaterial !== 'function') {
          showNotification(nanoPendente ? 'Gemini Nano ainda está baixando o modelo — aguarde a conclusão ou entre na sua conta para usar o motor na nuvem.' : 'Não foi possível gerar o material: ative o Gemini Nano no Chrome ou entre na sua conta para usar o motor na nuvem.');
          return {
            ok: false,
            engine: null,
            error: 'sem-motor'
          };
        }
        const resposta = await api.generateMaterial(Object.assign({}, payload, {
          provider: 'auto'
        }));
        data = normalizeSupportMaterialResponse(resposta, nanoPendente ? 'nuvem' : 'Nuvem');
        if (data && temConteudoMaterial(data)) registrarUsoIaBackend(data, data.ai_engine);
        engine = data.ai_engine || 'nuvem';
      }

      // Resposta vazia (Nano sem conteúdo ou nuvem sem material) também avisa.
      if (!data || !temConteudoMaterial(data)) {
        showNotification('A geração não retornou conteúdo. Tente novamente.');
        return {
          ok: false,
          engine: null,
          error: 'sem-conteudo'
        };
      }

      // Upsert por `tipo`: preserva o id do registro existente, troca `dados`
      // (conteúdo NOVO, não mesclado) e atualiza `gerado_em`.
      const materiaisAnteriores = Array.isArray(plan.materiais_de_apoio_professor) ? plan.materiais_de_apoio_professor : [];
      const existingIdx = materiaisAnteriores.findIndex(m => m && m.tipo === presetId);
      const idExistente = existingIdx >= 0 && materiaisAnteriores[existingIdx] ? materiaisAnteriores[existingIdx].id : null;
      const materialEntry = {
        id: idExistente || `${presetId}_${Date.now()}`,
        tipo: presetId,
        titulo: data.title || preset.label || 'Material de apoio',
        dados: data,
        gerado_em: new Date().toISOString()
      };
      const materiais = existingIdx >= 0 ? materiaisAnteriores.map((m, i) => i === existingIdx ? materialEntry : m) : materiaisAnteriores.concat([materialEntry]);
      const planAtualizado = {
        ...plan,
        materiais_de_apoio_professor: materiais
      };

      // Atualiza o estado do plano ativo
      setActivePlanView(planAtualizado);

      // Também atualiza savedPlans para persistir ao recarregar
      try {
        setSavedPlans(prev => {
          const idx = prev.findIndex(p => p.id === plan.id);
          if (idx >= 0) {
            const copia = JSON.parse(JSON.stringify(prev));
            copia[idx] = {
              ...copia[idx],
              materiais_de_apoio_professor: materiais
            };
            return copia;
          }
          // Se o plano atual não estiver em savedPlans (plano novo), adiciona
          const jaExiste = prev.some(p => p.id === plan.id);
          if (!jaExiste) {
            return [...prev, planAtualizado];
          }
          return prev;
        });
      } catch (e) {
        console.warn('[support-material] Erro ao atualizar savedPlans:', e);
      }

      // Substitui (não mescla) o conteúdo exibido no modal.
      setSupportMaterial(data);
      setIsSupportOpen(true);
      const notaNano = nanoPendente ? ' (Gemini Nano ainda baixando — usando o motor na nuvem.)' : '';
      const verboGeracao = haviaMaterial ? 'gerado novamente' : 'gerado';
      showNotification(`Material "${preset.label}" ${verboGeracao} e salvo no plano via ${engine}!${notaNano}`);
      return {
        ok: true,
        engine,
        error: null
      };
    } catch (err) {
      const detalhe = String(err && err.message || '');
      const status = err && err.status || Number((detalhe.match(/\b(4\d\d|5\d\d)\b/) || [])[1]) || 0;
      let mensagem;
      if (status === 401 || status === 403) {
        mensagem = 'Não foi possível gerar o material: entre na sua conta para usar o motor na nuvem.';
      } else if (status === 429) {
        mensagem = 'Muitas gerações em pouco tempo. Aguarde um instante e tente novamente.';
      } else if (status >= 500) {
        mensagem = 'O servidor não conseguiu gerar o material agora. Tente novamente em instantes.';
      } else if (/failed to fetch|networkerror|load failed|offline/i.test(detalhe)) {
        mensagem = 'Falha de conexão ao gerar o material. Verifique sua internet e tente novamente.';
      } else {
        mensagem = 'Falha ao gerar o material. Tente novamente.';
      }
      console.warn('[support-material] Falha ao gerar material de apoio:', err);
      showNotification(mensagem);
      return {
        ok: false,
        engine: null,
        error: mensagem
      };
    } finally {
      setSupportLoadingId(null);
    }
  };
  const handleOpenOrGenerateSupport = async (presetId, planOverride) => {
    const preset = SUPPORT_PRESETS[presetId];
    if (!preset) return;
    const plan = planOverride || activePlanView;
    if (!plan) {
      showNotification('Gere um plano antes de criar materiais de apoio.');
      return;
    }
    // Check if material already exists for this preset type
    const materiais = plan.materiais_de_apoio_professor || [];
    const existing = materiais.find(m => m.tipo === presetId);
    if (existing) {
      // Material already exists - open it immediately (no AI call)
      const data = existing.dados;
      setSupportMaterial(data);
      setIsSupportOpen(true);
      setSupportLoadingId(null);
      setSupportPreset({
        id: presetId,
        ...preset
      }); // ← FIX: set preset so modal title/icon are correct
      showNotification(`Material "${preset.label}" já existe e será aberto.`);
      return;
    }
    // Material doesn't exist - generate new material via AI
    await handleGenerateSupportMaterial(presetId, planOverride);
  };

  // Ações rápidas dos cards da biblioteca de materiais (Copiloto IA):
  // copiar o texto e baixar o .DOCX SEM abrir o modal. Reusam os mesmos
  // helpers do modal (copySupportMaterial / runSupportDocxExport) — logo o
  // texto copiado não é truncado e o DOCX sai com o mesmo cabeçalho
  // institucional, BNCC e rodapé.
  const handleQuickCopySupportMaterial = material => {
    if (!material) return;
    copySupportMaterial(material, showNotification);
  };
  const handleQuickDownloadSupportDocx = (material, presetId) => {
    if (!material) return;
    const presetCfg = presetId ? SUPPORT_PRESETS[presetId] : null;
    const preset = presetId ? {
      id: presetId,
      label: presetCfg && presetCfg.label || 'Material de apoio'
    } : null;
    runSupportDocxExport({
      material,
      preset,
      plan: activePlanView,
      notify: showNotification,
      doFetch: checkedFetch
    });
  };
  const handleQuickOpenSupportDocs = (material, presetId) => {
    if (!material) return;
    const presetCfg = presetId ? SUPPORT_PRESETS[presetId] : null;
    const preset = presetId ? {
      id: presetId,
      label: presetCfg && presetCfg.label || 'Material de apoio'
    } : null;
    window.openSupportMaterialInGoogleDocs(material, preset, activePlanView);
  };
  const handleOpenEditPlan = planToEdit => {
    const plan = planToEdit || activePlanView;
    if (!plan) return;
    if (!podeEditarPlanoApp(plan)) {
      showNotification('Seu acesso a este plano é de ' + (nivelDoPlanoApp(plan) === 'comentar' ? 'comentário' : 'visualização') + ': você não pode editá-lo.');
      viewPlanDetail(plan);
      return;
    }
    const norm = window.normalizePlanData(plan, allLocalSkills);
    setEditPlanData(JSON.parse(JSON.stringify(norm)));
    setActiveDropdownPlanId(null);
    setEditingPlanModal(null);
    setCurrentView('edit_plan');
  };
  const handleEditPlanFieldChange = (fieldKey, newValue, activityIndex = null, subField = null) => {
    setEditPlanData(prev => {
      if (!prev) return prev;
      const updated = {
        ...prev
      };
      if (activityIndex !== null && subField) {
        const atividades = [...(updated.atividades || [])];
        if (atividades[activityIndex]) {
          atividades[activityIndex] = {
            ...atividades[activityIndex],
            [subField]: newValue
          };
        }
        updated.atividades = atividades;
      } else if (fieldKey === 'avaliacao.tarefa') {
        updated.avaliacao = {
          ...updated.avaliacao,
          tarefa: newValue
        };
      } else if (fieldKey === 'avaliacao.resposta_exemplar') {
        updated.avaliacao = {
          ...updated.avaliacao,
          resposta_exemplar: newValue
        };
      } else if (fieldKey === 'materiais_necessarios' || fieldKey === 'preparacao_necessaria') {
        updated[fieldKey] = newValue;
      } else if (fieldKey.startsWith('equivocos_comuns')) {
        const parts = fieldKey.split('.');
        const idx = parseInt(parts[1]);
        const field = parts[2];
        const eqs = [...(updated.equivocos_comuns || [])];
        if (eqs[idx]) {
          eqs[idx] = {
            ...eqs[idx],
            [field]: newValue
          };
        }
        updated.equivocos_comuns = eqs;
      } else {
        updated[fieldKey] = newValue;
      }
      return updated;
    });
  };
  const handleOpenFieldModal = (fieldKey, label, value, type = 'textarea', activityIndex = null, subField = null) => {
    setEditFieldModal({
      fieldKey,
      fieldLabel: label,
      fieldValue: value,
      fieldType: type,
      activityIndex,
      subField
    });
    setAiRefineModal(false);
    setAiRefineInstruction('');
  };
  const handleSaveFieldModal = () => {
    if (!editFieldModal) return;
    const {
      fieldKey,
      fieldValue,
      activityIndex,
      subField
    } = editFieldModal;
    handleEditPlanFieldChange(fieldKey, fieldValue, activityIndex, subField);
    setEditFieldModal(null);
    setAiRefineModal(false);
    setAiRefineInstruction('');
  };
  const handleAiRefineField = async (instructionOverride = null) => {
    const instructionToUse = (typeof instructionOverride === 'string' ? instructionOverride : aiRefineInstruction || '').trim();
    if (!editFieldModal || !instructionToUse) return;
    setIsAiRefining(true);
    try {
      const planContext = {
        tema: editPlanData?.tema || '',
        disciplina: editPlanData?.disciplina || '',
        serie: editPlanData?.serie || '',
        metodologia: editPlanData?.metodologia || '',
        dua_ativo: !!editPlanData?.dua_ativo
      };
      const contextText = [planContext.tema, planContext.disciplina, planContext.serie, planContext.metodologia].filter(Boolean).join(' | ');
      const factory = await getEduPlanFactory();
      if (factory && typeof factory.refineField === 'function') {
        try {
          const factoryResult = await factory.refineField({
            field_key: editFieldModal.fieldKey,
            current_value: editFieldModal.fieldValue,
            instruction: instructionToUse,
            plan_context: planContext,
            fieldName: editFieldModal.fieldLabel || editFieldModal.fieldKey,
            fieldValue: editFieldModal.fieldValue,
            correctionGoal: instructionToUse,
            context: contextText
          });
          if (factoryResult && factoryResult.status === 'success' && factoryResult.refined_value) {
            setEditFieldModal(prev => ({
              ...prev,
              fieldValue: factoryResult.refined_value
            }));
            if (factoryResult.ai_engine) setAiActiveEngineName(factoryResult.ai_engine);
            showNotification('Campo refinado com IA com sucesso!');
            return;
          }
        } catch (factoryErr) {
          console.warn('Factory de IA falhou no refinamento, seguindo para o backend:', factoryErr);
        }
      }
      const res = await checkedFetch('/api/ai/refine-field', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          field_key: editFieldModal.fieldKey,
          current_value: editFieldModal.fieldValue,
          instruction: instructionToUse,
          provider: aiSettings.provider || 'auto',
          plan_context: planContext
        })
      });
      const data = await res.json();
      if (data.status === 'success' && data.refined_value) {
        registrarUsoIaBackend(data, data.ai_engine);
        setEditFieldModal(prev => ({
          ...prev,
          fieldValue: data.refined_value
        }));
        showNotification('Campo refinado com IA com sucesso!');
      } else {
        showNotification('Nao foi possivel refinar. Tente novamente.');
      }
    } catch (err) {
      console.error('Erro ao refinar campo:', err);
      showNotification('Erro de conexao com o motor de IA.');
    } finally {
      setIsAiRefining(false);
      setAiRefineModal(false);
      setAiRefineInstruction('');
    }
  };
  const handleSaveFullEdit = () => {
    if (!editPlanData) return;
    const planId = editPlanData.id;
    const _editTodayISO = typeof window !== 'undefined' && window.todayISO ? window.todayISO() : function () {
      var n = new Date();
      var mm = String(n.getMonth() + 1).padStart(2, '0');
      var dd = String(n.getDate()).padStart(2, '0');
      return n.getFullYear() + '-' + mm + '-' + dd;
    }();
    setSavedPlans(prev => prev.map(p => p.id === planId ? {
      ...p,
      ...editPlanData,
      updated_at: _editTodayISO
    } : p));
    if (activePlanView?.id === planId) {
      setActivePlanView(editPlanData);
    }
    setCurrentView('lesson_plan');
    setEditPlanData(null);
    showNotification('Plano de aula atualizado com sucesso!');
  };

  // ============================================================
  // RENDER
  // ============================================================

  // Sem sessão não há app: boas-vindas com Criar minha conta /
  // Já tenho conta e o modal de conta (cadastro, confirmação,
  // recuperação). Fechar o modal volta para as boas-vindas;
  // entrar abre o app; sair volta para cá.
  if (!authUser && !authUsuario) {
    return /*#__PURE__*/React.createElement("div", {
      className: "flex min-h-screen bg-background text-on-surface w-full max-w-full min-w-0 overflow-x-hidden"
    }, /*#__PURE__*/React.createElement(window.Toast, {
      toastMessage: toastMessage
    }), !isLoginModalOpen && !restaurandoSessao && window.WelcomeScreen && /*#__PURE__*/React.createElement(window.WelcomeScreen, {
      onCriarConta: () => abrirConta('cadastrar'),
      onEntrar: () => abrirConta('entrar')
    }), !isLoginModalOpen && !restaurandoSessao && !window.WelcomeScreen && /*#__PURE__*/React.createElement("div", {
      className: "m-auto flex flex-col items-center gap-3 p-6 text-center"
    }, /*#__PURE__*/React.createElement("p", {
      className: "font-bold"
    }, "DocenteIA"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => abrirConta('cadastrar'),
      className: "px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold cursor-pointer"
    }, "Criar minha conta"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => abrirConta('entrar'),
      className: "px-4 py-2 rounded-xl border border-border font-bold cursor-pointer"
    }, "J\xE1 tenho conta")), /*#__PURE__*/React.createElement(window.LoginModal, {
      isLoginModalOpen: isLoginModalOpen,
      setIsLoginModalOpen: setIsLoginModalOpen,
      telaInicial: loginTelaInicial,
      emailInicial: loginEmailInicial,
      onLoginSuccess: u => {
        setAuthUser(u ? u.nome || u.email || '' : '');
        setAuthUsuario(u || null);
      },
      showNotification: showNotification
    }));
  }

  // Painel do piloto (BI): tema glassmorphism escuro só nesta tela,
  // aprovado por Danilo em 2026-12-24; resto do app intacto.
  return /*#__PURE__*/React.createElement("div", {
    className: `flex min-h-screen bg-background text-on-surface w-full max-w-full min-w-0 overflow-x-hidden${currentView === 'painel_piloto' && String(authUsuario && authUsuario.papel || '').toLowerCase() === 'administrador' ? ' bi-glass-ativo' : ''}`
  }, /*#__PURE__*/React.createElement(window.Toast, {
    toastMessage: toastMessage
  }), /*#__PURE__*/React.createElement(window.Sidebar, {
    currentView: currentView,
    setCurrentView: setCurrentView,
    savedPlans: savedPlans,
    setIsAiSettingsModalOpen: setIsAiSettingsModalOpen,
    authUser: authUser,
    authPapel: authUsuario ? authUsuario.papel : '',
    onLoginClick: () => abrirConta('entrar'),
    onLogout: handleLogout,
    onProfileClick: () => setIsPerfilModalOpen(true),
    syncEstado: authUsuario ? syncEstado : null,
    onSyncRetry: tentarSyncNovamente,
    chromeAiStatus: chromeAiStatus,
    aiProvider: aiSettings.provider || 'auto',
    aiEnginePhase: aiEnginePhase
  }), /*#__PURE__*/React.createElement("div", {
    className: "corpo-principal-app flex-1 flex flex-col min-h-screen w-full min-w-0 max-w-full overflow-x-hidden md:ml-64 pb-36 md:pb-8"
  }, /*#__PURE__*/React.createElement("header", {
    className: "topbar-desktop-app hidden md:flex sticky top-0 z-40 items-center justify-end px-6 lg:px-8 bg-background border-b border-border"
  }, /*#__PURE__*/React.createElement("div", {
    className: "topbar-acoes"
  }, /*#__PURE__*/React.createElement("div", {
    className: `topbar-estado inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-bold border ${isOnline ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'}`
  }, /*#__PURE__*/React.createElement("span", {
    className: `w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#00b87a]' : 'bg-amber-500'}`
  }), /*#__PURE__*/React.createElement("span", null, isOnline ? 'Online' : 'Offline')), canInstallPWA && /*#__PURE__*/React.createElement("button", {
    onClick: handleTriggerPWAInstall,
    className: "topbar-instalar px-3.5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[14px]",
    "data-icon": "device-mobile"
  }), /*#__PURE__*/React.createElement("span", null, "Instalar")), window.CentralNotificacoesBell && /*#__PURE__*/React.createElement(window.CentralNotificacoesBell, {
    dono: authUsuario ? String(authUsuario.id || authUsuario.email || 'local') : 'local',
    turmas: classesList,
    planos: savedPlans,
    catalogo: allLocalSkills,
    onVerLacunas: () => setCurrentView('second_brain'),
    onPlanejar: n => {
      if (n.acaoCodigo) setBasket([n.acaoCodigo]);
      preserveNovoPlanoForm();
      setNovoPlanoForm(prev => ({
        ...prev,
        disciplina: n.disciplina || prev.disciplina,
        class_id: n.turmaId || prev.class_id
      }));
      setCurrentView('novo_plano');
    }
  }), window.ManualBotao && /*#__PURE__*/React.createElement(window.ManualBotao, {
    onClick: () => setIsManualOpen(true)
  }), /*#__PURE__*/React.createElement(window.ThemeToggle, {
    key: String(isDarkMode),
    isDarkMode: isDarkMode,
    onToggle: () => setIsDarkMode(prev => !prev)
  }))), /*#__PURE__*/React.createElement("header", {
    className: "topbar-mobile-app md:hidden sticky top-0 z-40 px-3.5 py-2.5 bg-background border-b border-border flex flex-col shadow-xs"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between w-full"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 cursor-pointer",
    onClick: () => setCurrentView('explorer')
  }, /*#__PURE__*/React.createElement("img", {
    src: "/icons/icon-192.png",
    alt: "EduPlan AI",
    className: "w-8 h-8 rounded-lg shadow-xs object-cover"
  }), /*#__PURE__*/React.createElement("span", {
    className: "font-extrabold text-sm text-foreground"
  }, "EduPlan ", /*#__PURE__*/React.createElement("span", {
    className: "bg-accent text-primary font-mono text-xs px-1 py-0.2 rounded"
  }, "PWA"))), /*#__PURE__*/React.createElement("div", {
    className: "topbar-acoes"
  }, /*#__PURE__*/React.createElement("div", {
    className: `topbar-estado inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-bold border ${isOnline ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'}`
  }, /*#__PURE__*/React.createElement("span", {
    className: `w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#00b87a]' : 'bg-amber-500'}`
  }), /*#__PURE__*/React.createElement("span", null, isOnline ? 'Online' : 'Offline')), canInstallPWA && /*#__PURE__*/React.createElement("button", {
    onClick: handleTriggerPWAInstall,
    className: "topbar-instalar px-3.5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1 shadow-xs active:scale-95 transition"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[13px]",
    "data-icon": "device-mobile"
  }), /*#__PURE__*/React.createElement("span", null, "Instalar")), /*#__PURE__*/React.createElement("button", {
    onClick: () => authUser ? setIsPerfilModalOpen(true) : abrirConta('entrar'),
    title: authUser ? 'Ver perfil de ' + authUser : 'Entrar',
    "aria-label": authUser ? 'Ver perfil de ' + authUser : 'Entrar',
    className: `topbar-perfil rounded-full transition-colors cursor-pointer ${authUser ? 'text-foreground hover:bg-muted' : 'text-muted-foreground hover:bg-muted'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    style: {
      fontVariationSettings: authUser ? "'FILL' 1" : "'FILL' 0"
    },
    "data-icon": "user-circle"
  })), window.CentralNotificacoesBell && /*#__PURE__*/React.createElement(window.CentralNotificacoesBell, {
    dono: authUsuario ? String(authUsuario.id || authUsuario.email || 'local') : 'local',
    turmas: classesList,
    planos: savedPlans,
    catalogo: allLocalSkills,
    onVerLacunas: () => setCurrentView('second_brain'),
    onPlanejar: n => {
      if (n.acaoCodigo) setBasket([n.acaoCodigo]);
      preserveNovoPlanoForm();
      setNovoPlanoForm(prev => ({
        ...prev,
        disciplina: n.disciplina || prev.disciplina,
        class_id: n.turmaId || prev.class_id
      }));
      setCurrentView('novo_plano');
    }
  }), window.ManualBotao && /*#__PURE__*/React.createElement(window.ManualBotao, {
    onClick: () => setIsManualOpen(true)
  }), /*#__PURE__*/React.createElement(window.ThemeToggle, {
    key: String(isDarkMode),
    isDarkMode: isDarkMode,
    onToggle: () => setIsDarkMode(prev => !prev),
    showLabel: false
  }))), authUsuario && window.SyncStatusIndicator && /*#__PURE__*/React.createElement(window.SyncStatusIndicator, {
    syncEstado: syncEstado,
    onRetry: tentarSyncNovamente,
    variant: "mobile"
  })), currentView === 'novo_plano' && /*#__PURE__*/React.createElement(window.NovoPlano, {
    setCurrentView: setCurrentView,
    handleGeneratePlan: handleGeneratePlan,
    novoPlanoForm: novoPlanoForm,
    setNovoPlanoForm: setNovoPlanoForm,
    classesList: classesList,
    setBasket: setBasket,
    basket: basket,
    toggleBasket: toggleBasket,
    showNotification: showNotification,
    setTurmaDescricao: setTurmaDescricao,
    getDurationInfo: window.getMethodologyInfo ? window.getDurationInfo : getDurationInfo,
    getMethodologyInfo: window.getMethodologyInfo ? window.getMethodologyInfo : getMethodologyInfo,
    getBloomInfo: window.getBloomInfo || null,
    isDurationDropdownOpen: isDurationDropdownOpen,
    setIsDurationDropdownOpen: setIsDurationDropdownOpen,
    isMethodologyDropdownOpen: isMethodologyDropdownOpen,
    setIsMethodologyDropdownOpen: setIsMethodologyDropdownOpen,
    isBloomDropdownOpen: isBloomDropdownOpen,
    setIsBloomDropdownOpen: setIsBloomDropdownOpen,
    DURATION_PRESETS: window.DURATION_PRESETS || DURATION_PRESETS,
    MACRO_ABORDAGENS: window.MACRO_ABORDAGENS || MACRO_ABORDAGENS,
    BLOOM_LEVELS: window.BLOOM_LEVELS || [],
    ragDocName: ragDocName,
    ragDocText: ragDocText,
    ragDocPages: ragDocPages,
    ragDocTables: ragDocTables,
    isUploadingRag: isUploadingRag,
    handleFileUpload: handleFileUpload,
    handleRemoveRagDoc: handleRemoveRagDoc,
    setIsRagPreviewOpen: setIsRagPreviewOpen,
    ragUploadProgress: ragUploadProgress,
    objectivesApproved: objectivesApproved,
    handleGenerateObjectives: handleGenerateObjectives,
    isGeneratingObjectives: isGeneratingObjectives,
    sugestedObjectives: sugestedObjectives,
    setSugestedObjectives: setSugestedObjectives,
    objectivesFeedback: objectivesFeedback,
    setObjectivesFeedback: setObjectivesFeedback,
    turmaDescricao: turmaDescricao,
    isGenerating: isGenerating,
    generatingStep: generatingStep,
    allLocalSkills: allLocalSkills,
    temaAtualidadeContexto: temaAtualidadeContexto,
    onRemoverTemaAtualidade: () => setTemaAtualidadeContexto(null)
  }), currentView === 'edit_plan' && editPlanData && /*#__PURE__*/React.createElement(window.EditPlan, {
    setCurrentView: setCurrentView,
    editPlanData: editPlanData,
    setEditPlanData: setEditPlanData,
    handleSaveFullEdit: handleSaveFullEdit,
    handleEditPlanFieldChange: handleEditPlanFieldChange,
    handleOpenFieldModal: handleOpenFieldModal
  }), currentView === 'lesson_plan' && activePlanView && /*#__PURE__*/React.createElement(window.LessonPlan, {
    setCurrentView: setCurrentView,
    activePlanView: activePlanView,
    normalizePlanData: window.normalizePlanData,
    allLocalSkills: allLocalSkills,
    exportStudentWorksheetDocx: exportStudentWorksheetDocx,
    exportTeacherGuideDocx: exportTeacherGuideDocx,
    exportPlanToA4PDF: exportPlanToA4PDF,
    exportPlanToDocx: exportPlanToDocx,
    handleOpenEditPlan: handleOpenEditPlan,
    onGenerateSupportMaterial: handleGenerateSupportMaterial,
    onOpenOrGenerateSupport: handleOpenOrGenerateSupport,
    supportLoadingId: supportLoadingId,
    onCopySupportMaterial: handleQuickCopySupportMaterial,
    onDownloadSupportDocx: handleQuickDownloadSupportDocx,
    onOpenSupportDocs: handleQuickOpenSupportDocs,
    supportAiReady: geminiNanoReady,
    supportAiMessage: geminiNanoMessage,
    onCompartilharProfessores: setCompartilharPlan,
    authUsuario: authUsuario
  }), currentView === 'second_brain' && /*#__PURE__*/React.createElement(window.SecondBrain, {
    currentView: currentView,
    setCurrentView: setCurrentView,
    classesList: classesList,
    setClassesList: setClassesList,
    journalEntries: journalEntries,
    setJournalEntries: setJournalEntries,
    savedPlans: savedPlans,
    novoPlanoForm: novoPlanoForm,
    setNovoPlanoForm: setNovoPlanoForm,
    isNewClassModalOpen: isNewClassModalOpen,
    setIsNewClassModalOpen: setIsNewClassModalOpen,
    isNewJournalModalOpen: isNewJournalModalOpen,
    setIsNewJournalModalOpen: setIsNewJournalModalOpen,
    secondBrainTab: secondBrainTab,
    setSecondBrainTab: setSecondBrainTab,
    selectedGraphClass: selectedGraphClass,
    setSelectedGraphClass: setSelectedGraphClass,
    activeGraphNode: activeGraphNode,
    setActiveGraphNode: setActiveGraphNode,
    graphFilterType: graphFilterType,
    setGraphFilterType: setGraphFilterType,
    customGraphNotes: customGraphNotes,
    setCustomGraphNotes: setCustomGraphNotes,
    graphNodePositions: graphNodePositions,
    setGraphNodePositions: setGraphNodePositions,
    graphZoom: graphZoom,
    setGraphZoom: setGraphZoom,
    graphPanOffset: graphPanOffset,
    setGraphPanOffset: setGraphPanOffset,
    graphMouseParallax: graphMouseParallax,
    setGraphMouseParallax: setGraphMouseParallax,
    graphDraggingNodeId: graphDraggingNodeId,
    setGraphDraggingNodeId: setGraphDraggingNodeId,
    isPanningGraph: isPanningGraph,
    setIsPanningGraph: setIsPanningGraph,
    panStartCoords: panStartCoords,
    setPanStartCoords: setPanStartCoords,
    isAddNoteModalOpen: isAddNoteModalOpen,
    setIsAddNoteModalOpen: setIsAddNoteModalOpen,
    newNoteForm: newNoteForm,
    setNewNoteForm: setNewNoteForm,
    newClassForm: newClassForm,
    setNewClassForm: setNewClassForm,
    newJournalForm: newJournalForm,
    setNewJournalForm: setNewJournalForm,
    setSelectedClassForJournal: setSelectedClassForJournal,
    showNotification: showNotification,
    statsData: statsData,
    allLocalSkills: allLocalSkills,
    setBasket: setBasket,
    setTurmaDescricao: setTurmaDescricao,
    preserveNovoPlanoForm: preserveNovoPlanoForm,
    viewPlanDetail: viewPlanDetail,
    exportPlanToA4PDF: exportPlanToA4PDF,
    exportPlanToDocx: exportPlanToDocx
  }), currentView === 'explorer' && /*#__PURE__*/React.createElement(window.Explorer, {
    currentView: currentView,
    setCurrentView: setCurrentView,
    allLocalSkills: allLocalSkills,
    skills: skills,
    loadingSkills: loadingSkills,
    filters: filters,
    setFilters: setFilters,
    currentPage: currentPage,
    setCurrentPage: setCurrentPage,
    totalPages: totalPages,
    totalSkills: totalSkills,
    basket: basket,
    toggleBasket: toggleBasket,
    setBasket: setBasket,
    openSkillDetail: openSkillDetail,
    formatGradeLabel: window.formatGradeLabel || formatGradeLabel,
    cleanAndFormatSkillText: window.cleanAndFormatSkillText || cleanAndFormatSkillText,
    filterOptions: filterOptions,
    activeQuickChip: activeQuickChip,
    setActiveQuickChip: setActiveQuickChip,
    QUICK_PEDAGOGICAL_SUGGESTIONS: window.QUICK_PEDAGOGICAL_SUGGESTIONS || QUICK_PEDAGOGICAL_SUGGESTIONS,
    novoPlanoForm: novoPlanoForm,
    setNovoPlanoForm: setNovoPlanoForm
  }), currentView === 'temas_atualidades' && window.TemasAtualidadesView && /*#__PURE__*/React.createElement(window.TemasAtualidadesView, {
    basket: basket,
    onUsarNoPlano: usarTemaAtualidade
  }), currentView === 'saved_plans' && /*#__PURE__*/React.createElement(SavedPlansErrorBoundary, null, /*#__PURE__*/React.createElement(window.SavedPlans, {
    currentView: currentView,
    setCurrentView: setCurrentView,
    savedPlans: savedPlans,
    setSavedPlans: setSavedPlans,
    savedPlansSearch: savedPlansSearch,
    setSavedPlansSearch: setSavedPlansSearch,
    savedPlansFilterDisc: savedPlansFilterDisc,
    setSavedPlansFilterDisc: setSavedPlansFilterDisc,
    savedPlansFilterClass: savedPlansFilterClass,
    setSavedPlansFilterClass: setSavedPlansFilterClass,
    savedPlansSort: savedPlansSort,
    setSavedPlansSort: setSavedPlansSort,
    savedPlansDateFilter: savedPlansDateFilter,
    setSavedPlansDateFilter: setSavedPlansDateFilter,
    classesList: classesList,
    activeDropdownPlanId: activeDropdownPlanId,
    setActiveDropdownPlanId: setActiveDropdownPlanId,
    viewPlanDetail: viewPlanDetail,
    setActivePlanView: setActivePlanView,
    handleOpenEditPlan: handleOpenEditPlan,
    setSharePlanModal: setSharePlanModal,
    setDeleteConfirmPlan: setDeleteConfirmPlan,
    onCompartilharProfessores: setCompartilharPlan,
    authUsuario: authUsuario,
    setIsBackupModalOpen: setIsBackupModalOpen,
    exportPlanToA4PDF: exportPlanToA4PDF,
    getSubjectColors: window.getSubjectColors || getSubjectColors
  })), currentView === 'painel_piloto' && window.PainelPiloto && /*#__PURE__*/React.createElement(window.PainelPiloto, {
    authPapel: authUsuario ? authUsuario.papel : ''
  }), isRagPreviewOpen && ragDocText && /*#__PURE__*/React.createElement("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-card relative border border-border overflow-hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-5 sm:p-6 border-b border-border flex items-center justify-between gap-4 bg-muted"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-10 h-10 rounded-xl bg-accent text-primary flex items-center justify-center shrink-0"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[22px]",
    "data-icon": "file-text"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", {
    className: "font-bold text-base text-foreground"
  }, "Previa do Conteudo Estruturado"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5"
  }, /*#__PURE__*/React.createElement("span", null, ragDocName), /*#__PURE__*/React.createElement("span", null, "-"), /*#__PURE__*/React.createElement("span", null, ragDocPages || 1, " ", ragDocPages === 1 ? 'pagina' : 'paginas'), ragDocTables > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", null, "-"), /*#__PURE__*/React.createElement("span", null, ragDocTables, " ", ragDocTables === 1 ? 'tabela' : 'tabelas')), /*#__PURE__*/React.createElement("span", null, "-"), /*#__PURE__*/React.createElement("span", null, ragDocText.length, " caracteres")))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setIsRagPreviewOpen(false),
    className: "p-2 rounded-full bg-primary text-primary-foreground hover:opacity-90 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "p-5 sm:p-6 flex-1 overflow-y-auto font-mono text-xs leading-relaxed text-foreground bg-muted whitespace-pre-wrap selection:bg-primary selection:text-primary-foreground border-y border-border"
  }, ragDocText), /*#__PURE__*/React.createElement("div", {
    className: "p-4 sm:p-5 border-t border-border flex items-center justify-between gap-3 bg-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "check-circle"
  }), /*#__PURE__*/React.createElement("span", null, "Contexto pronto para RAG e geracao pedagogica")), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      navigator.clipboard.writeText(ragDocText);
      showNotification('Texto copiado para a area de transferencia!');
    },
    className: "px-3.5 py-2 border border-border hover:bg-accent rounded-xl text-xs font-semibold text-foreground transition flex items-center gap-1.5 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "copy"
  }), /*#__PURE__*/React.createElement("span", null, "Copiar Texto")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsRagPreviewOpen(false),
    className: "px-4 py-2 bg-primary hover:brightness-110 text-primary-foreground rounded-xl text-xs font-bold shadow-xs hover:shadow transition cursor-pointer"
  }, "Fechar")))))), /*#__PURE__*/React.createElement(window.SkillDetailModal, {
    isModalOpen: isModalOpen,
    activeSkillModal: activeSkillModal,
    setIsModalOpen: setIsModalOpen,
    showNotification: showNotification,
    toggleBasket: toggleBasket,
    basket: basket,
    formatGradeLabel: window.formatGradeLabel || formatGradeLabel,
    cleanAndFormatSkillText: window.cleanAndFormatSkillText || cleanAndFormatSkillText
  }), /*#__PURE__*/React.createElement(window.SharePlanModal, {
    sharePlanModal: sharePlanModal,
    setSharePlanModal: setSharePlanModal,
    showNotification: showNotification
  }), compartilharPlan && window.CompartilharPlanoModal && /*#__PURE__*/React.createElement(window.CompartilharPlanoModal, {
    plan: compartilharPlan,
    onClose: () => setCompartilharPlan(null),
    showNotification: showNotification
  }), /*#__PURE__*/React.createElement(window.DeleteConfirmModal, {
    deleteConfirmPlan: deleteConfirmPlan,
    setDeleteConfirmPlan: setDeleteConfirmPlan,
    setSavedPlans: setSavedPlans,
    showNotification: showNotification
  }), /*#__PURE__*/React.createElement(window.BackupModal, {
    isBackupModalOpen: isBackupModalOpen,
    setIsBackupModalOpen: setIsBackupModalOpen,
    savedPlans: savedPlans,
    isProcessingBackup: isProcessingBackup,
    backupDragActive: backupDragActive,
    setBackupDragActive: setBackupDragActive,
    backupPreviewData: backupPreviewData,
    setBackupPreviewData: setBackupPreviewData,
    backupImportFile: backupImportFile,
    setBackupImportFile: setBackupImportFile,
    backupError: backupError,
    setBackupError: setBackupError,
    backupImportMode: backupImportMode,
    setBackupImportMode: setBackupImportMode,
    handleExportBackupJSON: handleExportBackupJSON,
    handleFileSelection: handleFileSelection,
    handleImportBackupJSON: handleImportBackupJSON
  }), /*#__PURE__*/React.createElement(window.AiSettingsModal, {
    isAiSettingsModalOpen: isAiSettingsModalOpen,
    setIsAiSettingsModalOpen: setIsAiSettingsModalOpen,
    aiSettings: aiSettings,
    setAiSettings: setAiSettings,
    showNotification: showNotification,
    authUser: authUser,
    onLoginClick: () => abrirConta('entrar'),
    onLogout: handleLogout,
    onTestChromeAI: runChromeAiTest,
    chromeAiStatus: chromeAiStatus,
    isTestingAi: isTestingAi,
    aiTestResult: aiTestResult,
    onRefreshChromeAi: refreshChromeAiStatus
  }), window.ManualModal && /*#__PURE__*/React.createElement(window.ManualModal, {
    isOpen: isManualOpen,
    onClose: () => setIsManualOpen(false)
  }), window.PerfilModal && /*#__PURE__*/React.createElement(window.PerfilModal, {
    isOpen: isPerfilModalOpen,
    onClose: () => setIsPerfilModalOpen(false),
    usuario: authUsuario,
    syncEstado: authUsuario ? syncEstado : null,
    onTrocarSenha: () => {
      setIsPerfilModalOpen(false);
      abrirConta('recuperar', authUsuario ? authUsuario.email : '');
    },
    onLogout: () => {
      setIsPerfilModalOpen(false);
      handleLogout();
    },
    onExportarDados: handleExportarMeusDados,
    onExcluirConta: async senha => {
      await window.DocenteConta.excluirConta(senha);
      setIsPerfilModalOpen(false);
      handleLogout();
      showNotification('Conta excluída.');
    }
  }), /*#__PURE__*/React.createElement(window.LoginModal, {
    isLoginModalOpen: isLoginModalOpen,
    setIsLoginModalOpen: setIsLoginModalOpen,
    telaInicial: loginTelaInicial,
    emailInicial: loginEmailInicial,
    onLoginSuccess: u => {
      setAuthUser(u ? u.nome || u.email || '' : '');
      setAuthUsuario(u || null);
    },
    showNotification: showNotification
  }), /*#__PURE__*/React.createElement(window.EditFieldModal, {
    editFieldModal: editFieldModal,
    setEditFieldModal: setEditFieldModal,
    aiRefineModal: aiRefineModal,
    setAiRefineModal: setAiRefineModal,
    aiRefineInstruction: aiRefineInstruction,
    setAiRefineInstruction: setAiRefineInstruction,
    isAiRefining: isAiRefining,
    handleAiRefineField: handleAiRefineField,
    handleSaveFieldModal: handleSaveFieldModal
  }), /*#__PURE__*/React.createElement(window.SupportMaterialModal, {
    isOpen: isSupportOpen,
    supportMaterial: supportMaterial,
    supportPreset: supportPreset,
    plan: activePlanView,
    loading: supportLoadingId === (supportPreset && supportPreset.id),
    onClose: () => setIsSupportOpen(false),
    onCopy: m => copySupportMaterial(m, showNotification),
    onOpenDocs: () => {
      const presetCfg = supportPreset ? SUPPORT_PRESETS[supportPreset.id] : null;
      const preset = supportPreset ? {
        id: supportPreset.id,
        label: presetCfg && presetCfg.label || 'Material de apoio'
      } : null;
      window.openSupportMaterialInGoogleDocs(supportMaterial, preset, activePlanView);
    },
    onRegenerate: () => {
      // P3 — nunca cair num preset "default": isso regeraria OUTRO tipo e
      // sobrescreveria o material errado. Sem preset aberto, avisa.
      if (!supportPreset || !supportPreset.id) {
        showNotification('Abra um material de apoio para gerar novamente.');
        return;
      }
      handleGenerateSupportMaterial(supportPreset.id);
    },
    onDownloadDocx: () => {
      runSupportDocxExport({
        material: supportMaterial,
        preset: supportPreset,
        plan: activePlanView,
        notify: showNotification,
        doFetch: checkedFetch
      });
    }
  }), docsExport && window.DocsExportModal ? /*#__PURE__*/React.createElement(window.DocsExportModal, {
    aberto: true,
    html: docsExport.html,
    texto: docsExport.texto,
    titulo: docsExport.titulo,
    copiado: docsExport.copiado,
    abaAberta: docsExport.abaAberta,
    formato: docsExport.formato,
    motivo: docsExport.motivo,
    onDownloadDocx: docsExport.onDownloadDocx || undefined,
    onClose: () => setDocsExport(null)
  }) : null, /*#__PURE__*/React.createElement(window.MobileNav, {
    currentView: currentView,
    setCurrentView: setCurrentView,
    savedPlans: savedPlans,
    authPapel: authUsuario ? authUsuario.papel : ''
  }));
}

// Renderizar React (guard: sem #root — ex.: jsdom/Jest — o App não é montado)
const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(/*#__PURE__*/React.createElement(App, null));
}
