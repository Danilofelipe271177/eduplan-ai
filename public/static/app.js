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
function App() {
  // Views: 'explorer' | 'novo_plano' (fluxo interno) | 'lesson_plan' (fluxo interno) | 'saved_plans' | 'edit_plan' (fluxo interno) | 'second_brain'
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

  // === Autenticação JWT (rotas de IA/export) ===
  const [authUser, setAuthUser] = useState(() => window.EduAuth ? window.EduAuth.getUser() : '');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);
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
    bloom_level: 'compreender'
  });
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
  const [totalSkills, setTotalSkills] = useState(1739);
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
    apenas_foco: false,
    apenas_computacao: false,
    apenas_rn_comp: false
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

  // Inicializacao assincrona do IndexedDB para Planos
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const dbPlans = await EduPlanDB.getAll('plans');
        if (!isMounted) return;
        const validDbPlans = (dbPlans || []).filter(p => !isDeleted(p.id));
        if (validDbPlans.length > 0) {
          const dbIds = new Set(validDbPlans.map(p => p.id));
          const missingDefaults = INITIAL_RECENT_PLANS.filter(p => !dbIds.has(p.id) && !isDeleted(p.id));
          const finalPlans = [...missingDefaults, ...validDbPlans].filter(p => !isDeleted(p.id));
          setSavedPlans(finalPlans);
          EduPlanDB.putBulk('plans', finalPlans);
        } else {
          EduPlanDB.putBulk('plans', savedPlans);
        }
      } catch (err) {
        console.warn('[EduPlanDB] Erro ao sincronizar planos com IndexedDB:', err);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  // Persistencia continua no IndexedDB e LocalStorage para Planos
  useEffect(() => {
    try {
      EduPlanDB.putBulk('plans', savedPlans);
      localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(savedPlans));
    } catch (e) {}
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

  // Inicializacao assincrona do IndexedDB para Segundo Cerebro
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const dbClasses = await EduPlanDB.getAll('classes');
        if (!isMounted) return;
        if (dbClasses && Array.isArray(dbClasses) && dbClasses.length > 0) {
          setClassesList(dbClasses);
        } else {
          EduPlanDB.putBulk('classes', classesList);
        }
        const dbJournals = await EduPlanDB.getAll('journal_entries');
        if (!isMounted) return;
        if (dbJournals && Array.isArray(dbJournals) && dbJournals.length > 0) {
          setJournalEntries(dbJournals);
        } else {
          EduPlanDB.putBulk('journal_entries', journalEntries);
        }
      } catch (err) {
        console.warn('[EduPlanDB] Erro ao carregar Segundo Cerebro do IndexedDB:', err);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  // Persistencia continua Segundo Cerebro
  useEffect(() => {
    try {
      EduPlanDB.putBulk('classes', classesList);
      localStorage.setItem('eduplan_classes_v1', JSON.stringify(classesList));
    } catch (e) {}
  }, [classesList]);
  useEffect(() => {
    try {
      EduPlanDB.putBulk('journal_entries', journalEntries);
      localStorage.setItem('eduplan_journal_entries', JSON.stringify(journalEntries));
    } catch (e) {}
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
        bloom_level: 'compreender'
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
    }
  }, [currentView]);

  // Carregar Catalogo Completo de Habilidades (BNCC + Computacao + Diretrizes RN)
  useEffect(() => {
    fetch('./static/bncc_all_skills.json?v=3.33').then(res => {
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
        let focoCount = 0;
        data.forEach(item => {
          if (item.etapa) etapasSet.add(item.etapa);
          if (item.componente) compSet.add(item.componente);
          if (item.ano_faixa) anosSet.add(item.ano_faixa);
          if (Array.isArray(item.anos)) item.anos.forEach(a => anosSet.add(a));
          if (item.em_foco) focoCount++;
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
          em_foco: focoCount
        });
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
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isDiretrizRN = item.tag === 'Diretrizes do RN' || cod.startsWith('RN-COMP') || cod.endsWith('RN');
          const isComp = !isDiretrizRN && (norm(item.componente) === 'computacao' || cod.includes('CO'));
          return !isDiretrizRN && !isComp;
        });
      }
      if (filters.apenas_foco) {
        res = res.filter(item => {
          if (item.em_foco !== true) return false;
          const cod = item.codigo || '';
          const isDiretrizRN = item.tag === 'Diretrizes do RN' || cod.endsWith('RN') || cod.startsWith('RN-');
          return !isDiretrizRN;
        });
      }
      if (filters.apenas_computacao) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isRNExclusivo = cod.endsWith('RN') || cod.startsWith('RN-');
          return !isRNExclusivo && (cod.includes('CO') || norm(item.componente) === 'computacao' || norm(item.tag) === 'bncc computacao');
        });
      }
      if (filters.apenas_rn_comp) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          return item.diretriz_rn === true || item.tag === 'Diretrizes do RN' || cod.endsWith('RN') || cod.startsWith('RN-COMP') || cod.startsWith('RNLG');
        });
      }
      const queryTrim = (filters.q || '').trim();
      if (queryTrim) {
        const scoredItems = [];
        for (const item of res) {
          const semRes = window.calculateSemanticSimilarity(queryTrim, item);
          if (semRes.isMatch) {
            scoredItems.push({
              ...item,
              semantic_score: semRes.score,
              semanticMatch: semRes.percent
            });
          }
        }
        if (scoredItems.length > 0) {
          scoredItems.sort((a, b) => {
            if (b.semantic_score !== a.semantic_score) return b.semantic_score - a.semantic_score;
            return (a.codigo || '').localeCompare(b.codigo || '');
          });
          res = scoredItems;
        } else {
          const queryNorm = norm(queryTrim);
          res = res.filter(item => {
            return window.fuzzyMatchCodigo(queryTrim, item.codigo || '') || norm(item.habilidade).includes(queryNorm) || norm(item.componente).includes(queryNorm) || norm(item.unidade_tematica).includes(queryNorm) || norm(item.objeto_conhecimento).includes(queryNorm) || norm(item.eixo).includes(queryNorm) || norm(item.campo_experiencia).includes(queryNorm);
          }).map(item => ({
            ...item,
            semantic_score: 0.65,
            semanticMatch: 65
          }));
        }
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
      const pageSize = 18;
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
        apenas_foco: filters.apenas_foco,
        apenas_computacao: filters.apenas_computacao,
        apenas_rn_comp: filters.apenas_rn_comp,
        page: currentPage,
        page_size: 18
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
    if (window.EduAuth) window.EduAuth.logout();
    setAuthUser('');
    showNotification('Sessão encerrada.');
  };
  useEffect(() => {
    let cancelled = false;
    if (window.EduAuth) {
      window.EduAuth.config().then(cfg => {
        if (!cancelled) setLoginRequired(!!cfg.login_required);
      });
    }
    const onUnauthorized = () => {
      setIsLoginModalOpen(true);
      showNotification('Entre para usar os recursos de IA.');
    };
    window.addEventListener('eduplan:unauthorized', onUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener('eduplan:unauthorized', onUnauthorized);
    };
  }, []);
  const getEduPlanFactory = async () => {
    try {
      const chrome = window.ChromeAI;
      // 1) Só devolve factory se o Gemini Nano estiver realmente disponível.
      if (chrome && typeof chrome.detectCapabilities === 'function') {
        const caps = await chrome.detectCapabilities();
        const ready = !!(caps && caps.supported && caps.prompt && caps.prompt.availability === 'available');
        if (!ready) return null;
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
    showNotification(`Processando e extraindo ${file.name}...`);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await checkedFetch('/api/ai/upload-context', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.doc_id || data.text || data.markdown) {
        setRagDocId(data.doc_id || 'doc_' + Date.now());
        setRagDocName(data.filename || file.name);
        const extracted = data.markdown || data.text || '';
        setRagDocText(extracted);
        const pagesCount = Number(data.pages || data.page_count || data.num_pages || data.total_pages || 1);
        let tablesCount = 0;
        if (typeof data.tables_count === 'number') {
          tablesCount = data.tables_count;
        } else if (Array.isArray(data.tables)) {
          tablesCount = data.tables.length;
        } else {
          const tableMatches = extracted.match(/\|[^\n]+\|\r?\n\|[-:\s|]+\|/g);
          tablesCount = tableMatches ? tableMatches.length : 0;
        }
        setRagDocPages(pagesCount);
        setRagDocTables(tablesCount);
        const tablesMsg = tablesCount > 0 ? ` - ${tablesCount} tabela${tablesCount > 1 ? 's' : ''}` : '';
        showNotification(`${data.filename || file.name} (${pagesCount} pag${pagesCount > 1 ? 's' : ''}${tablesMsg}) integrado ao RAG!`);
      } else {
        showNotification('Nao foi possivel extrair o texto do arquivo.');
      }
    } catch (err) {
      console.error(err);
      showNotification('Erro ao processar arquivo.');
    } finally {
      setIsUploadingRag(false);
      if (e.target) e.target.value = '';
    }
  };
  const handleRemoveRagDoc = () => {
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
        document_id: ragDocId || null,
        document_text: ragDocText || null,
        filename: ragDocName || null,
        provider: aiSettings.provider || 'auto',
        bloom_level: novoPlanoForm.bloom_level || 'compreender',
        bloom_label: bloomLabel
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
    setGeneratingStep('Sintetizando plano pedagogico com Inteligencia Artificial...');
    let planData = null;
    let usedEngine = 'Google Gemini Cloud';
    let generatedByFactory = false;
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
        custom_instructions: `Tema: ${novoPlanoForm.tema}. Recursos: ${novoPlanoForm.recursos}. Nível da Taxonomia de Bloom escolhido pelo usuário: ${bloomLabel}. Todas as atividades, objetivos e avaliação devem priorizar esse nível cognitivo.`,
        classroom_description: turmaDescricao,
        curated_objectives: sugestedObjectives,
        document_id: ragDocId || null,
        document_text: ragDocText || null,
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
          planData = data.plan || {};
          if (data.ai_engine) {
            usedEngine = data.ai_engine.includes('gemini') ? 'Google Gemini Cloud' : data.ai_engine.includes('groq') ? 'Groq Cloud' : data.ai_engine.includes('ollama') ? 'Ollama Local' : 'Motor Especialista BNCC';
          }
        } else {
          throw new Error("Erro na resposta do servidor.");
        }
      }
    } catch (serverErr) {
      console.warn('Erro na geração pelo servidor, ativando plano pedagogico local:', serverErr);
      planData = {};
    }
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
            descricao: found?.habilidade || found?.descricao || `Desenvolver competencias curriculares essenciais associadas ao codigo ${code}.`
          };
        }),
        recursos_digitais: recursosDigitais
      };
      setSavedPlans(prev => [newPlanObj, ...prev]);
      setActivePlanView(newPlanObj);
      setCurrentView('lesson_plan');
      showNotification(`Plano gerado com sucesso via ${usedEngine}!`);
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
      })).filter(p => !isDeleted(p.id));
      let finalPlans = [];
      let addedCount = 0;
      let updatedCount = 0;
      if (mode === 'replace') {
        // Clear IndexedDB plans store before replacing, para evitar IDs órfãos
        try {
          await EduPlanDB.clear('plans');
        } catch (_) {}
        finalPlans = validPlans;
        addedCount = validPlans.length;
        try {
          localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(finalPlans));
        } catch (e) {}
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
          mapa_foco: data.mapa_foco && data.mapa_foco.objetivos_aprendizagem ? data.mapa_foco : prev?.mapa_foco || local?.mapa_foco || data.mapa_foco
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
  const SUPPORT_PRESETS = {
    dever_casa: {
      label: 'Dever de casa',
      icon: 'home_work',
      material_type: 'exercises',
      num_questions: 5,
      num_options: 4,
      custom_prompt: 'Crie uma atividade de dever de casa que ajude a absorver o conteúdo desta aula, com orientações claras para o estudante fazer em casa e critérios de conclusão.'
    },
    mais_opcoes: {
      label: 'Mais opções',
      icon: 'diversity_3',
      material_type: 'lesson_plan',
      custom_prompt: 'Inclua mais opções para os estudantes (diferenciação, DUA e AEE): varie níveis de dificuldade, formatos de registro e agrupamentos para a mesma aula.'
    },
    avaliacoes_formativas: {
      label: 'Avaliações formativas',
      icon: 'quiz',
      material_type: 'lesson_plan',
      custom_prompt: 'Desenvolva avaliações formativas (por exemplo, atividades de conclusão, enquetes rápidas) para cada atividade deste plano, com tempo estimado e critério de êxito.'
    },
    ganchos: {
      label: 'Mais ganchos',
      icon: 'bolt',
      material_type: 'lesson_plan',
      custom_prompt: 'Criar mais ganchos: aberturas engajadoras de 5 a 10 minutos (pergunta disparadora, curiosidade, desafio ou conexão com o cotidiano) para cada momento desta aula.'
    },
    teste_10x5: {
      label: 'Teste 10x5',
      icon: 'assignment',
      material_type: 'exercises',
      num_questions: 10,
      num_options: 5,
      custom_prompt: 'Crie um teste com 10 perguntas, cada pergunta com 5 alternativas (A a E), apenas uma correta, com gabarito comentado ao final.'
    }
  };
  const buildSupportPayload = (presetId, plan) => {
    const preset = SUPPORT_PRESETS[presetId];
    const p = plan || activePlanView || {};
    const habilidades = Array.isArray(p.habilidades) ? p.habilidades : [];
    const bncc_code = habilidades[0] && habilidades[0].codigo || '';
    const contextParts = [`Tema: ${p.tema || ''}`, `Série: ${p.serie || ''}`, `Componente: ${p.disciplina || ''}`, `Duração: ${p.duracao || ''}`, `Metodologia: ${p.metodologia || ''}`, `Habilidades: ${habilidades.map(h => `${h.codigo}: ${h.descricao || ''}`).join(' | ').slice(0, 1200)}`, `Visão geral: ${String(p.visao_geral || '').slice(0, 800)}`, `Atividades: ${Array.isArray(p.atividades) ? p.atividades.map((a, i) => `${i + 1}. ${a.titulo || ''} — ${String(a.descricao || a.visao_geral || '').slice(0, 300)}`).join(' | ').slice(0, 1500) : ''}`];
    return {
      material_type: preset.material_type || 'exercises',
      theme: p.tema || '',
      education_level: p.serie || '',
      bncc_code,
      tone: 'neutro',
      bloom_level: p.bloom_level || 'compreender',
      num_questions: preset.num_questions || 5,
      num_slides: 6,
      num_options: preset.num_options || 4,
      custom_prompt: preset.custom_prompt || '',
      duration: typeof p.duracao === 'string' ? p.duracao : '1 Aula (50 min)',
      methodology: typeof p.metodologia === 'string' ? p.metodologia.split('(')[0].trim() : 'Investigativa',
      rag_context: contextParts.join('\n').slice(0, 4000),
      // Materiais de apoio: SEMPRE Gemini Nano (navegador). Nunca cloud/local.
      provider: 'chrome'
    };
  };
  const handleGenerateSupportMaterial = async (presetId, planOverride) => {
    const preset = SUPPORT_PRESETS[presetId];
    if (!preset) return;
    const plan = planOverride || activePlanView;
    if (!plan) {
      showNotification('Gere um plano antes de criar materiais de apoio.');
      return;
    }
    setSupportLoadingId(presetId);
    setSupportPreset({
      id: presetId,
      ...preset
    });
    try {
      const payload = buildSupportPayload(presetId, plan);
      const factory = await getEduPlanFactory();
      // Materiais de apoio: SEMPRE Gemini Nano — sem fallback para backend/cloud/local.
      if (!factory || typeof factory.generateSupportMaterial !== 'function') {
        console.warn('[support-material] Gemini Nano indisponível.');
        return;
      }
      const data = await factory.generateSupportMaterial(payload);
      if (data && data.status === 'success') {
        setSupportMaterial(data);
        setIsSupportOpen(true);
        showNotification(`Material "${preset.label}" gerado via ${data.ai_engine || 'Gemini Nano'}!`);
      }
    } catch (err) {
      // Falha silenciosa: Gemini Nano é o único provedor; sem fallback para backend.
      // Sem toast de erro — LessonPlan já exibe dica inline via supportAiMessage.
      console.warn('[support-material] Gemini Nano indisponível ou falhou:', err);
    } finally {
      setSupportLoadingId(null);
    }
  };
  const handleOpenEditPlan = planToEdit => {
    const plan = planToEdit || activePlanView;
    if (!plan) return;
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
        metodologia: editPlanData?.metodologia || ''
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

  return /*#__PURE__*/React.createElement("div", {
    className: "flex min-h-screen bg-background text-on-surface w-full max-w-full min-w-0 overflow-x-hidden"
  }, /*#__PURE__*/React.createElement(window.Toast, {
    toastMessage: toastMessage
  }), /*#__PURE__*/React.createElement(window.Sidebar, {
    currentView: currentView,
    setCurrentView: setCurrentView,
    savedPlans: savedPlans,
    isDarkMode: isDarkMode,
    setIsDarkMode: setIsDarkMode,
    setIsAiSettingsModalOpen: setIsAiSettingsModalOpen,
    authUser: authUser,
    onLoginClick: () => setIsLoginModalOpen(true),
    onLogout: handleLogout,
    chromeAiStatus: chromeAiStatus,
    aiProvider: aiSettings.provider || 'auto',
    aiEnginePhase: aiEnginePhase
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 flex flex-col min-h-screen w-full min-w-0 max-w-full overflow-x-hidden md:ml-64 pb-36 md:pb-8"
  }, /*#__PURE__*/React.createElement("header", {
    className: "md:hidden sticky top-0 z-40 px-3.5 py-2.5 bg-background border-b border-border flex items-center justify-between shadow-xs"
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
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${isOnline ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'}`
  }, /*#__PURE__*/React.createElement("span", {
    className: `w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#00b87a]' : 'bg-amber-500'}`
  }), /*#__PURE__*/React.createElement("span", null, isOnline ? 'Online' : 'Offline')), canInstallPWA && /*#__PURE__*/React.createElement("button", {
    onClick: handleTriggerPWAInstall,
    className: "px-2.5 py-1 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1 shadow-xs active:scale-95 transition"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[13px]"
  }, "install_mobile"), /*#__PURE__*/React.createElement("span", null, "Instalar")), /*#__PURE__*/React.createElement("button", {
    onClick: () => authUser ? handleLogout() : setIsLoginModalOpen(true),
    title: authUser ? 'Sair de ' + authUser : 'Entrar',
    "aria-label": authUser ? 'Sair de ' + authUser : 'Entrar',
    className: `p-2 rounded-full transition-colors cursor-pointer ${authUser ? 'text-foreground hover:bg-muted' : 'text-muted-foreground hover:bg-muted'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[20px]",
    style: {
      fontVariationSettings: authUser ? "'FILL' 1" : "'FILL' 0"
    }
  }, "account_circle")), /*#__PURE__*/React.createElement(window.ThemeToggle, {
    isDarkMode: isDarkMode,
    onToggle: () => setIsDarkMode(prev => !prev),
    showLabel: false
  }))), currentView === 'novo_plano' && /*#__PURE__*/React.createElement(window.NovoPlano, {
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
    allLocalSkills: allLocalSkills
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
    supportLoadingId: supportLoadingId,
    supportAiReady: geminiNanoReady,
    supportAiMessage: geminiNanoMessage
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
    showNotification: showNotification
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
    openSkillDetail: openSkillDetail,
    formatGradeLabel: window.formatGradeLabel || formatGradeLabel,
    cleanAndFormatSkillText: window.cleanAndFormatSkillText || cleanAndFormatSkillText,
    filterOptions: filterOptions,
    activeQuickChip: activeQuickChip,
    setActiveQuickChip: setActiveQuickChip,
    QUICK_PEDAGOGICAL_SUGGESTIONS: window.QUICK_PEDAGOGICAL_SUGGESTIONS || QUICK_PEDAGOGICAL_SUGGESTIONS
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
    setIsBackupModalOpen: setIsBackupModalOpen,
    exportPlanToA4PDF: exportPlanToA4PDF,
    getSubjectColors: window.getSubjectColors || getSubjectColors
  })), isRagPreviewOpen && ragDocText && /*#__PURE__*/React.createElement("div", {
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
    className: "material-symbols-outlined text-[22px]"
  }, "description")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", {
    className: "font-bold text-base text-foreground"
  }, "Previa do Conteudo Estruturado"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5"
  }, /*#__PURE__*/React.createElement("span", null, ragDocName), /*#__PURE__*/React.createElement("span", null, "-"), /*#__PURE__*/React.createElement("span", null, ragDocPages || 1, " ", ragDocPages === 1 ? 'pagina' : 'paginas'), ragDocTables > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", null, "-"), /*#__PURE__*/React.createElement("span", null, ragDocTables, " ", ragDocTables === 1 ? 'tabela' : 'tabelas')), /*#__PURE__*/React.createElement("span", null, "-"), /*#__PURE__*/React.createElement("span", null, ragDocText.length, " caracteres")))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setIsRagPreviewOpen(false),
    className: "p-2 rounded-full bg-primary text-primary-foreground hover:opacity-90 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined"
  }, "close"))), /*#__PURE__*/React.createElement("div", {
    className: "p-5 sm:p-6 flex-1 overflow-y-auto font-mono text-xs leading-relaxed text-foreground bg-muted whitespace-pre-wrap selection:bg-primary selection:text-primary-foreground border-y border-border"
  }, ragDocText), /*#__PURE__*/React.createElement("div", {
    className: "p-4 sm:p-5 border-t border-border flex items-center justify-between gap-3 bg-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "check_circle"), /*#__PURE__*/React.createElement("span", null, "Contexto pronto para RAG e geracao pedagogica")), /*#__PURE__*/React.createElement("div", {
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
    className: "material-symbols-outlined text-[16px]"
  }, "content_copy"), /*#__PURE__*/React.createElement("span", null, "Copiar Texto")), /*#__PURE__*/React.createElement("button", {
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
    loginRequired: loginRequired,
    onLoginClick: () => setIsLoginModalOpen(true),
    onLogout: handleLogout,
    onTestChromeAI: runChromeAiTest,
    chromeAiStatus: chromeAiStatus,
    isTestingAi: isTestingAi,
    aiTestResult: aiTestResult,
    onRefreshChromeAi: refreshChromeAiStatus
  }), /*#__PURE__*/React.createElement(window.LoginModal, {
    isLoginModalOpen: isLoginModalOpen,
    setIsLoginModalOpen: setIsLoginModalOpen,
    onLoginSuccess: u => setAuthUser(u),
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
  }), isSupportOpen && supportMaterial && /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => setIsSupportOpen(false),
    size: "lg",
    labelledBy: "support-material-title"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-5 sm:p-6 flex flex-col max-h-[85vh]"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-start justify-between gap-3 mb-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", {
    id: "support-material-title",
    className: "font-bold text-base text-foreground"
  }, supportPreset ? supportPreset.label : 'Material de apoio', " \u2014 ", supportMaterial.title || activePlanView?.tema || ''), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-0.5"
  }, "Gerado a partir do plano ativo", supportMaterial.ai_engine ? ` • Motor: ${supportMaterial.ai_engine}` : '')), /*#__PURE__*/React.createElement("button", {
    onClick: () => setIsSupportOpen(false),
    "aria-label": "Fechar",
    className: "min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer shrink-0"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[20px]"
  }, "close"))), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 overflow-y-auto border border-border rounded-xl bg-muted p-4 text-sm text-foreground space-y-4"
  }, Array.isArray(supportMaterial.questions) && supportMaterial.questions.length > 0 ? /*#__PURE__*/React.createElement("ol", {
    className: "space-y-4 list-decimal list-inside"
  }, supportMaterial.questions.map((q, qi) => /*#__PURE__*/React.createElement("li", {
    key: qi,
    className: "bg-card border border-border rounded-xl p-3"
  }, /*#__PURE__*/React.createElement("p", {
    className: "font-semibold mb-2"
  }, qi + 1, ". ", q.statement), /*#__PURE__*/React.createElement("ul", {
    className: "space-y-1 ml-4 list-[upper-alpha]"
  }, (q.options || []).map((opt, oi) => /*#__PURE__*/React.createElement("li", {
    key: oi,
    className: "text-[13px]"
  }, /*#__PURE__*/React.createElement("strong", null, String.fromCharCode(65 + oi), ")"), " ", String(opt).replace(/^[A-E]\)\s*|^Alternativa [A-E]\s*[—–-]\s*/i, '')))), q.explanation && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-2 italic"
  }, "Coment\xE1rio: ", q.explanation)))) : null, Array.isArray(supportMaterial.answer_key) && supportMaterial.answer_key.length > 0 ? /*#__PURE__*/React.createElement("div", {
    className: "bg-card border border-border rounded-xl p-3"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "font-bold text-sm mb-2"
  }, "Gabarito"), /*#__PURE__*/React.createElement("ul", {
    className: "space-y-1 text-[13px]"
  }, supportMaterial.answer_key.map((g, gi) => /*#__PURE__*/React.createElement("li", {
    key: gi
  }, /*#__PURE__*/React.createElement("strong", null, g.number || gi + 1, "."), " ", typeof g.answer === 'string' ? g.answer.slice(0, 160) : JSON.stringify(g.answer), g.comment ? /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground"
  }, " \u2014 ", String(g.comment).slice(0, 200)) : null)))) : null, supportMaterial.objective && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h4", {
    className: "font-bold text-sm mb-1"
  }, "Objetivo"), /*#__PURE__*/React.createElement("p", {
    className: "text-[13px]"
  }, supportMaterial.objective)), Array.isArray(supportMaterial.timeline) && supportMaterial.timeline.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "space-y-2"
  }, supportMaterial.timeline.map((t, ti) => /*#__PURE__*/React.createElement("div", {
    key: ti,
    className: "bg-card border border-border rounded-xl p-3 text-[13px]"
  }, /*#__PURE__*/React.createElement("p", {
    className: "font-bold"
  }, t.time || `Momento ${ti + 1}`), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Professor:"), " ", t.teacher_action), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Estudante:"), " ", t.student_activity)))), supportMaterial.formative_eval && /*#__PURE__*/React.createElement("div", {
    className: "bg-card border border-border rounded-xl p-3 text-[13px]"
  }, /*#__PURE__*/React.createElement("strong", null, "Avalia\xE7\xE3o formativa:"), " ", supportMaterial.formative_eval), supportMaterial.overview && /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] whitespace-pre-line"
  }, supportMaterial.overview), !supportMaterial.questions && !supportMaterial.timeline && !supportMaterial.overview && /*#__PURE__*/React.createElement("pre", {
    className: "text-xs whitespace-pre-wrap font-mono"
  }, JSON.stringify(supportMaterial, null, 2).slice(0, 6000))), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap items-center justify-end gap-2 mt-4"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      try {
        const parts = [];
        if (supportMaterial.title) parts.push(supportMaterial.title);
        (supportMaterial.questions || []).forEach((q, i) => {
          parts.push(`${i + 1}. ${q.statement}`);
          (q.options || []).forEach((o, j) => parts.push(`   ${String.fromCharCode(65 + j)}) ${o}`));
        });
        if (Array.isArray(supportMaterial.answer_key)) {
          parts.push('GABARITO:');
          supportMaterial.answer_key.forEach(g => parts.push(`${g.number}: ${typeof g.answer === 'string' ? g.answer.slice(0, 200) : ''}`));
        }
        if (supportMaterial.objective) parts.push(`Objetivo: ${supportMaterial.objective}`);
        if (supportMaterial.formative_eval) parts.push(`Avaliação formativa: ${supportMaterial.formative_eval}`);
        navigator.clipboard.writeText(parts.join('\n'));
        showNotification('Material copiado!');
      } catch (e) {
        showNotification('Não foi possível copiar.');
      }
    },
    className: "px-3.5 py-2 border border-border hover:bg-accent rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer min-h-[44px]"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "content_copy"), /*#__PURE__*/React.createElement("span", null, "Copiar")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: async () => {
      try {
        showNotification('Gerando DOCX do material...');
        const typeMap = {
          exercises: 'exercises',
          lesson_plan: 'lesson_script',
          summary: 'summary',
          lesson_script: 'lesson_script',
          presentation: 'presentation'
        };
        const materialType = typeMap[supportMaterial.type || 'exercises'] || 'exercises';
        const resp = await checkedFetch('/api/export/material-docx', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            material_type: materialType,
            material_data: supportMaterial
          })
        });
        if (!resp.ok) throw new Error(`status ${resp.status}`);
        const blob = await resp.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `material-${supportPreset ? supportPreset.id : 'apoio'}.docx`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        showNotification('Download concluído!');
      } catch (e) {
        showNotification('Falha ao exportar DOCX.');
      }
    },
    className: "px-3.5 py-2 bg-primary text-primary-foreground hover:brightness-110 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer min-h-[44px]"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "download"), /*#__PURE__*/React.createElement("span", null, "Baixar DOCX")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsSupportOpen(false),
    className: "px-4 py-2 border border-border rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
  }, "Fechar")))), /*#__PURE__*/React.createElement(window.MobileNav, {
    currentView: currentView,
    setCurrentView: setCurrentView,
    savedPlans: savedPlans
  }));
}

// Renderizar React
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(/*#__PURE__*/React.createElement(App, null));
