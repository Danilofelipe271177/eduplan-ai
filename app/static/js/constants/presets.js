window.DURATION_PRESETS = [
  {
    minutos: 50,
    aulas: '1 Aula Padrão',
    tipo: '50 min',
    emoji: '⚡',
    icon: 'timer_10',
    descricao: 'Introdução contextual + Atividade prática direta',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
  },
  {
    minutos: 100,
    aulas: '2 Aulas Geminadas',
    tipo: '100 min',
    emoji: '⏱️',
    icon: 'schedule',
    descricao: 'Investigação aprofundada + Produção em grupo e síntese',
    color: 'text-primary bg-accent border-primary/30'
  },
  {
    minutos: 150,
    aulas: '3 Aulas Integradas',
    tipo: '150 min',
    emoji: '🚀',
    icon: 'hourglass_top',
    descricao: 'Desenvolvimento de projetos, criação maker e prototipagem',
    color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800'
  },
  {
    minutos: 200,
    aulas: '4 Aulas / Oficina',
    tipo: '200 min',
    emoji: '🛠️',
    icon: 'handyman',
    descricao: 'Sequência didática ampliada, workshops e projetos transversais',
    color: 'text-[#e0245e] bg-[#e0245e]/10 border-[#e0245e]/30'
  }
];

window.MACRO_ABORDAGENS = [  {
    id: 'investigativa',
    emoji: '🔎',
    icon: 'travel_explore',
    nome: 'Investigativa',
    exemplos: 'Investigação, descoberta, experimentação',
    descricao: 'Investigação científica, descoberta guiada, experimentação e formulação de hipóteses.',
    color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800'
  },
  {
    id: 'problematizadora',
    emoji: '🧩',
    icon: 'extension',
    nome: 'Problematizadora',
    exemplos: 'PBL, situações-problema, estudos de caso',
    descricao: 'PBL (Problem-Based Learning), situações-problema reais e estudos de caso contextualizados.',
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
  },
  {
    id: 'ativa',
    emoji: '🚀',
    icon: 'rocket_launch',
    nome: 'Ativa',
    exemplos: 'Sala invertida, rotação, aprendizagem entre pares',
    descricao: 'Sala de aula invertida, rotação por estações de aprendizagem e peer instruction.',
    color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
  },
  {
    id: 'gamificada',
    emoji: '🎮',
    icon: 'sports_esports',
    nome: 'Gamificada',
    exemplos: 'Gamificação, desafios, missões',
    descricao: 'Mecânicas de jogos pedagógicos, narrativas imersivas, missões e desafios progressivos.',
    color: 'text-[#e0245e] bg-[#e0245e]/10 border-[#e0245e]/30'
  },
  {
    id: 'maker',
    emoji: '🔨',
    icon: 'handyman',
    nome: 'Maker',
    exemplos: 'Prototipagem, construção, programação',
    descricao: 'Cultura Maker, prototipagem manual e digital, construção de artefatos e programação.',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
  },
  {
    id: 'colaborativa',
    emoji: '🤝',
    icon: 'groups',
    nome: 'Colaborativa',
    exemplos: 'Jigsaw, peer instruction, trabalho em equipe',
    descricao: 'Aprendizagem colaborativa, método Jigsaw e resolução cooperativa em equipes estruturadas.',
    color: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800'
  },
  {
    id: 'hibrida_digital',
    emoji: '🌐',
    icon: 'language',
    nome: 'Híbrida e Digital',
    exemplos: 'Ensino híbrido, multimodal, tecnologias digitais',
    descricao: 'Ensino híbrido integrado, percursos multimodais e recursos tecnológicos interativos.',
    color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
  },
  {
    id: 'inclusiva_personalizada',
    emoji: '♿',
    icon: 'accessible_forward',
    nome: 'Inclusiva e Personalizada',
    exemplos: 'DUA, diferenciação, trilhas personalizadas',
    descricao: 'DUA (Desenho Universal para a Aprendizagem), diferenciação pedagógica e trilhas personalizadas.',
    color: 'text-primary bg-accent border-primary/30'
  }
];

// Seis Níveis da Taxonomia de Bloom (Revisão Anderson & Krathwohl, 2001)
window.BLOOM_LEVELS = [
  {
    id: 'lembrar',
    nivel: 1,
    emoji: '🧠',
    icon: 'lightbulb',
    nome: 'Lembrar',
    exemplos: 'Recordar, listar, nomear, reconhecer',
    descricao: 'Recuperar conhecimentos e fatos da memória. Verbos: listar, nomear, identificar, reconhecer, recordar.',
    verbos: 'listar, nomear, identificar, reconhecer, recordar, memorizar',
    color: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800'
  },
  {
    id: 'compreender',
    nivel: 2,
    emoji: '💡',
    icon: 'psychology',
    nome: 'Compreender (Entender)',
    exemplos: 'Explicar, interpretar, exemplificar, resumir',
    descricao: 'Construir significado: explicar ideias e interpretar informações. Verbos: explicar, interpretar, exemplificar, resumir, classificar.',
    verbos: 'explicar, interpretar, exemplificar, resumir, classificar, inferir',
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
  },
  {
    id: 'aplicar',
    nivel: 3,
    emoji: '⚙️',
    icon: 'build',
    nome: 'Aplicar',
    exemplos: 'Executar, implementar, resolver, demonstrar',
    descricao: 'Usar procedimentos em situações novas. Verbos: executar, implementar, resolver, demonstrar, utilizar.',
    verbos: 'executar, implementar, resolver, demonstrar, utilizar, aplicar',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
  },
  {
    id: 'analisar',
    nivel: 4,
    emoji: '🔍',
    icon: 'analytics',
    nome: 'Analisar',
    exemplos: 'Diferenciar, comparar, organizar, relacionar',
    descricao: 'Decompor informações e identificar relações. Verbos: diferenciar, comparar, organizar, relacionar, examinar.',
    verbos: 'diferenciar, comparar, organizar, relacionar, examinar, investigar',
    color: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800'
  },
  {
    id: 'avaliar',
    nivel: 5,
    emoji: '⚖️',
    icon: 'fact_check',
    nome: 'Avaliar',
    exemplos: 'Julgar, justificar, criticar, defender',
    descricao: 'Emitir julgamentos com critérios. Verbos: avaliar, justificar, criticar, defender, argumentar, validar.',
    verbos: 'avaliar, justificar, criticar, defender, argumentar, validar',
    color: 'text-[#e0245e] bg-[#e0245e]/10 border-[#e0245e]/30'
  },
  {
    id: 'criar',
    nivel: 6,
    emoji: '🚀',
    icon: 'auto_fix_high',
    nome: 'Criar',
    exemplos: 'Projetar, construir, elaborar, produzir',
    descricao: 'Sintetizar elementos em algo novo e original. Verbos: projetar, construir, elaborar, produzir, desenvolver.',
    verbos: 'projetar, construir, elaborar, produzir, desenvolver, inventar',
    color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
  }
];
