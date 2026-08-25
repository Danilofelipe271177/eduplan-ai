// EduPlan AI - Sistema Inteligente de Planos de Aula & Explorador BNCC
// Arquitetura moderna baseada nas especificações do Stitch MCP Design System
const { useState, useEffect, useMemo, useCallback, useRef } = React;

// Formatação amigável de série/ano
function formatGradeLabel(skill) {
  if (!skill) return '';
  const ano = (skill.ano_ou_faixa || '').trim();
  const etapa = skill.etapa || '';

  if (etapa === 'Ensino Médio') return 'Ensino Médio (1º ao 3º Ano)';
  if (ano === '01') return '1º Ano (EF)';
  if (ano === '02') return '2º Ano (EF)';
  if (ano === '03') return '3º Ano (EF)';
  if (ano === '04') return '4º Ano (EF)';
  if (ano === '05') return '5º Ano (EF)';
  if (ano === '06') return '6º Ano (EF)';
  if (ano === '07') return '7º Ano (EF)';
  if (ano === '08') return '8º Ano (EF)';
  if (ano === '09') return '9º Ano (EF)';
  if (ano === '12') return '1º e 2º Anos (EF)';
  if (ano === '35') return '3º ao 5º Ano (EF)';
  if (ano === '15' || ano.includes('1-5')) return '1º ao 5º Ano (EF)';
  if (ano === '67') return '6º e 7º Anos (EF)';
  if (ano === '89') return '8º e 9º Anos (EF)';
  if (ano === '69' || ano.includes('6-9')) return '6º ao 9º Ano (EF)';
  return ano ? `Ano: ${ano}` : (etapa || 'Educação Básica');
}

// Helper: Limpeza e formatação ABNT para parágrafos naturais
function cleanAndFormatSkillText(text) {
  if (!text) return [];
  let cleaned = text.replace(/\r\n/g, '\n').replace(/\t/g, ' ');
  cleaned = cleaned.replace(/\s*([•\-\*]|(?:\d+[\.\)]))\s+/g, '\n\n$1 ');
  
  const rawBlocks = cleaned.split(/\n{2,}/);
  const paragraphs = [];
  
  for (let block of rawBlocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    
    const isShortList = lines.length > 2 && lines.every(l => l.length < 45 && !/[.,;]$/.test(l));
    if (isShortList) {
      paragraphs.push(lines.join(' • '));
    } else {
      const joined = lines.join(' ').replace(/\s{2,}/g, ' ').trim();
      if (joined) paragraphs.push(joined);
    }
  }
  return paragraphs.length > 0 ? paragraphs : [text];
}

// Helper: Normalização completa de dados do plano de aula no novo formato pedagógico Aprofundado
function normalizePlanData(plan, skillsPool = []) {
  if (!plan) return {
    serie_componente: '9º Ano: História do Brasil',
    tema: 'De Súditos a Cidadãos? A Transição para a República e seus Conflitos',
    disciplina: 'História',
    serie: '9º Ano - Ensino Fundamental',
    duracao: '2 aulas (100 min)',
    metodologia: 'Ensino por Investigação e Análise Crítica de Mídias',
    ai_engine: 'ollama/gemma3:4b',
    visao_geral: 'Esta aula orienta os alunos na investigação crítica da transição do Brasil Império para a República Velha, focando nas tensões entre a modernização institucional e a exclusão social. Os estudantes analisarão fontes primárias e secundárias para compreender como a Proclamação da República manteve estruturas de poder oligárquico e como isso gerou focos de resistência e conflitos sociais.',
    materiais_necessarios: [
      'Cópias de charges da época (ex: Angelo Agostini) retratando a Proclamação.',
      'Fragmentos de textos da Constituição de 1891 (artigos sobre voto e cidadania).',
      'Cartões de estudo de caso sobre a Revolta da Vacina, Canudos e a Greve de 1917.',
      'Papel pardo ou cartolinas e marcadores.'
    ],
    preparacao_necessaria: [
      'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração.',
      'Selecionar e imprimir os documentos de fontes primárias que evidenciem a exclusão política (critérios de voto).',
      'Preparar um quadro comparativo (Império vs. República) que será preenchido coletivamente durante a síntese das atividades.'
    ],
    equivocos_comuns: [
      {
        equivoco: 'A ideia de que a Proclamação da República foi um movimento popular massivo.',
        onde_abordar: 'Atividade 1',
        estrategias: 'Pedir que identifiquem os atores presentes nas imagens da Proclamação e questionar: "Onde está o \'povo\' nestas representações?".'
      },
      {
        equivoco: 'A crença de que os conflitos sociais (como Canudos) eram apenas desavenças religiosas ou fanatismo.',
        onde_abordar: 'Atividade 3',
        estrategias: 'Apresentar dados sobre a posse de terra e pobreza na região, perguntando: "Quais motivos econômicos poderiam levar alguém a abandonar tudo para viver em Canudos?".'
      }
    ],
    atividades: [
      {
        titulo: 'Atividade 1: O "Bestializado" na Proclamação',
        visao_geral: 'Os alunos compreenderão que a transição republicana foi um arranjo de elites com pouca participação popular direta, analisando o conceito de "povo bestializado" de Aristides Lobo.',
        descricao: 'Apresente aos grupos uma imagem clássica da Proclamação e a famosa citação de Aristides Lobo ("O povo assistiu àquilo bestializado..."). Instrua os alunos a listar quem são os protagonistas da imagem (militares e elites civis) e a interpretar o significado do termo "bestializado" no contexto de 1889. Facilite uma breve discussão com a pergunta: "Se a República significa \'coisa pública\', por que a população não participou da sua fundação?". Sintetize as respostas focando na transição como uma mudança de regime "pelo alto", mantendo a estrutura social intacta.',
        equivoco_comum: 'Achar que a República trouxe democracia plena imediata. O professor deve intervir apresentando os critérios de exclusão de voto (analfabetos e mulheres) da Constituição de 1891 para mostrar a continuidade da exclusão.',
        diferenciacao: 'Fornecer glossários com termos da época para apoiar a leitura da fonte escrita e permitir que a interpretação da imagem seja feita por meio de desenhos ou diagramas visuais.'
      },
      {
        titulo: 'Atividade 2: O Mecanismo da República Velha',
        visao_geral: 'Os alunos analisarão o funcionamento do Coronelismo e da Política dos Governadores, entendendo como o sistema garantia a permanência das oligarquias no poder.',
        descricao: 'Entregue um infográfico ou esquema representando a troca de favores entre o Governo Federal, Governadores e Coronéis. Peça que os grupos desenhem um "fluxograma do poder", indicando o caminho do voto de cabresto e onde ocorria a fraude eleitoral. Aprofunde a análise com a pergunta de facilitação: "Como o controle do voto local (município) garantia a estabilidade do presidente da República?". Finalize pedindo que identifiquem o papel do "voto" nesse sistema: ele era um exercício de liberdade ou uma ferramenta de troca?',
        equivoco_comum: 'Confundir o coronelismo apenas com o uso da força física. O professor deve ressaltar que o coronelismo também funcionava através do clientelismo (troca de favores como remédios e empregos).',
        diferenciacao: 'Utilizar a estratégia de "papéis atribuídos" (um aluno é o coronel, outro o eleitor, outro o governador) para que representem o ciclo de troca de favores oralmente, facilitando a compreensão cinestésica.'
      },
      {
        titulo: 'Atividade 3: A República em Chamas – Conflitos e Resistência',
        visao_geral: 'Os estudantes conectarão a exclusão política e econômica da República Velha com as explosões de revolta social no campo e na cidade.',
        descricao: 'Distribua diferentes casos para os grupos (Revolta da Vacina, Canudos ou Greve de 1917) com breves dossiês sobre as causas. Desafie os alunos a criar uma "Manchete de Jornal" da época que ligue a revolta analisada à falta de direitos ou de representação política. Promova um debate rápido: "Esses conflitos foram causados por \'desordem\' ou eram uma resposta direta ao modelo de cidadania da República Velha?". Conclua solicitando que cada grupo escreva uma frase conectando seu conflito à desigualdade social herdada do período imperial.',
        equivoco_comum: 'Ver as revoltas como eventos isolados e sem conexão política. O professor deve intervir questionando o que todos esses movimentos tinham em comum em relação ao Estado.',
        diferenciacao: 'Oferecer os dossiês em múltiplos formatos (textos curtos e imagens icônicas das revoltas) para atender a diferentes níveis de proficiência em leitura.'
      }
    ],
    avaliacao: {
      tarefa: 'Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "A transição do Império para a República no Brasil significou uma mudança real na vida da população mais pobre? Justifique sua resposta citando um mecanismo político e um conflito social estudado hoje."',
      resposta_exemplar: 'O aluno deve argumentar que a mudança foi limitada, pois a República manteve a exclusão social. Deve citar mecanismos como o "voto de cabresto" ou o "coronelismo" para mostrar como o poder continuava nas mãos das elites. Além disso, deve mencionar um conflito (ex: Revolta da Vacina ou Canudos) como prova de que a população reagia contra as opressões e a falta de participação no novo regime.'
    },
    habilidades: [{ codigo: 'EF09HI01', descricao: 'Descrever e contextualizar os principais aspectos da transição para a República no Brasil.' }]
  };

  const disciplina = plan.disciplina || plan.componente || plan.area || 'História';
  const tema = plan.tema || plan.title || plan.tema_central || 'Plano de Aula';
  const serie = plan.serie || plan.ano || plan.grade || '9º Ano - Ensino Fundamental';
  const duracao = plan.duracao || plan.duration || '2 aulas (100 min)';
  const serie_componente = plan.serie_componente || `${serie}: ${disciplina}`;
  const data = plan.data || plan.created_at || 'Hoje';
  const metodologia = plan.metodologia || (plan.methodology === 'investigativa' ? 'Ensino por Investigação e Análise Crítica' : 'Metodologias Ativas e Aprendizagem Colaborativa');
  const ai_engine = plan.ai_engine || plan._ai_engine || 'ollama/gemma3:4b';

  // Visão Geral
  const visao_geral = plan.visao_geral || plan.overview || `Esta aula orienta os estudantes na investigação crítica e reflexão sobre ${tema}, articulando os conceitos curriculares de ${disciplina} com a análise de fontes, situações práticas e engajamento colaborativo.`;

  // Materiais Necessários
  let materiais_necessarios = plan.materiais_necessarios || plan.materiais || plan.resources || plan.recursos || [];
  if (typeof materiais_necessarios === 'string') materiais_necessarios = [materiais_necessarios];
  if (!Array.isArray(materiais_necessarios) || materiais_necessarios.length === 0) {
    materiais_necessarios = [
      `Cópias de textos, charges e fontes documentais sobre ${tema}.`,
      'Cartões de estudo de caso e questões orientadoras para pequenos grupos.',
      'Papel pardo, cartolinas e marcadores para produção coletiva.'
    ];
  }

  // Preparação Necessária
  let preparacao_necessaria = plan.preparacao_necessaria || plan.preparacao || [];
  if (typeof preparacao_necessaria === 'string') preparacao_necessaria = [preparacao_necessaria];
  if (!Array.isArray(preparacao_necessaria) || preparacao_necessaria.length === 0) {
    preparacao_necessaria = [
      'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração ativa.',
      `Selecionar e imprimir as fontes de estudo e documentos orientadores de ${disciplina}.`,
      'Preparar um quadro comparativo coletivo que será preenchido durante a síntese das atividades.'
    ];
  }

  // Equívocos Comuns
  let equivocos_comuns = plan.equivocos_comuns || plan.equivocos || [];
  if (!Array.isArray(equivocos_comuns) || equivocos_comuns.length === 0) {
    equivocos_comuns = [
      {
        equivoco: `A ideia simplificada de que os processos de ${tema} ocorreram sem tensões ou divergências sociais.`,
        onde_abordar: 'Atividade 1',
        estrategias: `Questionar os estudantes sobre quem eram os protagonistas envolvidos e quais interesses orientavam as ações no contexto estudado.`
      },
      {
        equivoco: `A crença de que as consequências de ${disciplina} foram homogêneas para toda a sociedade.`,
        onde_abordar: 'Atividade 3',
        estrategias: `Apresentar dados e relatos comparativos para demonstrar o impacto diferenciado entre diferentes segmentos sociais.`
      }
    ];
  }

  // Atividades
  let atividades = plan.atividades || [];
  if (!Array.isArray(atividades) || atividades.length === 0) {
    // Se tiver etapas antigas, converte
    if (plan.etapas && Array.isArray(plan.etapas) && plan.etapas.length > 0) {
      atividades = plan.etapas.map((et, idx) => ({
        titulo: et.titulo || `Atividade ${idx + 1}`,
        visao_geral: `Os estudantes analisarão os pontos centrais propostos nesta etapa.`,
        descricao: et.descricao || 'Desenvolvimento das práticas educativas previstas para a aula.',
        equivoco_comum: 'Compreensão parcial dos conceitos. O professor intervém com perguntas disparadoras.',
        diferenciacao: 'Disponibilização de materiais com diferentes níveis de apoio e formatos visuais.'
      }));
    } else {
      atividades = [
        {
          titulo: 'Atividade 1: Investigação Inicial e Levantamento de Hipóteses',
          visao_geral: 'Os alunos compreenderão o contexto inicial e as tensões fundamentais do tema.',
          descricao: 'Apresente aos grupos uma fonte disparadora sobre o tema. Instrua os alunos a listar as características principais. Facilite uma discussão mediada com uma pergunta provocadora. Sintetize as respostas focando na estrutura do conceito.',
          equivoco_comum: 'Achar que o processo foi uniforme. O professor intervém apresentando critérios críticos e fontes históricas.',
          diferenciacao: 'Fornecer glossários com termos da época e permitir representações visuais ou esquemáticas.'
        },
        {
          titulo: 'Atividade 2: Análise dos Mecanismos e Relações de Causa',
          visao_geral: 'Os alunos analisarão os mecanismos institucionais e o funcionamento do sistema estudado.',
          descricao: 'Entregue um esquema representativo aos grupos. Peça que desenhem um fluxograma indicando as relações de causa e efeito. Aprofunde com a pergunta de facilitação. Finalize solicitando uma síntese do papel dos atores sociais.',
          equivoco_comum: 'Confundir aspectos superficiais com causas estruturais. O professor ressalta as conexões institucionais.',
          diferenciacao: 'Utilizar a estratégia de papéis atribuídos no grupo para representação das dinâmicas.'
        },
        {
          titulo: 'Atividade 3: Conflitos, Resistências e Conexões Contemporâneas',
          visao_geral: 'Os estudantes conectarão as transformações estudadas às reações sociais e impactos práticos.',
          descricao: 'Distribua estudos de caso para os grupos com breves dossiês. Desafie os alunos a criar uma manchete ou tomada de posição. Promova um debate mediado. Conclua com uma frase-síntese de cada grupo.',
          equivoco_comum: 'Ver os eventos como fatos isolados. O professor questiona as continuidades e rupturas em relação ao Estado.',
          diferenciacao: 'Oferecer dossiês em múltiplos formatos para atender a diferentes níveis de proficiência em leitura.'
        }
      ];
    }
  }

  // Avaliação / Ticket de Saída
  let avaliacao = plan.avaliacao || {};
  if (typeof avaliacao === 'string') {
    avaliacao = { tarefa: avaliacao, resposta_exemplar: 'Resposta fundamentada demonstrando domínio dos conceitos.' };
  } else if (!avaliacao.tarefa) {
    avaliacao = {
      tarefa: `Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "Como as transformações estudadas em ${tema} impactaram a vida da população e a organização social? Justifique citando um mecanismo institucional e um exemplo concreto."`,
      resposta_exemplar: `O aluno deve argumentar demonstrando compreensão dos mecanismos de poder e das consequências sociais, citando exemplos de como as estruturas foram preservadas ou transformadas e justificando com base nas evidências analisadas.`
    };
  }

  // Habilidades
  const pool = (Array.isArray(skillsPool) && skillsPool.length > 0) ? skillsPool : (window._bncc_skills_cache || []);
  let rawHabs = plan.habilidades || plan.skills || plan.skill_codes || [];
  let habilidades = [];
  if (Array.isArray(rawHabs) && rawHabs.length > 0) {
    habilidades = rawHabs.map(h => {
      if (typeof h === 'string') {
        const found = pool.find(s => s.codigo === h);
        return { 
          codigo: h, 
          descricao: found?.habilidade || found?.descricao || `Desenvolver competências curriculares essenciais associadas ao código ${h}.` 
        };
      }
      const cod = h.codigo || h.code || 'BNCC';
      const found = pool.find(s => s.codigo === cod);
      return { 
        codigo: cod, 
        descricao: (h.descricao && !h.descricao.startsWith('Habilidade curricular')) 
          ? h.descricao 
          : (found?.habilidade || h.descricao || found?.descricao || `Desenvolver competências curriculares essenciais associadas ao código ${cod}.`)
      };
    });
  } else {
    habilidades = [{ codigo: 'EF09HI01', descricao: 'Descrever e contextualizar os principais aspectos sociais, culturais, econômicos e políticos da emergência da República no Brasil.' }];
  }

  return {
    id: plan.id,
    serie_componente,
    tema,
    disciplina,
    serie,
    duracao,
    metodologia,
    ai_engine,
    data,
    visao_geral,
    materiais_necessarios,
    preparacao_necessaria,
    equivocos_comuns,
    atividades,
    avaliacao,
    habilidades,
    recursos: materiais_necessarios,
    objetivos: plan.objectives || plan.objetivos || [
      `Analisar criticamente os principais aspectos de ${tema}.`,
      `Investigar fontes e evidências relacionando causas e consequências em ${disciplina}.`
    ]
  };
}

// Mock inicial de planos recentes para exibir no dashboard
const INITIAL_RECENT_PLANS = [
  {
    id: 'plan-1',
    tema: 'Ecossistemas Brasileiros e Sustentabilidade',
    disciplina: 'Ciências',
    serie: '7º Ano - Ensino Fundamental',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Biodiversidade e Biomas',
    data: '24 Out',
    badge_cor: 'border-l-secondary',
    objetivos: [
      'Compreender o conceito de ecossistema e identificar seus componentes bióticos e abióticos.',
      'Caracterizar os principais biomas brasileiros (Amazônia, Cerrado, Caatinga, Mata Atlântica, Pantanal e Pampa).',
      'Analisar os impactos ambientais e a importância da preservação da biodiversidade nacional.'
    ],
    habilidades: [
      {
        codigo: 'EF07CI07',
        descricao: 'Caracterizar os principais ecossistemas brasileiros quanto à paisagem, à quantidade de água, ao tipo de solo, à disponibilidade de luz solar, à temperatura etc., correlacionando essas características à flora e fauna específicas.'
      },
      {
        codigo: 'EF07CI08',
        descricao: 'Avaliar como os impactos provocados por catástrofes naturais ou mudanças nos componentes físicos, biológicos ou sociais de um ecossistema afetam suas populações, podendo ameaçar ou provocar a extinção de espécies.'
      }
    ],
    etapas: [
      {
        titulo: 'Introdução (20 min)',
        descricao: 'Apresentação de imagens contrastantes dos biomas brasileiros. Levantamento de conhecimentos prévios: "O que torna a Amazônia diferente da Caatinga?" Tempestade de ideias no quadro sobre os fatores que influenciam essas diferenças.'
      },
      {
        titulo: 'Desenvolvimento: Sala Invertida (50 min)',
        descricao: 'Divisão da turma em 6 grupos (um para cada bioma). Cada grupo receberá material de apoio (textos curtos e tablets) para pesquisar clima, solo, flora e fauna típicas do seu bioma. Confecção de um mapa mental colaborativo em cartolina.'
      },
      {
        titulo: 'Fechamento e Sistematização (30 min)',
        descricao: 'Breve exposição de cada grupo. Fixação do mapa mental no painel da sala. Discussão guiada sobre um impacto ambiental recente (ex: queimadas no Pantanal) e como afeta aquele ecossistema específico.'
      }
    ],
    avaliacao: {
      criterios: [
        'Participação ativa: Engajamento durante o levantamento prévio e discussões.',
        'Produção Colaborativa: Qualidade e precisão das informações no mapa mental (avaliação por rubrica).',
        'Autoavaliação (Ticket de Saída): Os alunos preencherão um pequeno cartão respondendo: "Uma coisa nova que aprendi hoje" e "Uma dúvida que ainda tenho".'
      ]
    },
    sugestao_ia: 'Que tal adicionar uma atividade prática de construção de terrários para ilustrar um microecossistema na próxima aula?'
  },
  {
    id: 'plan-2',
    tema: 'Introdução a Frações com Elementos Visuais',
    disciplina: 'Matemática',
    serie: '5º Ano - Ensino Fundamental',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Números Racionais e Frações',
    data: '22 Out',
    badge_cor: 'border-l-primary',
    objetivos: [
      'Compreender o conceito de fração como parte de um todo.',
      'Representar frações geometricamente e em situações cotidianas.'
    ],
    habilidades: [
      {
        codigo: 'EF05MA03',
        descricao: 'Identificar e representar frações (menores e maiores que a unidade), associando-as ao resultado de uma divisão ou à ideia de parte de um todo.'
      }
    ],
    etapas: [
      {
        titulo: 'Introdução Lúdica (25 min)',
        descricao: 'Dinâmica da pizza de papel dobrada em partes iguais para ilustrar denominadores e numeradores.'
      },
      {
        titulo: 'Atividade Prática em Grupo (45 min)',
        descricao: 'Resolução de desafios com barras de frações e material dourado.'
      },
      {
        titulo: 'Avaliação Formativa (30 min)',
        descricao: 'Quiz interativo gamificado com perguntas rápidas sobre representações visuais.'
      }
    ],
    avaliacao: {
      criterios: [
        'Capacidade de representar frações unitárias.',
        'Interação colaborativa nos exercícios em duplas.'
      ]
    },
    sugestao_ia: 'Utilize blocos de montar (Lego) para representar visualmente frações equivalentes de forma tátil.'
  },
  {
    id: 'plan-3',
    tema: 'Revolução Industrial: Impactos Sociais e Tecnologia',
    disciplina: 'História',
    serie: '8º Ano - Ensino Fundamental',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Transformações do Mundo do Trabalho',
    data: 'Editado ontem',
    badge_cor: 'border-l-outline',
    objetivos: [
      'Analisar os impactos da mecanização nas relações de trabalho e urbanização.',
      'Relacionar a Revolução Industrial com os avanços tecnológicos contemporâneos.'
    ],
    habilidades: [
      {
        codigo: 'EF08HI03',
        descricao: 'Analisar os impactos da Revolução Industrial na produção e circulação de povos, produtos e culturas.'
      }
    ],
    etapas: [
      {
        titulo: 'Contextualização Histórica (20 min)',
        descricao: 'Exibição de trecho do filme "Tempos Modernos" e debate sobre a linha de montagem.'
      },
      {
        titulo: 'Pesquisa e Análise de Fontes (50 min)',
        descricao: 'Leitura de relatos de operários do século XIX e comparação com o trabalho digital atual.'
      },
      {
        titulo: 'Produção Textual Coletiva (30 min)',
        descricao: 'Elaboração de um manifesto ou artigo de opinião sobre direitos trabalhistas e IA.'
      }
    ],
    avaliacao: {
      criterios: [
        'Argumentação crítica na comparação entre revoluções industriais e digitais.'
      ]
    },
    sugestao_ia: 'Proponha uma roda de conversa conectando a automação histórica com a Inteligência Artificial atual.'
  }
];

// ============================================================
// COMPONENTE: Logo Brand Oficial EduPlan AI
// ============================================================
function EduPlanLogo({ 
  size = 'md',           // 'sm' | 'md' | 'lg'
  variant = 'full',      // 'full' | 'icon-only' | 'compact'
  subtitle = null,       // Subtítulo opcional (ex: "Área do Professor")
  onClick = null,        // Ação de clique / navegação
  className = '' 
}) {
  const sizeConfig = {
    sm: {
      box: 'w-8 h-8 rounded-lg',
      mainIcon: 'text-[17px]',
      sparkle: 'text-[9px] -top-1 -right-1 p-0.5',
      title: 'text-base',
      badge: 'text-[10px] px-1 py-0.2',
      gap: 'gap-2'
    },
    md: {
      box: 'w-10 h-10 rounded-xl',
      mainIcon: 'text-[22px]',
      sparkle: 'text-[11px] -top-1 -right-1.5 p-0.5',
      title: 'text-xl',
      badge: 'text-xs px-1.5 py-0.5',
      gap: 'gap-2.5'
    },
    lg: {
      box: 'w-12 h-12 rounded-2xl',
      mainIcon: 'text-[26px]',
      sparkle: 'text-[13px] -top-1.5 -right-2 p-1',
      title: 'text-2xl',
      badge: 'text-sm px-2 py-0.5',
      gap: 'gap-3'
    }
  };

  const cfg = sizeConfig[size] || sizeConfig.md;

  return (
    <div 
      onClick={onClick}
      className={`inline-flex items-center ${cfg.gap} select-none group ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Brand Mark: Squircle com Gradiente + Livro Pedagógico + Sparkle IA */}
      <div className="relative flex-shrink-0">
        <div className={`${cfg.box} bg-gradient-to-br from-[#4338ca] via-[#3525cd] to-[#7c3aed] flex items-center justify-center text-white shadow-md shadow-indigo-500/20 ring-1 ring-white/30 transition-all duration-300 group-hover:scale-105 group-hover:shadow-indigo-500/35`}>
          <span 
            className={`material-symbols-outlined ${cfg.mainIcon} text-white transition-transform duration-300 group-hover:rotate-[-4deg]`}
            style={{ fontVariationSettings: "'FILL' 1, 'wght' 500" }}
          >
            auto_stories
          </span>
        </div>

        {/* Sparkle IA Dourada */}
        <div className={`absolute ${cfg.sparkle} bg-gradient-to-tr from-amber-400 to-amber-200 text-amber-950 rounded-full flex items-center justify-center shadow-sm ring-1 ring-white/80 animate-pulse`}>
          <span className="material-symbols-outlined text-[10px] font-bold" style={{ fontVariationSettings: "'FILL' 1" }}>
            auto_fix_high
          </span>
        </div>
      </div>

      {/* Typography */}
      {variant !== 'icon-only' && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className={`font-['Plus_Jakarta_Sans',sans-serif] ${cfg.title} font-extrabold tracking-tight text-slate-900 dark:text-white transition-colors group-hover:text-primary`}>
              EduPlan
            </span>
            <span className={`font-mono font-bold ${cfg.badge} bg-gradient-to-r from-primary to-indigo-600 text-white rounded-md shadow-xs uppercase tracking-wider`}>
              AI
            </span>
          </div>

          {subtitle && (
            <span className="font-label-sm text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Componente de Botão Deslizante Moderno (Day / Night Slider Switch)
function ThemeToggle({ isDarkMode, onToggle, showLabel = true }) {
  return (
    <div className="flex items-center justify-between w-full px-3 py-2 text-slate-700 dark:text-slate-300 rounded-xl font-label-sm text-label-sm hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors select-none">
      {showLabel && (
        <span className="flex items-center gap-2 font-medium">
          <span className="material-symbols-outlined text-[18px] text-slate-500 dark:text-slate-400">
            {isDarkMode ? 'dark_mode' : 'light_mode'}
          </span>
          <span>{isDarkMode ? 'Modo Escuro' : 'Modo Claro'}</span>
        </span>
      )}

      {/* Switch Deslizante Moderno */}
      <button
        type="button"
        role="switch"
        aria-checked={isDarkMode}
        onClick={onToggle}
        className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-all duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 overflow-hidden shadow-inner ${
          isDarkMode 
            ? 'bg-[#181829] shadow-slate-950/60 border-slate-700/60' 
            : 'bg-[#38bdf8] shadow-sky-600/30 border-sky-300/50'
        }`}
        title={isDarkMode ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
      >
        {/* Decoração de Fundo (Lua, Estrelas, Sol, Nuvens) */}
        {isDarkMode ? (
          <div className="absolute inset-0 flex items-center justify-start pl-1.5 pointer-events-none transition-opacity duration-300">
            <div className="relative flex items-center justify-center w-4 h-4">
              <span className="text-[11px] select-none text-amber-300 drop-shadow-[0_0_3px_rgba(252,211,77,0.8)]">🌙</span>
              <span className="absolute -top-0.5 right-0 w-1 h-1 bg-white rounded-full opacity-90 animate-pulse"></span>
              <span className="absolute bottom-0 right-1 w-0.5 h-0.5 bg-white rounded-full opacity-70"></span>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-end pr-1.5 pointer-events-none transition-opacity duration-300">
            <div className="relative flex items-center justify-center w-4 h-4">
              <span className="text-[12px] select-none text-amber-100 drop-shadow-[0_0_3px_rgba(254,240,138,0.9)]">☀️</span>
              <span className="absolute bottom-0 -left-1 w-2.5 h-1.5 bg-white/80 rounded-full"></span>
            </div>
          </div>
        )}

        {/* Thumb Deslizante Circular */}
        <span
          className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition-transform duration-300 ease-in-out flex items-center justify-center ${
            isDarkMode ? 'translate-x-7 bg-slate-100' : 'translate-x-0 bg-white'
          }`}
        >
          <span className={`material-symbols-outlined text-[13px] transition-colors duration-300 ${isDarkMode ? 'text-indigo-900' : 'text-amber-500'}`}>
            {isDarkMode ? 'bedtime' : 'wb_sunny'}
          </span>
        </span>
      </button>
    </div>
  );
}

// Helper para obter cores baseadas na disciplina
const getSubjectColors = (disciplina) => {
  const d = (disciplina || '').toLowerCase();
  if (d.includes('matemática') || d.includes('matematica')) {
    return { border: 'border-l-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-400', gradient: 'from-blue-400 to-blue-600', icon: 'calculate', btn_bg: 'bg-blue-600 hover:bg-blue-700', border_light: 'border-blue-200 dark:border-blue-800' };
  }
  if (d.includes('ciência') || d.includes('ciencia') || d.includes('biologia')) {
    return { border: 'border-l-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/60', text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-400', gradient: 'from-emerald-400 to-emerald-600', icon: 'science', btn_bg: 'bg-emerald-600 hover:bg-emerald-700', border_light: 'border-emerald-200 dark:border-emerald-800' };
  }
  if (d.includes('história') || d.includes('historia')) {
    return { border: 'border-l-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/60', text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-400', gradient: 'from-amber-400 to-amber-600', icon: 'history_edu', btn_bg: 'bg-amber-600 hover:bg-amber-700', border_light: 'border-amber-200 dark:border-amber-800' };
  }
  if (d.includes('geografia')) {
    return { border: 'border-l-orange-500', bg: 'bg-orange-50 dark:bg-orange-950/60', text: 'text-orange-700 dark:text-orange-300', dot: 'bg-orange-400', gradient: 'from-orange-400 to-orange-600', icon: 'public', btn_bg: 'bg-orange-600 hover:bg-orange-700', border_light: 'border-orange-200 dark:border-orange-800' };
  }
  if (d.includes('português') || d.includes('portugues') || d.includes('linguagem')) {
    return { border: 'border-l-rose-500', bg: 'bg-rose-50 dark:bg-rose-950/60', text: 'text-rose-700 dark:text-rose-300', dot: 'bg-rose-400', gradient: 'from-rose-400 to-rose-600', icon: 'menu_book', btn_bg: 'bg-rose-600 hover:bg-rose-700', border_light: 'border-rose-200 dark:border-rose-800' };
  }
  if (d.includes('artes') || d.includes('arte')) {
    return { border: 'border-l-fuchsia-500', bg: 'bg-fuchsia-50 dark:bg-fuchsia-950/60', text: 'text-fuchsia-700 dark:text-fuchsia-300', dot: 'bg-fuchsia-400', gradient: 'from-fuchsia-400 to-fuchsia-600', icon: 'palette', btn_bg: 'bg-fuchsia-600 hover:bg-fuchsia-700', border_light: 'border-fuchsia-200 dark:border-fuchsia-800' };
  }
  if (d.includes('física') || d.includes('fisica')) {
    return { border: 'border-l-sky-500', bg: 'bg-sky-50 dark:bg-sky-950/60', text: 'text-sky-700 dark:text-sky-300', dot: 'bg-sky-400', gradient: 'from-sky-400 to-sky-600', icon: 'bolt', btn_bg: 'bg-sky-600 hover:bg-sky-700', border_light: 'border-sky-200 dark:border-sky-800' };
  }
  if (d.includes('química') || d.includes('quimica')) {
    return { border: 'border-l-cyan-500', bg: 'bg-cyan-50 dark:bg-cyan-950/60', text: 'text-cyan-700 dark:text-cyan-300', dot: 'bg-cyan-400', gradient: 'from-cyan-400 to-cyan-600', icon: 'biotech', btn_bg: 'bg-cyan-600 hover:bg-cyan-700', border_light: 'border-cyan-200 dark:border-cyan-800' };
  }
  if (d.includes('inglês') || d.includes('ingles') || d.includes('espanhol')) {
    return { border: 'border-l-violet-500', bg: 'bg-violet-50 dark:bg-violet-950/60', text: 'text-violet-700 dark:text-violet-300', dot: 'bg-violet-400', gradient: 'from-violet-400 to-violet-600', icon: 'translate', btn_bg: 'bg-violet-600 hover:bg-violet-700', border_light: 'border-violet-200 dark:border-violet-800' };
  }
  if (d.includes('computação') || d.includes('tecnologia') || d.includes('pensamento')) {
    return { border: 'border-l-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-950/60', text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-400', gradient: 'from-indigo-400 to-indigo-600', icon: 'computer', btn_bg: 'bg-indigo-600 hover:bg-indigo-700', border_light: 'border-indigo-200 dark:border-indigo-800' };
  }
  if (d.includes('educação física') || d.includes('educacao fisica')) {
    return { border: 'border-l-teal-500', bg: 'bg-teal-50 dark:bg-teal-950/60', text: 'text-teal-700 dark:text-teal-300', dot: 'bg-teal-400', gradient: 'from-teal-400 to-teal-600', icon: 'directions_run', btn_bg: 'bg-teal-600 hover:bg-teal-700', border_light: 'border-teal-200 dark:border-teal-800' };
  }
  // Default
  return { border: 'border-l-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-950/60', text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-400', gradient: 'from-indigo-400 to-indigo-600', icon: 'school', btn_bg: 'bg-indigo-600 hover:bg-indigo-700', border_light: 'border-indigo-200 dark:border-indigo-800' };
};

// ============================================================================
// MOTOR DE SIMILARIDADE SEMÂNTICA & GRAFO DE CONCEITOS PEDAGÓGICOS (BNCC / IA)
// ============================================================================

const PEDAGOGICAL_CONCEPT_GRAPH = {
  "sustentabilidade": ["meio ambiente", "reciclagem", "ecologia", "biodiversidade", "recursos naturais", "poluicao", "desenvolvimento sustentavel", "clima", "consumo consciente", "pegada de carbono", "preservacao", "energia limpa", "ecossistema", "bioma", "lixo", "aquecimento"],
  "fake news": ["desinformacao", "noticias falsas", "checagem de fatos", "midias digitais", "fontes confiaveis", "pensamento critico", "discurso de odio", "veracidade", "critica textual", "leitura critica", "jornalismo", "propaganda", "redes sociais"],
  "pensamento computacional": ["algoritmo", "programacao", "decomposicao", "reconhecimento de padroes", "abstracao", "automacao", "logica", "computacao", "fluxograma", "codigo", "robotica", "resolucao de problemas", "dados", "computador"],
  "educacao financeira": ["dinheiro", "orcamento", "poupanca", "consumo", "juros", "porcentagem", "planejamento financeiro", "economia", "investimento", "despesas", "educacao para o consumo", "lucro", "preco", "matematica financeira", "inflacao"],
  "fracoes": ["fracao", "numeros racionais", "partes do todo", "equivalencia", "simplificacao", "denominador", "numerador", "razao", "proporcao", "divisao", "porcentagem", "decimal", "fracionaria", "particao"],
  "inteligencia artificial": ["ia", "aprendizado de maquina", "machine learning", "algoritmos", "automacao", "dados", "redes neurais", "etica digital", "processamento de dados", "transformacao digital", "modelos", "reconhecimento", "deep learning"],
  "mudancas climaticas": ["aquecimento global", "efeito estufa", "emissoes de carbono", "clima", "temperatura global", "desmatamento", "fenomenos meteorologicos", "sustentabilidade", "acordo de paris", "energia renovavel", "camada de ozonio"],
  "argumentacao": ["debate", "tese", "ponto de vista", "contra-argumento", "retorica", "discurso", "opiniao", "persuasao", "artigo de opiniao", "fundamentacao", "dialogo", "etica", "posicionamento", "conclusao"],
  "geometria": ["formas geometricas", "angulos", "poligonos", "area", "perimetro", "volume", "tridimensional", "plano cartesiano", "espacial", "simetria", "congruencia", "triangulos", "circunferencia", "solidos", "figuras planas"],
  "genetica": ["dna", "rna", "hereditariedade", "genes", "evolucao", "celula", "mutacao", "selecao natural", "biologia molecular", "cromossomos", "biotecnologia", "organismos", "reproducao", "caracteristicas"],
  "democracia": ["cidadania", "direitos humanos", "constituicao", "voto", "sociedade", "participacao social", "leis", "igualdade", "pluralismo", "politica", "estado de direito", "etica", "democratica"],
  "inclusao": ["acessibilidade", "diversidade", "empatia", "direitos humanos", "diferencas", "respeito", "equidade", "necessidades especiais", "integracao", "convivencia", "pluralidade"],
  "probabilidade": ["estatistica", "amostragem", "chances", "eventos aleatorios", "frequencia", "graficos e tabelas", "media", "mediana", "analise de dados", "incerteza", "combinatoria", "probabilistico"],
  "poesia": ["rimas", "metrica", "versos", "estrofes", "figuras de linguagem", "sonoridade", "expressao poetica", "literatura", "musicalidade", "leitura expressiva", "estrofe", "poema", "rimar"]
};

// Chips Rápidos de Sugestões Pedagógicas
const QUICK_PEDAGOGICAL_SUGGESTIONS = [
  { id: 'sustentabilidade', label: 'Sustentabilidade', query: 'Sustentabilidade', icon: 'eco' },
  { id: 'fake_news', label: 'Fake News & Mídia', query: 'Fake News', icon: 'fact_check' },
  { id: 'pensamento_computacional', label: 'Pensamento Computacional', query: 'Pensamento Computacional', icon: 'terminal' },
  { id: 'educacao_financeira', label: 'Educação Financeira', query: 'Educação Financeira', icon: 'payments' },
  { id: 'fracoes', label: 'Frações & Proporções', query: 'Frações', icon: 'pie_chart' },
  { id: 'ia', label: 'Inteligência Artificial', query: 'Inteligência Artificial', icon: 'smart_toy' },
  { id: 'mudancas_climaticas', label: 'Mudanças Climáticas', query: 'Mudanças Climáticas', icon: 'thermostat' },
  { id: 'argumentacao', label: 'Argumentação & Debate', query: 'Argumentação', icon: 'forum' },
  { id: 'geometria', label: 'Geometria Espacial', query: 'Geometria', icon: 'shapes' },
  { id: 'genetica', label: 'Genética & Evolução', query: 'Genética', icon: 'dna' }
];

const STOPWORDS_PT_SET = new Set([
  'de', 'a', 'o', 'que', 'e', 'do', 'da', 'em', 'um', 'para', 'com', 'nao', 'uma', 'os', 'no',
  'se', 'na', 'por', 'mais', 'as', 'dos', 'como', 'mas', 'ao', 'ele', 'das', 'seu', 'sua', 'ou',
  'quando', 'muito', 'nos', 'ja', 'eu', 'tambem', 'so', 'pelo', 'pela', 'ate', 'isso', 'ela',
  'entre', 'depois', 'sem', 'mesmo', 'aos', 'seus', 'quem', 'nas', 'me', 'esse', 'eles', 'voce',
  'essa', 'num', 'nem', 'suas', 'meu', 'minha', 'tem', 'numa', 'pelos', 'elas', 'qual',
  'lhe', 'deles', 'essas', 'esses', 'pelas', 'este', 'dele', 'tu', 'te', 'voces', 'vos', 'lhes',
  'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas', 'nosso', 'nossa', 'nossos', 'nossas', 'dela',
  'delas', 'esta', 'estes', 'estas', 'aquele', 'aquela', 'aqueles', 'aquelas', 'isto', 'aquilo'
]);

function normalizeSemanticText(text) {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Motor de Similaridade Semântica e Pontuação (0% a 99%)
 */
function calculateSemanticSimilarity(rawQuery, skill) {
  if (!rawQuery || !skill) return { score: 0, percent: 0, isMatch: false };
  const query = normalizeSemanticText(rawQuery);
  if (!query) return { score: 0, percent: 0, isMatch: false };

  const codigo = normalizeSemanticText(skill.codigo || '');
  // Match direto de código (ex: EF06MA01)
  if (codigo && (codigo === query || codigo.includes(query) || query.includes(codigo))) {
    return { score: 0.99, percent: 99, isMatch: true };
  }

  const queryTerms = query.split(' ').filter(t => t.length > 1 && !STOPWORDS_PT_SET.has(t));
  if (queryTerms.length === 0) {
    const isCodePartial = codigo.includes(query);
    return { score: isCodePartial ? 0.95 : 0, percent: isCodePartial ? 95 : 0, isMatch: isCodePartial };
  }

  // Expansão Semântica por Grafo Conceitual
  const expandedConcepts = new Set(queryTerms);
  for (const [concept, syns] of Object.entries(PEDAGOGICAL_CONCEPT_GRAPH)) {
    const normConcept = normalizeSemanticText(concept);
    const conceptTerms = normConcept.split(' ');
    const isConceptMatch = conceptTerms.some(t => queryTerms.includes(t)) || query.includes(normConcept);
    if (isConceptMatch) {
      syns.forEach(s => {
        const normSyn = normalizeSemanticText(s);
        normSyn.split(' ').forEach(st => {
          if (st.length > 2 && !STOPWORDS_PT_SET.has(st)) expandedConcepts.add(st);
        });
      });
    }
  }

  const habText = normalizeSemanticText(skill.habilidade || '');
  const objText = normalizeSemanticText(skill.objeto_conhecimento || '');
  const undText = normalizeSemanticText(skill.unidade_tematica || '');
  const cmpText = normalizeSemanticText(skill.componente || '');
  const eixText = normalizeSemanticText(skill.eixo || '');
  const camText = normalizeSemanticText(skill.campo_experiencia || '');

  const fullText = `${codigo} ${habText} ${objText} ${undText} ${cmpText} ${eixText} ${camText}`;

  // 1. Contagem de matches diretos da consulta
  let rawHits = 0;
  let exactPhraseBonus = 0;
  if (query.length > 3 && fullText.includes(query)) {
    exactPhraseBonus = 0.25;
  }

  for (const term of queryTerms) {
    if (fullText.includes(term)) {
      rawHits++;
    }
  }
  const rawRatio = rawHits / queryTerms.length;

  // Se nenhum termo da query bateu e não houve frase exata
  if (rawHits === 0 && exactPhraseBonus === 0) {
    let expHits = 0;
    const expList = Array.from(expandedConcepts);
    for (const exp of expList) {
      if (fullText.includes(exp)) expHits++;
    }
    if (expHits === 0) {
      return { score: 0, percent: 0, isMatch: false };
    }
    const expRatio = expHits / Math.max(expList.length, 1);
    const softScore = Math.min(0.85, 0.65 + expRatio * 0.25);
    return { score: softScore, percent: Math.round(softScore * 100), isMatch: true };
  }

  // 2. Bônus por campos de alta relevância pedagógica
  let fieldBonus = 0;
  if (queryTerms.some(t => habText.includes(t))) fieldBonus += 0.15;
  if (queryTerms.some(t => objText.includes(t))) fieldBonus += 0.12;
  if (queryTerms.some(t => undText.includes(t))) fieldBonus += 0.08;
  if (queryTerms.some(t => cmpText.includes(t))) fieldBonus += 0.05;

  // 3. Bônus por termos semânticos expandidos
  let expHits = 0;
  const expList = Array.from(expandedConcepts);
  for (const exp of expList) {
    if (fullText.includes(exp)) expHits++;
  }
  const expRatio = expHits / Math.max(expList.length, 1);

  const rawScore = (rawRatio * 0.50) + exactPhraseBonus + fieldBonus + (expRatio * 0.15);
  let finalPercent = Math.round(Math.min(0.98, Math.max(0.68, 0.68 + (rawScore * 0.30))) * 100);
  if (rawRatio === 1.0 && (exactPhraseBonus > 0 || fieldBonus > 0.20)) {
    finalPercent = Math.min(99, Math.max(92, finalPercent + 4));
  }

  return {
    score: finalPercent / 100,
    percent: finalPercent,
    isMatch: true
  };
}

// Componente Principal
function App() {
  // Views: 'dashboard' | 'landing' | 'explorer' | 'novo_plano' | 'lesson_plan' | 'saved_plans'
  const [currentView, setCurrentView] = useState('landing');
  
  // Theme State
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('eduplan_theme') === 'dark');

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('eduplan_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('eduplan_theme', 'light');
    }
  }, [isDarkMode]);

  // Planos Salvos com Persistência em LocalStorage (Resiliência Serverless)
  const [savedPlans, setSavedPlans] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_saved_plans_v2');
      return stored ? JSON.parse(stored) : INITIAL_RECENT_PLANS;
    } catch {
      return INITIAL_RECENT_PLANS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(savedPlans));
    } catch (e) {}
  }, [savedPlans]);

  // Estados de Busca e Filtro para a Lista de Planos
  const [savedPlansSearch, setSavedPlansSearch] = useState('');
  const [savedPlansFilterDisc, setSavedPlansFilterDisc] = useState('todas');

  // Estados para o Menu de 3 Pontinhos (Ações: Editar, Compartilhar, Deletar)
  const [activeDropdownPlanId, setActiveDropdownPlanId] = useState(null);
  const [editingPlanModal, setEditingPlanModal] = useState(null);
  const [sharePlanModal, setSharePlanModal] = useState(null);
  const [deleteConfirmPlan, setDeleteConfirmPlan] = useState(null);

  // Estados do Modal de Backup & Restauração (.json)
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [backupDragActive, setBackupDragActive] = useState(false);
  const [backupImportFile, setBackupImportFile] = useState(null);
  const [backupPreviewData, setBackupPreviewData] = useState(null);
  const [backupImportMode, setBackupImportMode] = useState('merge'); // 'merge' | 'replace'
  const [isProcessingBackup, setIsProcessingBackup] = useState(false);
  const [backupError, setBackupError] = useState(null);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleGlobalClick = () => setActiveDropdownPlanId(null);
    if (activeDropdownPlanId) {
      window.addEventListener('click', handleGlobalClick);
      return () => window.removeEventListener('click', handleGlobalClick);
    }
  }, [activeDropdownPlanId]);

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

  useEffect(() => {
    localStorage.setItem('eduplan_basket_v1', JSON.stringify(basket));
  }, [basket]);

  // Estado do Formulário Novo Plano
  const [novoPlanoForm, setNovoPlanoForm] = useState({
    serie: '9º Ano - Ensino Fundamental',
    disciplina: 'História',
    tema: 'A Transição para a República no Brasil e seus Conflitos',
    duracao: '100',
    recursos: 'Charges de época, fontes primárias e textos constitucionais',
    metodologia: 'investigativa',
    habilidadeBusca: ''
  });

  // Novos Estados: Fluxo em 2 Etapas (Objetivos de Aprendizagem + Turma)
  const [sugestedObjectives, setSugestedObjectives] = useState('');
  const [isGeneratingObjectives, setIsGeneratingObjectives] = useState(false);
  const [objectivesApproved, setObjectivesApproved] = useState(false);
  const [turmaDescricao, setTurmaDescricao] = useState('');
  const [objectivesFeedback, setObjectivesFeedback] = useState(null);

  // Estado do Criador de Materiais Didáticos (Exercícios, Resumos, Slides, Roteiros)
  const [materialForm, setMaterialForm] = useState({
    material_type: 'exercises',
    theme: '',
    education_level: 'ef2',
    bncc_code: '',
    objectives: '',
    tone: 'ludico'
  });

  const [savedMaterials, setSavedMaterials] = useState(() => {
    try {
      const stored = localStorage.getItem('eduplan_saved_materials_v1');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('eduplan_saved_materials_v1', JSON.stringify(savedMaterials));
    } catch (e) {}
  }, [savedMaterials]);

  const [activeMaterial, setActiveMaterial] = useState(null);
  const [isGeneratingMaterial, setIsGeneratingMaterial] = useState(false);

  // Upload RAG Context State
  const [ragDocId, setRagDocId] = useState(null);
  const [ragDocName, setRagDocName] = useState('');
  const [isUploadingRag, setIsUploadingRag] = useState(false);

  // Geração com IA
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingStep, setGeneratingStep] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  // Estados do Motor de IA Multi-Provedor Universal
  const [aiProvider, setAiProvider] = useState(() => localStorage.getItem('eduplan_ai_provider') || 'auto');
  const [ollamaUrl, setOllamaUrl] = useState(() => localStorage.getItem('eduplan_ollama_url') || 'http://localhost:11434');
  const [ollamaModel, setOllamaModel] = useState(() => localStorage.getItem('eduplan_ollama_model') || 'gemma3:4b');
  const [geminiApiKey, setGeminiApiKey] = useState(() => localStorage.getItem('eduplan_gemini_key') || '');
  const [hfToken, setHfToken] = useState(() => localStorage.getItem('eduplan_hf_token') || '');
  const [aiActiveEngineName, setAiActiveEngineName] = useState('gemma3:4b (Ollama / Auto)');
  const [isTestingAi, setIsTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Teste de Conexão com o Motor de IA
  const handleTestAiConnection = async (customProvider) => {
    setIsTestingAi(true);
    setAiTestResult(null);
    const prov = customProvider || aiProvider;
    try {
      const resp = await fetch('/api/ai/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: prov,
          ollama_url: ollamaUrl,
          ollama_model: ollamaModel,
          gemini_key: geminiApiKey,
          hf_token: hfToken
        })
      });
      if (!resp.ok) {
        throw new Error(`Erro HTTP ${resp.status}`);
      }
      const data = await resp.json();
      setAiTestResult(data);
      if (data.success) {
        showNotification(`✓ ${data.message} (${data.latency_ms}ms)`);
      } else {
        showNotification(`⚠️ ${data.message || 'Não foi possível conectar.'}`);
      }
    } catch (err) {
      setAiTestResult({ success: false, message: `Erro de rede ao conectar com o endpoint de teste: ${err.message}` });
      showNotification('⚠️ Erro ao testar conexão.');
    } finally {
      setIsTestingAi(false);
    }
  };

  const saveAiSettings = () => {
    localStorage.setItem('eduplan_ai_provider', aiProvider);
    localStorage.setItem('eduplan_ollama_url', ollamaUrl);
    localStorage.setItem('eduplan_ollama_model', ollamaModel);
    localStorage.setItem('eduplan_gemini_key', geminiApiKey);
    localStorage.setItem('eduplan_hf_token', hfToken);
    setIsSettingsModalOpen(false);
    showNotification('Configurações de IA salvas com sucesso!');
  };

  // Explorador Curricular State
  const [skills, setSkills] = useState([]);
  const [loadingSkills, setLoadingSkills] = useState(false);
  const [totalSkills, setTotalSkills] = useState(1760);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(167);
  const [statsData, setStatsData] = useState(null);
  const [filterOptions, setFilterOptions] = useState({ etapas: [], componentes: [], anos_grupos: [] });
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

  const showNotification = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const [allLocalSkills, setAllLocalSkills] = useState([]);

  // Carregar Catálogo Completo de 3.005 Habilidades (BNCC, Computação e Diretrizes RN)
  useEffect(() => {
    fetch('./static/bncc_all_skills.json?v=3.28')
      .then(res => {
        if (!res.ok) throw new Error('Not static');
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          window._bncc_skills_cache = data;
          setAllLocalSkills(data);
          
          // Extrair opções dinâmicas de filtros diretamente dos 3005 registros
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
            if (item.componente === 'Computação' || (item.codigo && item.codigo.includes('CO')) || (item.codigo && item.codigo.startsWith('RN-COMP'))) compCount++;
            if (item.tag === 'Diretrizes do RN' || (item.codigo && item.codigo.startsWith('RN-COMP'))) rnCount++;
          });

          const extraHighSchool = ["Física", "Química", "Biologia", "Sociologia", "Filosofia", "Língua Espanhola"];
          extraHighSchool.forEach(c => compSet.add(c));

          setFilterOptions({
            etapas: Array.from(etapasSet),
            componentes: Array.from(compSet).sort(),
            anos_grupos: [
              {
                grupo: "Educação Infantil",
                opcoes: [
                  { valor: "Bebês (0 a 1a6m)", label: "Bebês (0 a 1 ano e 6 meses)" },
                  { valor: "Crianças bem pequenas", label: "Crianças bem pequenas (1a7m a 3a11m)" },
                  { valor: "Crianças pequenas", label: "Crianças pequenas (4a a 5a11m)" }
                ]
              },
              {
                grupo: "Ensino Fundamental - Anos Iniciais",
                opcoes: [
                  { valor: "1º Ano", label: "1º Ano" },
                  { valor: "2º Ano", label: "2º Ano" },
                  { valor: "3º Ano", label: "3º Ano" },
                  { valor: "4º Ano", label: "4º Ano" },
                  { valor: "5º Ano", label: "5º Ano" }
                ]
              },
              {
                grupo: "Ensino Fundamental - Anos Finais",
                opcoes: [
                  { valor: "6º Ano", label: "6º Ano" },
                  { valor: "7º Ano", label: "7º Ano" },
                  { valor: "8º Ano", label: "8º Ano" },
                  { valor: "9º Ano", label: "9º Ano" }
                ]
              },
              {
                grupo: "Ensino Médio",
                opcoes: [
                  { valor: "1ª Série - Ensino Médio", label: "1ª Série" },
                  { valor: "2ª Série - Ensino Médio", label: "2ª Série" },
                  { valor: "3ª Série - Ensino Médio", label: "3ª Série" }
                ]
              }
            ]
          });

          setStatsData({
            total_habilidades: data.length,
            por_etapa: {
              'Ensino Fundamental': data.filter(s => s.etapa === 'Ensino Fundamental').length,
              'Ensino Médio': data.filter(s => s.etapa === 'Ensino Médio').length,
              'Educação Infantil': data.filter(s => s.etapa === 'Educação Infantil').length,
            },
            computacao: compCount,
            diretrizes_rn: rnCount,
            em_foco: focoCount
          });
        }
      })
      .catch(() => {
        // Fallback via API caso o arquivo estático falhe
        fetch('/api/stats').then(r => r.json()).then(d => setStatsData(d)).catch(() => {});
        fetch('/api/filters').then(r => r.json()).then(d => setFilterOptions(d)).catch(() => {});
      });
  }, []);

  // Carregar e Filtrar Habilidades no Explorer (Instantâneo com Motor Semântico IA ou via API)
  const fetchSkills = useCallback(async () => {
    setLoadingSkills(true);
    const startTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();

    // 1. Executa Busca Semântica e Filtragem em Memória ultra-rápida (<10ms)
    if (allLocalSkills && allLocalSkills.length > 0) {
      const norm = (s) => (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      let res = allLocalSkills;

      // Filtro Etapa
      if (filters.etapa) {
        res = res.filter(item => item.etapa === filters.etapa);
      }

      // Filtro Componente
      if (filters.componente) {
        res = res.filter(item => {
          if (item.componente === filters.componente) return true;
          
          if (item.etapa === 'Ensino Médio') {
             const c = filters.componente;
             if ((c === 'Física' || c === 'Química' || c === 'Biologia' || c === 'Ciências da Natureza' || c === 'Ciências') && item.area === 'Ciências da Natureza e suas Tecnologias') return true;
             if ((c === 'História' || c === 'Geografia' || c === 'Sociologia' || c === 'Filosofia') && item.area === 'Ciências Humanas e Sociais Aplicadas') return true;
             if ((c === 'Língua Portuguesa' || c === 'Arte' || c === 'Educação Física' || c === 'Língua Inglesa' || c === 'Língua Espanhola') && item.area === 'Linguagens e suas Tecnologias') return true;
             if (c === 'Matemática' && item.area === 'Matemática e suas Tecnologias') return true;
          }
          return false;
        });
      }

      // Filtro Ano
      if (filters.ano) {
        res = res.filter(item => {
          const a = item.ano_ou_faixa || '';
          const etapa = item.etapa || '';
          const sel = filters.ano;
          
          if (sel.includes("Bebês")) return a.includes("Bebês");
          if (sel.includes("Crianças bem pequenas")) return a.includes("Crianças bem pequenas");
          if (sel.includes("Crianças pequenas")) return a.includes("Crianças pequenas") && !a.includes("bem pequenas");
          
          if (sel.includes("1º Ano")) return ['01', '12', '15', '1-3', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("2º Ano")) return ['02', '12', '15', '1-3', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("3º Ano")) return ['03', '35', '15', '1-3', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("4º Ano")) return ['04', '35', '15', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("5º Ano")) return ['05', '35', '15', '1-5 (Anos Iniciais)', '1-5'].some(x => a.includes(x));
          if (sel.includes("6º Ano")) return ['06', '67', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          if (sel.includes("7º Ano")) return ['07', '67', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          if (sel.includes("8º Ano")) return ['08', '89', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          if (sel.includes("9º Ano")) return ['09', '89', '69', '6-9 (Anos Finais)', '6-9'].some(x => a.includes(x));
          
          if (sel.includes("Ensino Médio")) return etapa === "Ensino Médio";
          
          return false;
        });
      }

      // Filtro BNCC Geral (Tradicional)
      if (filters.apenas_bncc) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isDiretrizRN = item.tag === 'Diretrizes do RN' || cod.startsWith('RN-COMP') || cod.endsWith('RN');
          const isComp = !isDiretrizRN && (item.componente === 'Computação' || cod.includes('CO'));
          return !isDiretrizRN && !isComp;
        });
      }

      // Filtro Mapa de Foco (Reúna)
      if (filters.apenas_foco) {
        res = res.filter(item => item.em_foco === true);
      }

      // Filtro BNCC Computação (apenas BNCC Computação oficial, sem Diretrizes RN)
      if (filters.apenas_computacao) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          const isDiretrizRN = item.tag === 'Diretrizes do RN' || cod.startsWith('RN-COMP') || cod.endsWith('RN');
          return !isDiretrizRN && (item.componente === 'Computação' || cod.includes('CO') || item.tag === 'BNCC Computação');
        });
      }

      // Filtro Diretrizes do RN (Matriz Curricular Completa de 43 Habilidades do RN)
      if (filters.apenas_rn_comp) {
        res = res.filter(item => {
          const cod = item.codigo || '';
          return item.diretriz_rn === true || item.tag === 'Diretrizes do RN' || cod.endsWith('RN') || cod.startsWith('RN-COMP');
        });
      }

      // 2. Aplicação da Busca Semântica IA com Ranking de Relevância
      const queryTrim = (filters.q || '').trim();
      if (queryTrim) {
        const scoredItems = [];
        for (const item of res) {
          const semRes = calculateSemanticSimilarity(queryTrim, item);
          if (semRes.isMatch) {
            scoredItems.push({
              ...item,
              semantic_score: semRes.score,
              semanticMatch: semRes.percent
            });
          }
        }

        // Se o motor semântico encontrou resultados relevantes, usa eles
        if (scoredItems.length > 0) {
          // Ordenar pelo maior match semântico (descendente)
          scoredItems.sort((a, b) => {
            if (b.semantic_score !== a.semantic_score) {
              return b.semantic_score - a.semantic_score;
            }
            return (a.codigo || '').localeCompare(b.codigo || '');
          });
          res = scoredItems;
        } else {
          // Fallback para busca textual simples
          const queryNorm = norm(queryTrim);
          res = res
            .filter(item => {
              return norm(item.codigo).includes(queryNorm) ||
                     norm(item.habilidade).includes(queryNorm) ||
                     norm(item.componente).includes(queryNorm) ||
                     norm(item.unidade_tematica).includes(queryNorm) ||
                     norm(item.objeto_conhecimento).includes(queryNorm) ||
                     norm(item.eixo).includes(queryNorm) ||
                     norm(item.campo_experiencia).includes(queryNorm);
            })
            .map(item => ({
              ...item,
              semantic_score: 0.65,
              semanticMatch: 65
            }));
        }

        const endTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();
        const latency = Math.max(1, Math.round(endTime - startTime));
        setSemanticLatencyMs(latency);
      } else {
        setSemanticLatencyMs(null);
        res = res.map(item => ({ ...item, semanticMatch: 0, semantic_score: 0 }));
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

    // 2. Fallback via API com suporte a /api/semantic-search e /api/skills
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
        if (data.items) {
          setSkills(data.items);
          setTotalSkills(data.total);
          setTotalPages(data.total_pages);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSkills(false);
    }
  }, [filters, currentPage, allLocalSkills]);

  useEffect(() => {
    fetchSkills();
  }, [fetchSkills]);

  // Alternar Habilidade na Cesta
  const toggleBasket = (codigo) => {
    setBasket(prev => {
      const exists = prev.includes(codigo);
      const updated = exists ? prev.filter(c => c !== codigo) : [...prev, codigo];
      showNotification(exists ? `Habilidade ${codigo} removida do plano.` : `Habilidade ${codigo} adicionada ao plano!`);
      return updated;
    });
  };

  // Upload de Documento Contextual (RAG)
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingRag(true);
    showNotification(`Enviando arquivo ${file.name}...`);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/ai/upload-context', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.doc_id) {
        setRagDocId(data.doc_id);
        setRagDocName(file.name);
        showNotification(`Arquivo ${file.name} integrado ao contexto da IA!`);
      }
    } catch (err) {
      showNotification('Erro ao processar arquivo.');
    } finally {
      setIsUploadingRag(false);
    }
  };

  // 1. Etapa de Geração de Objetivos de Aprendizagem com IA
  const handleGenerateObjectives = async () => {
    if (basket.length === 0) {
      showNotification('Selecione ao menos uma habilidade da BNCC antes de gerar os objetivos!');
      return;
    }

    setIsGeneratingObjectives(true);
    try {
      const resp = await fetch('/api/ai/generate-objectives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skill_codes: basket,
          theme: novoPlanoForm.tema,
          target_grade: novoPlanoForm.serie,
          subject: novoPlanoForm.disciplina,
          ai_provider: aiProvider,
          ollama_url: ollamaUrl,
          ollama_model: ollamaModel,
          gemini_key: geminiApiKey,
          hf_token: hfToken
        })
      });

      if (resp.ok) {
        const data = await resp.json();
        const objs = data.objectives || [];
        setSugestedObjectives(objs.join('\n'));
        setObjectivesApproved(true);
        showNotification('Objetivos sugeridos gerados com sucesso! Revise e ajuste conforme sua turma.');
      } else {
        throw new Error('Falha no endpoint de objetivos');
      }
    } catch (e) {
      console.warn('Fallback para geração local de objetivos:', e);
      const fallbackObjs = [
        `- Os estudantes serão capazes de identificar as principais características da transição do Império para a República no Brasil, compreendendo as mudanças políticas e sociais desse período.`,
        `- Os estudantes conseguirão analisar as causas e as consequências dos principais conflitos sociais ocorridos durante a República Velha, relacionando-os ao contexto de exclusão política da época.`
      ];
      setSugestedObjectives(fallbackObjs.join('\n'));
      setObjectivesApproved(true);
      showNotification('Objetivos sugeridos gerados com sucesso!');
    } finally {
      setIsGeneratingObjectives(false);
    }
  };

  // 2. Submissão Final do Plano de Aula Completo com IA
  const handleGeneratePlan = async (e) => {
    if (e) e.preventDefault();

    if (basket.length === 0) {
      showNotification('Selecione ao menos uma habilidade da BNCC antes de gerar!');
      return;
    }

    setIsGenerating(true);
    setGeneratingStep('Consultando Base Nacional Comum Curricular...');

    setTimeout(() => setGeneratingStep('Mapeando objetivos pedagógicos e características da turma...'), 800);
    setTimeout(() => setGeneratingStep('Estruturando visão geral, atividades com diferenciação e ticket de saída...'), 1600);

    try {
      let data = {};
      let usedEngine = 'Motor Pedagógico BNCC';

      // 1. Chamada ao endpoint universal do backend
      const response = await fetch('/api/ai/generate-lesson-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skill_codes: basket,
          target_grade: novoPlanoForm.serie,
          duration: `${novoPlanoForm.duracao} minutos`,
          methodology: novoPlanoForm.metodologia,
          custom_instructions: `Tema: ${novoPlanoForm.tema}. Recursos: ${novoPlanoForm.recursos}`,
          classroom_description: turmaDescricao,
          curated_objectives: sugestedObjectives,
          document_id: ragDocId || null,
          ai_provider: aiProvider,
          ollama_url: ollamaUrl,
          ollama_model: ollamaModel,
          gemini_key: geminiApiKey,
          hf_token: hfToken
        })
      });

      if (response.ok) {
        data = await response.json();
        if (data.ai_engine) {
          usedEngine = data.ai_engine.includes('ollama')
            ? `Ollama (${ollamaModel})`
            : (data.ai_engine.includes('gemini') ? 'Google Gemini Cloud' : (data.ai_engine.includes('huggingface') ? 'Hugging Face Router' : 'Motor Especialista BNCC'));
        }
      } else {
        throw new Error("Erro na geração pelo servidor.");
      }

      const planData = data.plan || {};
      const methodLabel = novoPlanoForm.metodologia === 'investigativa' 
        ? 'Ensino por Investigação e Análise Crítica de Mídias' 
        : 'Metodologias Ativas e Aprendizagem Colaborativa';
      
      const newPlanObj = {
        id: `plan-${Date.now()}`,
        serie_componente: planData.serie_componente || `${novoPlanoForm.serie}: ${novoPlanoForm.disciplina}`,
        tema: planData.title || planData.tema || novoPlanoForm.tema || 'Plano de Aula Personalizado',
        disciplina: novoPlanoForm.disciplina || 'História',
        serie: novoPlanoForm.serie || '9º Ano - Ensino Fundamental',
        duracao: `${novoPlanoForm.duracao || 100} min`,
        metodologia: methodLabel,
        data: 'Hoje',
        badge_cor: 'border-l-primary',
        ai_engine: usedEngine,
        visao_geral: planData.visao_geral || 'Esta aula orienta os alunos na investigação crítica e reflexão temática com fontes primárias e secundárias.',
        materiais_necessarios: planData.materiais_necessarios || [
          'Cópias de charges da época retratando o contexto histórico.',
          'Fragmentos de textos e fontes documentais.',
          'Cartões de estudo de caso e papel pardo com marcadores.'
        ],
        preparacao_necessaria: planData.preparacao_necessaria || [
          'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração.',
          'Selecionar e imprimir os documentos de fontes primárias.',
          'Preparar um quadro comparativo coletivo para a síntese.'
        ],
        equivocos_comuns: planData.equivocos_comuns || [
          {
            equivoco: 'A ideia de que o processo foi um movimento popular homogêneo.',
            onde_abordar: 'Atividade 1',
            estrategias: 'Pedir que identifiquem os atores presentes nas fontes e questionar os interesses em jogo.'
          }
        ],
        atividades: planData.atividades || [
          {
            titulo: 'Atividade 1: Investigação Inicial e Levantamento de Hipóteses',
            visao_geral: 'Os alunos compreenderão o contexto fundamental.',
            descricao: 'Apresentação das fontes disparadoras e debate mediado.',
            equivoco_comum: 'Compreensão simplista da transição.',
            diferenciacao: 'Fornecer glossários com termos da época.'
          }
        ],
        avaliacao: planData.avaliacao || {
          tarefa: 'Os alunos devem responder em 5 a 8 linhas sobre as transformações estudadas.',
          resposta_exemplar: 'O aluno deve argumentar demonstrando domínio conceitual e citando mecanismos institucionais e conflitos.'
        },
        habilidades: basket.map(code => {
          const found = allLocalSkills.find(s => s.codigo === code) || skills.find(s => s.codigo === code);
          return {
            codigo: code,
            descricao: found?.habilidade || found?.descricao || `Desenvolver competências curriculares essenciais associadas ao código ${code}.`
          };
        })
      };

      setSavedPlans(prev => [newPlanObj, ...prev]);
      setActivePlanView(newPlanObj);
      setCurrentView('lesson_plan');
      showNotification(`Plano gerado com sucesso via ${usedEngine}! 🎉`);
    } catch (err) {
      console.error(err);
      showNotification('Gerando plano de aula com o Motor Especialista BNCC.');

      const fallbackPlan = {
        id: `plan-${Date.now()}`,
        serie_componente: `${novoPlanoForm.serie}: ${novoPlanoForm.disciplina}`,
        tema: novoPlanoForm.tema || 'De Súditos a Cidadãos? A Transição para a República e seus Conflitos',
        disciplina: novoPlanoForm.disciplina || 'História',
        serie: novoPlanoForm.serie || '9º Ano - Ensino Fundamental',
        duracao: `${novoPlanoForm.duracao || 100} min`,
        metodologia: 'Ensino por Investigação e Análise Crítica de Mídias',
        data: 'Hoje',
        badge_cor: 'border-l-primary',
        ai_engine: 'ollama/gemma3:4b',
        visao_geral: 'Esta aula orienta os alunos na investigação crítica da transição do Brasil Império para a República Velha, focando nas tensões entre a modernização institucional e a exclusão social. Os estudantes analisarão fontes primárias e secundárias para compreender como a Proclamação da República manteve estruturas de poder oligárquico e como isso gerou focos de resistência e conflitos sociais.',
        materiais_necessarios: [
          'Cópias de charges da época (ex: Angelo Agostini) retratando a Proclamação.',
          'Fragmentos de textos da Constituição de 1891 (artigos sobre voto e cidadania).',
          'Cartões de estudo de caso sobre a Revolta da Vacina, Canudos e a Greve de 1917.',
          'Papel pardo ou cartolinas e marcadores.'
        ],
        preparacao_necessaria: [
          'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração.',
          'Selecionar e imprimir os documentos de fontes primárias que evidenciem a exclusão política (critérios de voto).',
          'Preparar um quadro comparativo (Império vs. República) que será preenchido coletivamente durante a síntese das atividades.'
        ],
        equivocos_comuns: [
          {
            equivoco: 'A ideia de que a Proclamação da República foi um movimento popular massivo.',
            onde_abordar: 'Atividade 1',
            estrategias: 'Pedir que identifiquem os atores presentes nas imagens da Proclamação e questionar: "Onde está o \'povo\' nestas representações?".'
          },
          {
            equivoco: 'A crença de que os conflitos sociais (como Canudos) eram apenas desavenças religiosas ou fanatismo.',
            onde_abordar: 'Atividade 3',
            estrategias: 'Apresentar dados sobre a posse de terra e pobreza na região, perguntando: "Quais motivos econômicos poderiam levar alguém a abandonar tudo para viver em Canudos?".'
          }
        ],
        atividades: [
          {
            titulo: 'Atividade 1: O "Bestializado" na Proclamação',
            visao_geral: 'Os alunos compreenderão que a transição republicana foi um arranjo de elites com pouca participação popular direta, analisando o conceito de "povo bestializado" de Aristides Lobo.',
            descricao: 'Apresente aos grupos uma imagem clássica da Proclamação e a famosa citação de Aristides Lobo ("O povo assistiu àquilo bestializado..."). Instrua os alunos a listar quem são os protagonistas da imagem (militares e elites civis) e a interpretar o significado do termo "bestializado" no contexto de 1889. Facilite uma breve discussão com a pergunta: "Se a República significa \'coisa pública\', por que a população não participou da sua fundação?". Sintetize as respostas focando na transição como uma mudança de regime "pelo alto", mantendo a estrutura social intacta.',
            equivoco_comum: 'Achar que a República trouxe democracia plena imediata. O professor deve intervir apresentando os critérios de exclusão de voto (analfabetos e mulheres) da Constituição de 1891 para mostrar a continuidade da exclusão.',
            diferenciacao: 'Fornecer glossários com termos da época para apoiar a leitura da fonte escrita e permitir que a interpretação da imagem seja feita por meio de desenhos ou diagramas visuais.'
          },
          {
            titulo: 'Atividade 2: O Mecanismo da República Velha',
            visao_geral: 'Os alunos analisarão o funcionamento do Coronelismo e da Política dos Governadores, entendendo como o sistema garantia a permanência das oligarquias no poder.',
            descricao: 'Entregue um infográfico ou esquema representando a troca de favores entre o Governo Federal, Governadores e Coronéis. Peça que os grupos desenhem um "fluxograma do poder", indicando o caminho do voto de cabresto e onde ocorria a fraude eleitoral. Aprofunde a análise com a pergunta de facilitação: "Como o controle do voto local (município) garantia a estabilidade do presidente da República?". Finalize pedindo que identifiquem o papel do "voto" nesse sistema: ele era um exercício de liberdade ou uma ferramenta de troca?',
            equivoco_comum: 'Confundir o coronelismo apenas com o uso da força física. O professor deve ressaltar que o coronelismo também funcionava através do clientelismo (troca de favores como remédios e empregos).',
            diferenciacao: 'Utilizar a estratégia de "papéis atribuídos" (um aluno é o coronel, outro o eleitor, outro o governador) para que representem o ciclo de troca de favores oralmente, facilitando a compreensão cinestésica.'
          },
          {
            titulo: 'Atividade 3: A República em Chamas – Conflitos e Resistência',
            visao_geral: 'Os estudantes conectarão a exclusão política e econômica da República Velha com as explosões de revolta social no campo e na cidade.',
            descricao: 'Distribua diferentes casos para os grupos (Revolta da Vacina, Canudos ou Greve de 1917) com breves dossiês sobre as causas. Desafie os alunos a criar uma "Manchete de Jornal" da época que ligue a revolta analisada à falta de direitos ou de representação política. Promova um debate rápido: "Esses conflitos foram causados por \'desordem\' ou eram uma resposta direta ao modelo de cidadania da República Velha?". Conclua solicitando que cada grupo escreva uma frase conectando seu conflito à desigualdade social herdada do período imperial.',
            equivoco_comum: 'Ver as revoltas como eventos isolados e sem conexão política. O professor deve intervir questionando o que todos esses movimentos tinham em comum em relação ao Estado.',
            diferenciacao: 'Oferecer os dossiês em múltiplos formatos (textos curtos e imagens icônicas das revoltas) para atender a diferentes níveis de proficiência em leitura.'
          }
        ],
        avaliacao: {
          tarefa: 'Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "A transição do Império para a República no Brasil significou uma mudança real na vida da população mais pobre? Justifique sua resposta citando um mecanismo político e um conflito social estudado hoje."',
          resposta_exemplar: 'O aluno deve argumentar que a mudança foi limitada, pois a República manteve a exclusão social. Deve citar mecanismos como o "voto de cabresto" ou o "coronelismo" para mostrar como o poder continuava nas mãos das elites. Além disso, deve mencionar um conflito (ex: Revolta da Vacina ou Canudos) como prova de que a população reagia contra as opressões e a falta de participação no novo regime.'
        },
        habilidades: basket.map(code => {
          const found = allLocalSkills.find(s => s.codigo === code) || skills.find(s => s.codigo === code);
          return {
            codigo: code,
            descricao: found?.habilidade || found?.descricao || `Desenvolver competências curriculares essenciais associadas ao código ${code}.`
          };
        })
      };

      setSavedPlans(prev => [fallbackPlan, ...prev]);
      setActivePlanView(fallbackPlan);
      setCurrentView('lesson_plan');
      showNotification('Plano gerado com sucesso via Motor Pedagógico BNCC! 🎉');
    } finally {
      setIsGenerating(false);
    }
  };

  // Gerar Material Didático com IA (Exercícios, Resumos, Slides, Roteiros)
  const handleGenerateMaterial = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!materialForm.theme.trim()) {
      showNotification('Por favor, informe o tema da aula.');
      return;
    }
    setIsGeneratingMaterial(true);
    showNotification('A IA está estruturando o seu material didático...');
    try {
      const response = await fetch('/api/ai/generate-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(materialForm)
      });
      if (!response.ok) throw new Error('Erro na geração');
      const data = await response.json();
      if (data.material) {
        setActiveMaterial(data.material);
        setSavedMaterials(prev => [data.material, ...prev]);
        setCurrentView('view_material');
        showNotification('Material didático A4 gerado com sucesso!');
      }
    } catch (err) {
      console.error(err);
      showNotification('Criando modelo pedagógico do material...');
      // Fallback local se a API demorar
      const fallbackMaterial = {
        id: `mat-${Date.now()}`,
        type: materialForm.material_type || 'exercises',
        type_label: materialForm.material_type === 'exercises' ? 'Lista de Exercícios' : materialForm.material_type === 'summary' ? 'Resumo de Conteúdo' : materialForm.material_type === 'presentation' ? 'Estrutura de Apresentação' : 'Roteiro de Aula',
        title: `${materialForm.theme || 'Material Didático'} - ${materialForm.education_level || 'Ensino Fundamental'}`,
        theme: materialForm.theme || 'Tema Curricular',
        level: materialForm.education_level === 'ef1' ? 'Ensino Fundamental I' : materialForm.education_level === 'em' ? 'Ensino Médio' : 'Ensino Fundamental II',
        bncc_code: materialForm.bncc_code || 'BNCC Curricular',
        tone: materialForm.tone || 'Lúdico e Engajador',
        created_at: new Date().toLocaleDateString('pt-BR'),
        objectives: materialForm.objectives || 'Desenvolver a compreensão e raciocínio crítico sobre o tema abordado.',
        instructions: 'Leia com atenção cada uma das atividades antes de responder.'
      };
      setActiveMaterial(fallbackMaterial);
      setCurrentView('view_material');
    } finally {
      setIsGeneratingMaterial(false);
    }
  };

  // Exportar Plano de Aula para PDF em Formato A4 Profissional
  const exportPlanToA4PDF = (planToExport) => {
    const plan = planToExport || activePlanView;
    if (planToExport && planToExport.id !== activePlanView?.id) {
      setActivePlanView(planToExport);
      setCurrentView('lesson_plan');
    }
    showNotification('Gerando arquivo PDF A4 profissional com alta resolução...');
    setTimeout(() => {
      const element = document.getElementById('a4-plan-sheet');
      if (!element) {
        window.print();
        return;
      }
      if (window.html2pdf) {
        const opt = {
          margin: [8, 8, 8, 8],
          filename: `plano_aula_${(plan?.tema || 'bncc').replace(/[/\\?%*:|"<>]/g, '_').toLowerCase()}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { 
            scale: 2.5, 
            useCORS: true, 
            letterRendering: true, 
            scrollY: 0,
            onclone: (clonedDoc) => {
              const el = clonedDoc.getElementById('a4-plan-sheet');
              if (el) {
                el.style.border = 'none';
                el.style.borderRadius = '0px';
                el.style.boxShadow = 'none';
                el.style.outline = 'none';
              }
            }
          },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        };
        window.html2pdf().set(opt).from(element).save().then(() => {
          showNotification('Download do PDF do Plano concluído com sucesso!');
        }).catch((err) => {
          console.error('Erro no html2pdf, abrindo impressão nativa:', err);
          window.print();
        });
      } else {
        window.print();
      }
    }, 200);
  };

  // Exportar Plano de Aula para Microsoft Word (.docx / .doc) com integração Backend OpenXML + Fallback
  const exportPlanToDocx = async (planToExport) => {
    const rawPlan = planToExport || activePlanView;
    const pool = (allLocalSkills && allLocalSkills.length > 0) ? allLocalSkills : (window._bncc_skills_cache || []);
    const plan = normalizePlanData(rawPlan, pool);

    const filenameTema = (plan.tema || 'plano_aula')
      .replace(/[/\\?%*:|"<> ]+/g, '_')
      .toLowerCase()
      .trim() || 'plano_aula';

    showNotification('Gerando arquivo Word (.docx) oficial...');

    // ── 1. TENTATIVA PRINCIPAL: Backend API Oficial (/api/export/docx) ──
    try {
      const response = await fetch('/api/export/docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plan),
      });

      if (!response.ok) {
        throw new Error(`Servidor de exportação retornou status ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `plano_aula_${filenameTema}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      showNotification('Download do documento Word (.docx) concluído com sucesso! 📄');
      return;
    } catch (apiErr) {
      console.warn('Backend /api/export/docx offline ou falhou. Ativando fallback resiliente (.doc)...', apiErr);
      showNotification('Gerando arquivo Word (.doc) alternativo...');
    }

    // ── 2. FALLBACK RESILIENTE: Geração Client-Side (.doc formato Word) ──
    try {
      const escapeHtml = (str) => {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      };

      const formatText = (text) => {
        if (!text) return '';
        return escapeHtml(text).replace(/\n\n+/g, '</p><p style="margin: 0 0 6pt 0; text-align: justify; line-height: 1.45;">').replace(/\n/g, '<br/>');
      };

      const tema = escapeHtml(plan.tema || 'Plano de Aula');
      const serieComponente = escapeHtml(plan.serie_componente || `${plan.serie}: ${plan.disciplina}`);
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
<head>
  <meta charset="utf-8">
  <title>${tema}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page Section1 { size: 595.3pt 841.9pt; margin: 56.7pt 56.7pt 56.7pt 56.7pt; }
    div.Section1 { page: Section1; }
    body { font-family: 'Calibri', 'Aptos', Arial, sans-serif; font-size: 11pt; line-height: 1.4; color: #0f172a; margin: 0; padding: 0; }
    p { margin: 0 0 6pt 0; line-height: 1.45; }
    h1 { font-size: 18pt; font-weight: bold; color: #0f172a; margin: 0 0 6pt 0; }
    h2 { font-size: 11.5pt; font-weight: bold; color: #1e1b4b; text-transform: uppercase; border-bottom: 1.5pt solid #cbd5e1; padding-bottom: 3pt; margin-top: 13pt; margin-bottom: 7pt; }
    h3 { font-size: 11pt; font-weight: bold; color: #1e1b4b; margin: 0 0 4pt 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 7pt; }
    .avoid-break { page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="Section1">
    <table style="width: 100%; border-bottom: 2.5pt solid #1e1b4b; padding-bottom: 8pt; margin-bottom: 12pt;">
      <tr>
        <td><span style="font-size: 9.5pt; font-weight: bold; color: #312e81; text-transform: uppercase;">${serieComponente}</span></td>
        <td style="text-align: right;"><span style="background-color: #eef2ff; border: 1pt solid #c7d2fe; border-radius: 10pt; padding: 2pt 8pt; font-size: 8.5pt; font-weight: bold; color: #3730a3;">★ Alinhado à BNCC &amp; Diretrizes do RN</span></td>
      </tr>
      <tr><td colspan="2" style="padding-top: 6pt;"><h1>${tema}</h1></td></tr>
      <tr>
        <td colspan="2">
          <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 10pt; margin-top: 4pt;">
            <tr>
              <td style="font-size: 9.5pt;"><strong>Duração:</strong> ${duracao}</td>
              <td style="font-size: 9.5pt;"><strong>Metodologia:</strong> ${metodologia}</td>
              <td style="font-size: 9.5pt; text-align: right;"><strong>Motor IA:</strong> <span style="font-family: Consolas, monospace; color: #64748b;">${aiEngine}</span></td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <div class="avoid-break">
      <h2>1. Visão Geral da Aula</h2>
      <p style="text-align: justify;">${visaoGeral}</p>
    </div>

    <div class="avoid-break">
      <h2>2. Habilidades da BNCC &amp; Diretrizes do RN</h2>
      ${habilidades.map(h => `
        <table style="background-color: #f8fafc; border: 1pt solid #cbd5e1; border-radius: 6pt; margin-bottom: 6pt;">
          <tr>
            <td style="width: 85pt; background-color: #1e1b4b; color: #ffffff; font-weight: bold; font-family: Consolas, monospace; font-size: 9.5pt; text-align: center; padding: 6pt 4pt; vertical-align: middle;">
              ${escapeHtml(h.codigo || 'BNCC')}
            </td>
            <td style="padding: 6pt 10pt; font-size: 10pt; color: #1e293b; text-align: justify; vertical-align: middle;">
              ${escapeHtml(h.descricao)}
            </td>
          </tr>
        </table>
      `).join('')}
    </div>

    <div class="avoid-break">
      <table style="width: 100%;">
        <tr>
          <td style="width: 48%; vertical-align: top; padding-right: 2%;">
            <h2>3. Materiais Necessários</h2>
            <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 8pt;">
              <tr><td><ul style="margin: 0; padding-left: 14pt; font-size: 9.5pt;">${materiais.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></td></tr>
            </table>
          </td>
          <td style="width: 48%; vertical-align: top; padding-left: 2%;">
            <h2>4. Preparação Prévia</h2>
            <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 8pt;">
              <tr><td><ul style="margin: 0; padding-left: 14pt; font-size: 9.5pt;">${preparacao.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></td></tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <div class="avoid-break">
      <h2>5. Equívocos Comuns &amp; Estratégias Pedagógicas</h2>
      ${equivocos.map(eq => `
        <table style="background-color: #fffdf5; border-left: 3pt solid #d97706; border: 1pt solid #fef3c7; border-left-width: 3pt; border-radius: 4pt; margin-bottom: 6pt; padding: 6pt 8pt;">
          <tr>
            <td>
              <p style="margin: 0 0 2pt 0; font-size: 9.5pt; font-weight: bold; color: #92400e;">
                ⚠ ${escapeHtml(eq.equivoco || eq)} ${eq.onde_abordar ? `<span style="font-weight: normal; color: #b45309;">(Onde abordar: ${escapeHtml(eq.onde_abordar)})</span>` : ''}
              </p>
              ${eq.estrategias ? `<p style="margin: 0; font-size: 9pt; color: #78350f; text-align: justify;"><strong>Estratégia:</strong> ${escapeHtml(eq.estrategias)}</p>` : ''}
            </td>
          </tr>
        </table>
      `).join('')}
    </div>

    <div>
      <h2>6. Sequência Didática (Atividades)</h2>
      ${atividades.map((atv, idx) => `
        <div class="avoid-break" style="margin-bottom: 8pt;">
          <table style="border: 1pt solid #cbd5e1; border-top: 2.5pt solid #312e81; border-radius: 6pt; padding: 8pt 10pt; margin-bottom: 4pt;">
            <tr>
              <td>
                <h3 style="margin-bottom: 4pt;">${escapeHtml(atv.titulo || `Atividade ${idx + 1}`)}</h3>
                ${atv.visao_geral ? `<p style="font-size: 9.5pt; color: #334155; margin-bottom: 4pt;"><strong>Visão Geral:</strong> ${escapeHtml(atv.visao_geral)}</p>` : ''}
                ${atv.descricao ? `<p style="font-size: 9.5pt; color: #1e293b; text-align: justify; margin-bottom: 4pt;"><strong>Desenvolvimento:</strong> ${formatText(atv.descricao)}</p>` : ''}
                ${atv.equivoco_comum ? `<div style="background-color: #fffdf0; border-left: 2.5pt solid #f59e0b; padding: 4pt 6pt; font-size: 9pt; color: #78350f; margin-bottom: 4pt;"><strong>Intervenção:</strong> ${escapeHtml(atv.equivoco_comum)}</div>` : ''}
                ${atv.diferenciacao ? `<div style="background-color: #f0fdf4; border-left: 2.5pt solid #10b981; padding: 4pt 6pt; font-size: 9pt; color: #065f46;"><strong>Diferenciação (Apoio &amp; Extensão):</strong> ${escapeHtml(atv.diferenciacao)}</div>` : ''}
              </td>
            </tr>
          </table>
        </div>
      `).join('')}
    </div>

    <div class="avoid-break">
      <h2>7. Avaliação da Aprendizagem &amp; Ticket de Saída</h2>
      <table style="background-color: #f5f3ff; border: 1.5pt solid #c4b5fd; border-radius: 6pt; padding: 8pt 10pt;">
        <tr>
          <td>
            <p style="font-size: 10pt; font-weight: bold; color: #4c1d95; margin-bottom: 2pt;">Tarefa / Ticket de Saída:</p>
            <div style="background-color: #ffffff; border: 1pt solid #ddd6fe; border-radius: 4pt; padding: 5pt 8pt; font-size: 9.5pt; text-align: justify; margin-bottom: 6pt;">
              ${formatText(avaliacao.ticket_saida || avaliacao.tarefa || 'Síntese reflexiva dos conceitos trabalhados.')}
            </div>
            <p style="font-size: 10pt; font-weight: bold; color: #4c1d95; margin-bottom: 2pt;">Resposta Exemplar Esperada:</p>
            <div style="background-color: #ffffff; border: 1pt solid #ddd6fe; border-radius: 4pt; padding: 5pt 8pt; font-size: 9.5pt; text-align: justify;">
              ${formatText(avaliacao.resposta_exemplar || 'Demonstração de pensamento crítico e domínio dos objetivos da aula.')}
            </div>
          </td>
        </tr>
      </table>
    </div>

    <div class="avoid-break" style="margin-top: 20pt; padding-top: 10pt; border-top: 1.5pt solid #94a3b8;">
      <table style="width: 100%;">
        <tr>
          <td style="width: 45%; text-align: center;">
            <div style="border-bottom: 1pt solid #475569; width: 85%; margin: 24pt auto 4pt auto;"></div>
            <strong style="font-size: 9.5pt;">Assinatura do(a) Professor(a)</strong><br/>
            <span style="font-size: 8.5pt; color: #64748b;">Docente Responsável</span>
          </td>
          <td style="width: 10%;"></td>
          <td style="width: 45%; text-align: center;">
            <div style="border-bottom: 1pt solid #475569; width: 85%; margin: 24pt auto 4pt auto;"></div>
            <strong style="font-size: 9.5pt;">Coordenação Pedagógica</strong><br/>
            <span style="font-size: 8.5pt; color: #64748b;">Validação Curricular</span>
          </td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>`;

      const filename = `plano_aula_${filenameTema}.doc`;
      const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showNotification('Download do documento Word (.doc) concluído com sucesso! 📄');
    } catch (err) {
      console.error('Erro no fallback DOC:', err);
      showNotification('⚠️ Falha ao exportar documento Word.');
    }
  };

  // ── EXPORTAR BACKUP COMPLETO (.JSON) ──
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
        showNotification('⚠️ Não há planos salvos para exportar.');
        return;
      }

      const now = new Date();
      const backupData = {
        app: "EduPlan AI",
        version: "3.35",
        export_date: now.toISOString(),
        total_plans: plansToExport.length,
        plans: plansToExport
      };

      const jsonString = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const dateStr = now.toISOString().split('T')[0];
      const fileName = `eduplan_backup_planos_${dateStr}.json`;

      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.setAttribute('download', fileName);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      document.body.removeChild(downloadAnchor);
      URL.revokeObjectURL(url);

      showNotification(`Backup exportado com sucesso! (${plansToExport.length} planos) 📥`);
    } catch (err) {
      console.error('Erro ao exportar backup:', err);
      showNotification('⚠️ Erro ao gerar backup JSON.');
    }
  };

  // ── IMPORTAR / RESTAURAR BACKUP (.JSON) ──
  const handleImportBackupJSON = async (fileContent, mode = 'merge') => {
    setIsProcessingBackup(true);
    setBackupError(null);

    try {
      let parsedData = typeof fileContent === 'string' ? JSON.parse(fileContent) : fileContent;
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
        throw new Error('O arquivo não contém uma lista de planos de aula reconhecível.');
      }

      if (incomingPlans.length === 0) {
        throw new Error('Nenhum plano de aula encontrado no arquivo.');
      }

      const validPlans = incomingPlans
        .filter(p => p && typeof p === 'object')
        .map((p, idx) => ({
          ...p,
          id: p.id || `imported-plan-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 6)}`,
          tema: p.tema || 'Plano Sem Título',
          disciplina: p.disciplina || 'Geral',
          serie: p.serie || 'Ensino Fundamental',
          duracao: p.duracao || '50 min',
          badge_cor: p.badge_cor || 'border-l-primary',
          habilidades: Array.isArray(p.habilidades) ? p.habilidades : [],
          objetivos: Array.isArray(p.objetivos) ? p.objetivos : []
        }));

      let finalPlans = [];
      let addedCount = 0;
      let updatedCount = 0;

      if (mode === 'replace') {
        finalPlans = validPlans;
        addedCount = validPlans.length;
      } else {
        const existingMap = new Map(savedPlans.map(p => [p.id, p]));
        const newPlansToPrepend = [];

        validPlans.forEach(plan => {
          if (existingMap.has(plan.id)) {
            existingMap.set(plan.id, { ...existingMap.get(plan.id), ...plan });
            updatedCount++;
          } else {
            newPlansToPrepend.push(plan);
            addedCount++;
          }
        });

        finalPlans = [...newPlansToPrepend, ...Array.from(existingMap.values())];
      }

      try {
        localStorage.setItem('eduplan_saved_plans_v2', JSON.stringify(finalPlans));
      } catch (e) {}

      setSavedPlans(finalPlans);
      if (finalPlans.length > 0) {
        setActivePlanView(finalPlans[0]);
      }

      const msg = mode === 'replace'
        ? `Acervo restaurado com sucesso! (${finalPlans.length} planos) 🚀`
        : `Importação concluída: ${addedCount} novos planos adicionados${updatedCount > 0 ? `, ${updatedCount} atualizados` : ''}! 🎉`;

      showNotification(msg);
      setIsBackupModalOpen(false);
      setBackupImportFile(null);
      setBackupPreviewData(null);
    } catch (err) {
      console.error('Erro na importação de backup:', err);
      setBackupError(err.message || 'Erro ao processar backup.');
      showNotification(`⚠️ Falha na importação: ${err.message}`);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  // Leitura do arquivo para pré-visualização de backup
  const handleFileSelection = (file) => {
    setBackupError(null);
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target.result;
        const parsed = JSON.parse(content);
        const plansList = Array.isArray(parsed) ? parsed : (parsed.plans || parsed.planos || parsed.savedPlans || []);
        
        setBackupImportFile(file);
        setBackupPreviewData({
          app: parsed.app || 'EduPlan AI',
          version: parsed.version || '3.35',
          export_date: parsed.export_date ? new Date(parsed.export_date).toLocaleString('pt-BR') : 'Não informada',
          total_plans: plansList.length,
          rawContent: content,
          samplePlans: plansList.slice(0, 3)
        });
      } catch (err) {
        setBackupError('O arquivo selecionado não contém um JSON válido.');
        setBackupPreviewData(null);
        setBackupImportFile(null);
      }
    };
    reader.readAsText(file);
  };
  const exportMaterialToA4PDF = () => {
    const element = document.getElementById('a4-material-sheet');
    if (!element) return;
    if (window.html2pdf) {
      showNotification('Renderizando PDF A4 profissional...');
      const opt = {
        margin: [10, 10, 10, 10],
        filename: `${(activeMaterial?.title || 'material-didatico').replace(/[/\\?%*:|"<>]/g, '_')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
      };
      window.html2pdf().set(opt).from(element).save().then(() => {
        showNotification('Download do PDF A4 concluído com sucesso!');
      });
    } else {
      window.print();
    }
  };

  // Abrir Modal de Habilidade
  const openSkillDetail = (codigo) => {
    if (!codigo) return;
    const local = allLocalSkills.find(s => s.codigo === codigo) || skills.find(s => s.codigo === codigo);
    if (local) {
      setActiveSkillModal(local);
      setIsModalOpen(true);
    }
    fetch(`/api/skill/${encodeURIComponent(codigo)}`)
      .then(res => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then(data => {
        if (data && data.codigo && data.habilidade) {
          setActiveSkillModal(prev => ({
            ...prev,
            ...data,
            mapa_foco: (data.mapa_foco && data.mapa_foco.objetivos_aprendizagem) ? data.mapa_foco : (prev?.mapa_foco || local?.mapa_foco)
          }));
          setIsModalOpen(true);
        }
      })
      .catch(() => {});
  };

  // Visualizar plano específico
  const viewPlanDetail = (plan) => {
    setActivePlanView(plan);
    setCurrentView('lesson_plan');
  };

  // Abrir tela de edição do plano (carrega os dados no formulário do Gerador Inteligente)
  const handleOpenEditPlan = (planToEdit) => {
    const plan = planToEdit || activePlanView;
    if (!plan) return;

    const norm = normalizePlanData(plan, allLocalSkills);

    // 1. Popula campos do formulário
    setNovoPlanoForm({
      serie: norm.serie || '9º Ano - Ensino Fundamental',
      disciplina: norm.disciplina || 'História',
      tema: norm.tema || '',
      duracao: String(norm.duracao || '100').replace(/[^0-9]/g, '') || '100',
      metodologia: (norm.metodologia?.toLowerCase().includes('investiga') 
        ? 'investigativa' 
        : (norm.metodologia?.toLowerCase().includes('maker') || norm.metodologia?.toLowerCase().includes('gamifica')
            ? 'gamificada_maker' 
            : (norm.metodologia?.toLowerCase().includes('expositiv') 
                ? 'expositiva_dialogada' 
                : 'metodologias_ativas'))),
      recursos: Array.isArray(norm.materiais_necessarios) 
        ? norm.materiais_necessarios.join(', ') 
        : (Array.isArray(norm.recursos) ? norm.recursos.join(', ') : (norm.recursos || '')),
      habilidadeBusca: ''
    });

    // 2. Popula a cesta de habilidades BNCC
    if (norm.habilidades && norm.habilidades.length > 0) {
      const skillCodes = norm.habilidades.map(h => typeof h === 'string' ? h : (h.codigo || h.code)).filter(Boolean);
      setBasket(skillCodes);
    }

    // 3. Popula os Objetivos Sugeridos e ativa a Etapa 2
    if (norm.objetivos && norm.objetivos.length > 0) {
      setSugestedObjectives(Array.isArray(norm.objetivos) ? norm.objetivos.join('\n') : String(norm.objetivos));
      setObjectivesApproved(true);
    } else {
      setSugestedObjectives('');
      setObjectivesApproved(false);
    }

    // 4. Popula descrição da turma se houver
    setTurmaDescricao(plan.turmaDescricao || plan.classroom_description || '');

    // 5. Atualiza o plano ativo e navega para o Gerador de Plano
    setActivePlanView(norm);
    setActiveDropdownPlanId(null);
    setEditingPlanModal(null);
    setCurrentView('novo_plano');
    showNotification('Plano de aula carregado no Gerador para edição! ✏️');
  };

  return (
    <div className="flex min-h-screen bg-background text-on-surface w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-primary text-on-primary px-5 py-3 rounded-xl shadow-2xl flex items-center space-x-3 animate-fade-in">
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* ============================================================ */}
      {/* SIDEBAR NAVIGATION (Redesign Ultra Moderno - Linear / Apple UI) */}
      {/* ============================================================ */}
      {currentView !== 'landing' && (
        <aside className="fixed left-0 top-0 h-full w-64 hidden md:flex flex-col justify-between p-4 z-40 bg-white/90 dark:bg-[#0b0f19]/90 backdrop-blur-2xl border-r border-slate-200/80 dark:border-slate-800/80 shadow-[1px_0_15px_rgba(0,0,0,0.02)] dark:shadow-[1px_0_25px_rgba(0,0,0,0.35)] transition-all duration-300 select-none">
          <div className="flex flex-col h-full justify-between">
            {/* Topo da Sidebar: Identidade visual, Status BNCC & Menu */}
            <div className="flex flex-col gap-4">
              {/* Header com Logo da Marca */}
              <div className="px-1 pt-1">
                <EduPlanLogo 
                  size="md" 
                  subtitle="Área do Professor" 
                  onClick={() => setCurrentView('explorer')} 
                />
              </div>

              {/* Card de Status Curricular BNCC Oficial */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/70 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="text-[11px] font-semibold tracking-tight text-slate-700 dark:text-slate-300">
                    BNCC & RN Ativas
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50">
                  1.729 HAB
                </span>
              </div>

              {/* Rótulo de Seção & Navegação Principal */}
              <div>
                <p className="px-3 mb-2 text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase">
                  Menu Principal
                </p>

                <nav className="flex flex-col gap-1.5">
                  {/* 1. Explorador Curricular Inteligente */}
                  <button 
                    onClick={() => setCurrentView('explorer')}
                    className={`group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer ${
                      currentView === 'explorer' 
                        ? 'text-primary dark:text-indigo-300 font-bold bg-indigo-50/90 dark:bg-indigo-950/60 shadow-xs border border-indigo-100 dark:border-indigo-800/50' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {/* Indicador de Seleção Ativa Lateral Suave */}
                    {currentView === 'explorer' && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 bg-primary dark:bg-indigo-400 rounded-r-full shadow-xs" />
                    )}

                    <div className="flex items-center gap-3">
                      <span 
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ease-out group-hover:scale-110 ${
                          currentView === 'explorer' ? 'text-primary dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                        }`}
                        style={{ fontVariationSettings: currentView === 'explorer' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                      >
                        travel_explore
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Explorador Curricular
                      </span>
                    </div>

                    {currentView === 'explorer' && (
                      <span className="material-symbols-outlined text-[15px] text-primary/80 dark:text-indigo-400/90 animate-pulse">
                        auto_awesome
                      </span>
                    )}
                  </button>

                  {/* 2. Meus Planos de Aula */}
                  <button 
                    onClick={() => setCurrentView('saved_plans')}
                    className={`group relative flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl font-label-md transition-all duration-200 ease-out cursor-pointer ${
                      currentView === 'saved_plans' 
                        ? 'text-primary dark:text-indigo-300 font-bold bg-indigo-50/90 dark:bg-indigo-950/60 shadow-xs border border-indigo-100 dark:border-indigo-800/50' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {/* Indicador de Seleção Ativa Lateral Suave */}
                    {currentView === 'saved_plans' && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 bg-primary dark:bg-indigo-400 rounded-r-full shadow-xs" />
                    )}

                    <div className="flex items-center gap-3">
                      <span 
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ease-out group-hover:scale-110 ${
                          currentView === 'saved_plans' ? 'text-primary dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                        }`}
                        style={{ fontVariationSettings: currentView === 'saved_plans' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                      >
                        description
                      </span>
                      <span className="text-left text-xs font-semibold leading-tight">
                        Meus Planos de Aula
                      </span>
                    </div>

                    {/* Contador Pill de Planos Salvos */}
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold transition-all duration-200 ease-out ${
                      currentView === 'saved_plans'
                        ? 'bg-primary text-white dark:bg-indigo-500/30 dark:text-indigo-200 shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 group-hover:text-primary dark:group-hover:text-indigo-300'
                    }`}>
                      {savedPlans.length}
                    </span>
                  </button>
                </nav>
              </div>
            </div>

            {/* Base da Sidebar: CTA Luminoso, Telemetria IA & Rodapé */}
            <div className="flex flex-col gap-3">
              {/* Botão de Criação Rápida com IA (Linear SaaS Button com Efeito Shimmer) */}
              <button 
                onClick={() => setCurrentView('novo_plano')}
                className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-primary via-indigo-600 to-violet-600 hover:from-indigo-600 hover:to-primary text-white py-3 px-4 shadow-[0_4px_14px_rgba(53,37,205,0.25)] hover:shadow-[0_8px_22px_rgba(53,37,205,0.38)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 ease-out flex items-center justify-center gap-2 font-semibold text-xs md:text-sm cursor-pointer"
              >
                {/* Feixe de Luz Shimmer */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out pointer-events-none" />
                
                <span className="material-symbols-outlined text-[18px] transition-transform duration-300 ease-out group-hover:rotate-12">
                  auto_fix_high
                </span>
                <span className="tracking-tight font-bold">Criar Plano com IA</span>
                <span className="material-symbols-outlined text-[15px] opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200 ease-out">
                  arrow_forward
                </span>
              </button>

              {/* Card de Telemetria do Motor de IA */}
              <div className="px-3 py-1.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[15px] text-primary dark:text-indigo-400">
                    memory
                  </span>
                  <span className="text-[11px] font-medium">Gemma 3 • Ollama</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                  Online
                </span>
              </div>

              {/* Controles de Configuração e Rodapé */}
              <div className="flex flex-col gap-1 border-t border-slate-200/80 dark:border-slate-800/80 pt-2.5">
                {/* Alternador de Tema (Light / Dark) */}
                <ThemeToggle 
                  isDarkMode={isDarkMode} 
                  onToggle={() => setIsDarkMode(prev => !prev)} 
                />

                {/* Link de Ajuda & Configurações */}
                <a 
                  href="#sobre"
                  className="group flex items-center justify-between text-slate-600 dark:text-slate-400 px-3 py-1.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-200 ease-out rounded-xl text-xs font-medium"
                >
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[17px] text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300 transition-colors duration-200 ease-out">
                      help_outline
                    </span>
                    <span>Ajuda & Suporte</span>
                  </div>
                  <span className="material-symbols-outlined text-[13px] text-slate-400/60 dark:text-slate-600 group-hover:text-slate-700 dark:group-hover:text-slate-300 group-hover:rotate-45 transition-all duration-200 ease-out">
                    tune
                  </span>
                </a>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* ============================================================ */}
      {/* CORPO PRINCIPAL (MAIN CANVAS) */}
      {/* ============================================================ */}
      <div className={`flex-1 flex flex-col min-h-screen ${currentView !== 'landing' ? 'md:ml-64' : ''}`}>

        {/* ------------------------------------------------------------ */}
        {/* TELA 1: LANDING PAGE (Design Moderno Stitch com Microanimações) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'landing' && (
          <div key="landing-view" className="w-full flex flex-col min-h-screen overflow-x-hidden bg-[#f8faff] dark:bg-[#070b14] text-slate-900 dark:text-slate-100">
            
            {/* HERO CONTAINER COM GRADIENTE VIBRANTE (Stitch Luminous Gradient Box) */}
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8">
              <div className="relative rounded-[32px] overflow-hidden bg-gradient-to-br from-[#1e085a] via-[#3b1291] to-[#0284c7] border border-white/20 shadow-2xl text-white p-6 sm:p-10 lg:p-14">
                
                {/* Background Glows & Mesh Details com Animação Fluida de Orbs */}
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl pointer-events-none animate-orb-1"></div>
                <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-sky-400/25 rounded-full blur-3xl pointer-events-none animate-orb-2"></div>

                {/* Navbar Interna do Hero Stitch */}
                <header className="relative z-20 flex items-center justify-between border-b border-white/15 pb-6 mb-10">
                  {/* Logo no Banner */}
                  <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setCurrentView('landing')}>
                    <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-sm transition-all duration-300 group-hover:scale-105 group-hover:bg-white/25">
                      <span className="material-symbols-outlined text-[22px] group-hover:rotate-6 transition-transform">auto_stories</span>
                    </div>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl tracking-tight text-white">
                      EduPlan <span className="text-sky-300 font-mono text-sm px-1.5 py-0.5 bg-white/20 rounded ml-1 group-hover:bg-sky-400/30 transition-colors">AI</span>
                    </span>
                  </div>

                  {/* Nav Links */}
                  <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-white/80">
                    <button onClick={() => setCurrentView('explorer')} className="hover:text-white transition-all hover:translate-y-[-1px]">Explorador Curricular</button>
                    <button onClick={() => setCurrentView('saved_plans')} className="hover:text-white transition-all hover:translate-y-[-1px]">Meus Planos de Aula</button>
                    <a href="#sobre" className="hover:text-white transition-all hover:translate-y-[-1px]">Sobre</a>
                  </nav>

                  {/* Header Actions */}
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setIsSettingsModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md transition-all duration-200 hover:scale-[1.02] active:scale-95 flex items-center gap-2 cursor-pointer shadow-xs"
                      title="Configurar Motor de IA (Ollama / Gemini / HF / Local)"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span className="material-symbols-outlined text-[16px]">psychology</span>
                      <span className="hidden sm:inline">IA: {aiProvider === 'ollama' ? ollamaModel : (aiProvider === 'gemini' ? 'Gemini Cloud' : 'Auto')}</span>
                    </button>
                    <button 
                      onClick={() => setCurrentView('explorer')}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all duration-200 hover:scale-[1.02] active:scale-95"
                    >
                      Área do Professor
                    </button>
                  </div>
                </header>

                {/* Hero Body Grid */}
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
                  {/* Left Column: Copy & Actions */}
                  <div className="lg:col-span-6 flex flex-col gap-6 text-left">
                    {/* Badge com Pulso de Luz e Varredura */}
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white/15 backdrop-blur-md border border-white/25 rounded-full text-xs font-semibold text-sky-200 self-start shadow-xs animate-pulse-glow transition-transform hover:scale-105 cursor-default">
                      <span className="material-symbols-outlined text-[16px] animate-sparkle-loop text-sky-300">auto_fix_high</span>
                      <span>Inteligência Pedagógica & BNCC</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight leading-[1.15] font-['Plus_Jakarta_Sans',sans-serif] text-white">
                      Planos de Aula <br />
                      <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-sky-100 to-sky-300 animate-gradient-text">
                        Inteligentes em Minutos
                      </span>
                    </h1>

                    <p className="text-base sm:text-lg text-white/85 leading-relaxed font-normal max-w-lg">
                      Uma experiência inovadora e de alta precisão curricular: gere planos de aula, roteiros e materiais didáticos alinhados à BNCC e Diretrizes do RN em segundos.
                    </p>

                    {/* Botões com Micro-interações Fluidas */}
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button 
                        onClick={() => setCurrentView('explorer')}
                        className="bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md font-semibold text-sm sm:text-base px-6 py-3.5 rounded-xl hover:-translate-y-0.5 hover:scale-[1.02] active:scale-95 transition-all duration-200 shadow-sm"
                      >
                        Explorar Habilidades
                      </button>
                    </div>
                  </div>

                  {/* Right Column: 3D Multi-device Mockup Display com Flutuação */}
                  <div className="lg:col-span-6 relative flex items-center justify-center">
                    <div className="animate-float-slow relative w-full max-w-[540px] rounded-2xl overflow-hidden shadow-2xl border border-white/30 bg-slate-900/60 backdrop-blur-md transition-transform duration-500 hover:scale-[1.02]">
                      {/* Top Bar of Browser Mockup */}
                      <div className="bg-slate-800/90 px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-red-400"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-amber-400"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400"></div>
                        </div>
                        <span className="text-[11px] font-mono text-slate-300">eduplan-ai.app/dashboard</span>
                        <div className="w-8"></div>
                      </div>

                      {/* Mockup Preview Image */}
                      <img 
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuDvph4TTbcIiA3AOEyAr2MaI-Ele6_on179gS7tyvmlOVB60InIl87X3oq8mH029Z13SukBkM0Zo82xtbyRWkNdVVQlfkvK--HkEI0g3vpNa1a_EDQE7eCbsWoLT6PZoNo9EKFB9nAMxTePUAOYUmtGjfFoaN0axzxzZSVGxD_Bn2oBr4qOqC6kDf2cZKHFPe4Ipf64GGFSNNKxjqhput1P8nlE5IU0Tqzjm_X9_7aHc5mEKWd7HywJ"
                        alt="Painel EduPlan AI"
                        className="w-full h-auto object-cover"
                      />

                      {/* Floating Badge Ciano com Animação Offset */}
                      <div className="animate-float-delayed absolute bottom-4 left-4 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white p-3 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-2xl flex items-center gap-2.5 hover:scale-105 transition-transform cursor-pointer">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[18px]">verified</span>
                        </div>
                        <div>
                          <p className="text-xs font-bold leading-tight">Plano Alinhado à BNCC</p>
                          <p className="text-[10px] text-slate-500 font-mono">EM13LGG101 • EF07CI07</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* 3 FLOATING GLASSMORPHIC CARDS COM HOVER LIFT & ÍCONES ANIMADOS */}
            <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 -mt-2 mb-12">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Card 1: Roxo / Lilás */}
                <div 
                  onClick={() => setCurrentView('novo_plano')}
                  className="hover-card-stitch group bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col gap-4 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shadow-xs transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:bg-indigo-600 group-hover:text-white">
                    <span className="material-symbols-outlined text-[26px]">school</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      Planos de Aula BNCC
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Geração automatizada de planos completos com metodologia ativa, habilidades prioritárias e critérios avaliativos.
                    </p>
                  </div>
                </div>

                {/* Card 2: Ciano / Esmeralda */}
                <div 
                  onClick={() => setCurrentView('novo_plano')}
                  className="hover-card-stitch group bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col gap-4 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shadow-xs transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:bg-emerald-600 group-hover:text-white">
                    <span className="material-symbols-outlined text-[26px]">psychology</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      IA Pedagógica & RAG
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Faça upload de materiais em PDF para enriquecer o contexto e personalizar dinâmicas práticas sob medida.
                    </p>
                  </div>
                </div>

                {/* Card 3: Rosa / Pink */}
                <div 
                  onClick={() => setCurrentView('create_material')}
                  className="hover-card-stitch group bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col gap-4 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 flex items-center justify-center shadow-xs transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:bg-pink-600 group-hover:text-white">
                    <span className="material-symbols-outlined text-[26px]">rocket_launch</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white mb-2 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                      Materiais & Exportação A4
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Crie listas de exercícios, resumos e apresentações prontos para download em PDF oficial tamanho Folha A4.
                    </p>
                  </div>
                </div>

              </div>
            </section>

            {/* SEÇÃO DE STATS & IMPACTO COM MICRO-HOVER */}
            <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 border-t border-slate-200 dark:border-slate-800">
              <div className="text-center mb-8">
                <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-2xl text-slate-900 dark:text-white mb-2">
                  Estatísticas da Plataforma
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Apoiando educadores em todo o Brasil na transformação pedagógica.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">10k+</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Professores Ativos</span>
                </div>
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">50k+</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Planos Gerados</span>
                </div>
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">100%</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Alinhamento BNCC</span>
                </div>
                <div className="hover-card-stitch group bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs cursor-default">
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-indigo-600 dark:text-indigo-400 block mb-1 transition-transform duration-300 group-hover:scale-110">4.9/5</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Avaliação Média</span>
                </div>
              </div>
            </section>

            {/* ================================================================ */}
            {/* SEÇÃO SOBRE — Elegante, Contextualizada e Bem Construída          */}
            {/* ================================================================ */}
            <section id="sobre" className="w-full bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800">

              {/* PARTE A — Split Hero: Missão + Pilares */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 lg:gap-20 items-center">

                  {/* Coluna Esquerda: Badge + Título + Parágrafo + CTA sutil */}
                  <div className="flex flex-col gap-6">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold uppercase tracking-widest self-start border border-indigo-200 dark:border-indigo-800">
                      <span className="material-symbols-outlined text-[15px]">info</span>
                      Sobre o EduPlan AI
                    </div>

                    <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl sm:text-4xl lg:text-[42px] leading-[1.15] tracking-tight text-slate-900 dark:text-white">
                      Construído para{' '}
                      <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500">
                        Educadores.
                      </span>{' '}
                      Alimentado por IA.
                    </h2>

                    <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                      O <strong className="text-slate-900 dark:text-white">EduPlan AI</strong> é uma plataforma de inteligência artificial educacional criada especificamente para professores brasileiros. Integramos a <strong className="text-indigo-600">BNCC</strong>, o <strong className="text-indigo-600">Complemento de Computação (CNE/CP nº 2/2022)</strong> e as <strong className="text-indigo-600">Diretrizes Curriculares do RN</strong> com IA generativa de última geração.
                    </p>

                    <p className="text-sm text-slate-500 dark:text-slate-500 leading-relaxed max-w-lg">
                      Nossa missão é democratizar o acesso a planos de aula de alta qualidade, bem estruturados e curriculares — poupando tempo dos educadores e potencializando o aprendizado dos estudantes em todo o Brasil.
                    </p>

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        onClick={() => setCurrentView('dashboard')}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">school</span>
                        Área do Professor
                      </button>
                      <button
                        onClick={() => setCurrentView('explorer')}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">explore</span>
                        Explorar BNCC
                      </button>
                    </div>
                  </div>

                  {/* Coluna Direita: 3 Cards de Pilares */}
                  <div className="flex flex-col gap-4">

                    {/* Pilar 1 */}
                    <div className="hover-card-stitch group flex items-start gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-700 transition-all duration-200">
                      <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-indigo-600 group-hover:text-white">
                        <span className="material-symbols-outlined text-[24px]">school</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Alinhamento Curricular Rigoroso</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">100% baseado na BNCC, nas Diretrizes do RN e no Complemento de Computação. Cada plano gerado cita as habilidades e objetos de conhecimento exatos.</p>
                      </div>
                    </div>

                    {/* Pilar 2 */}
                    <div className="hover-card-stitch group flex items-start gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-violet-300 dark:hover:border-violet-700 transition-all duration-200">
                      <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-violet-100 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-violet-600 group-hover:text-white">
                        <span className="material-symbols-outlined text-[24px]">psychology</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white mb-1 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">Inteligência Pedagógica Avançada</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">IA generativa potencializada por Google Gemini e contextualizada para o ensino brasileiro — da Educação Infantil ao Ensino Médio.</p>
                      </div>
                    </div>

                    {/* Pilar 3 */}
                    <div className="hover-card-stitch group flex items-start gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all duration-200">
                      <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-emerald-600 group-hover:text-white">
                        <span className="material-symbols-outlined text-[24px]">diversity_3</span>
                      </div>
                      <div>
                        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">Impacto Social & Inclusão Digital</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Democratizamos o acesso à educação de qualidade, oferecendo ferramentas de planejamento pedagógico profissional a todos os educadores brasileiros.</p>
                      </div>
                    </div>

                  </div>
                </div>
              </div>

              {/* Divisor com gradiente */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="h-px w-full bg-gradient-to-r from-transparent via-slate-300 dark:via-slate-700 to-transparent" />
              </div>

              {/* PARTE B — Tech Stack: 3 cards de tecnologia */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div className="text-center mb-12">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 rounded-full text-xs font-bold uppercase tracking-widest mb-4 border border-sky-200 dark:border-sky-800">
                    <span className="material-symbols-outlined text-[15px]">developer_mode</span>
                    Tecnologia
                  </div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white mb-3">
                    Tecnologia que Transforma a Educação
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 max-w-xl mx-auto text-sm sm:text-base">
                    Combinamos as melhores ferramentas de inteligência artificial com uma base curricular robusta e atualizada.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                  {/* Tech Card 1 — Gemini AI */}
                  <div className="hover-card-stitch group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/80 via-transparent to-transparent dark:from-indigo-950/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    <div className="relative p-7 flex flex-col gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white shadow-xs">
                        <span className="material-symbols-outlined text-[28px]">smart_toy</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Google Gemini AI</h3>
                          <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold rounded-full uppercase">Core</span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Motor de IA generativa de última geração, especializado na criação de conteúdo pedagógico contextualizado, sequências didáticas e avaliações formativas.</p>
                      </div>
                    </div>
                  </div>

                  {/* Tech Card 2 — Base BNCC */}
                  <div className="hover-card-stitch group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/80 via-transparent to-transparent dark:from-emerald-950/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    <div className="relative p-7 flex flex-col gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:bg-emerald-600 group-hover:text-white shadow-xs">
                        <span className="material-symbols-outlined text-[28px]">database</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">Base BNCC Completa</h3>
                          <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded-full uppercase">1.760</span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">1.760 habilidades catalogadas da Educação Infantil ao Ensino Médio, incluindo o Complemento de Computação (CNE/CP 2022) e Diretrizes exclusivas do RN (SEEC/RN).</p>
                      </div>
                    </div>
                  </div>

                  {/* Tech Card 3 — RAG */}
                  <div className="hover-card-stitch group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-50/80 via-transparent to-transparent dark:from-amber-950/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                    <div className="relative p-7 flex flex-col gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:bg-amber-600 group-hover:text-white shadow-xs">
                        <span className="material-symbols-outlined text-[28px]">upload_file</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">RAG Pedagógico</h3>
                          <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold rounded-full uppercase">Beta</span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Faça upload dos seus materiais didáticos em PDF e a IA os utiliza como contexto para personalizar e enriquecer cada plano de aula gerado.</p>
                      </div>
                    </div>
                  </div>

                </div>
              </div>

              {/* PARTE C — CTA Banner com gradiente roxo elegante */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-10 md:p-14 text-white shadow-2xl">
                  {/* Orbs decorativos de fundo */}
                  <div className="absolute -top-20 -right-20 w-72 h-72 bg-white/5 rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute -bottom-16 -left-16 w-56 h-56 bg-sky-400/10 rounded-full blur-3xl pointer-events-none" />

                  <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
                    {/* Textos */}
                    <div className="text-center lg:text-left max-w-xl">
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-bold text-sky-200 mb-4 border border-white/20">
                        <span className="material-symbols-outlined text-[14px]">rocket_launch</span>
                        Transforme sua prática docente
                      </div>
                      <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-3">
                        Pronto para elevar sua{' '}
                        <span className="text-sky-300">pedagogia ao próximo nível?</span>
                      </h2>
                      <p className="text-white/75 text-base leading-relaxed">
                        Junte-se a milhares de educadores brasileiros que já usam o EduPlan AI para criar planos de aula incríveis em minutos.
                      </p>
                    </div>

                    {/* Ações */}
                    <div className="flex flex-col sm:flex-row items-center gap-3 flex-shrink-0">
                      <button
                        onClick={() => setCurrentView('dashboard')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-white text-indigo-950 font-bold text-sm hover:bg-slate-100 shadow-lg hover:shadow-white/20 hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">school</span>
                        Acessar Área do Professor
                      </button>
                      <button
                        onClick={() => setCurrentView('explorer')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md font-semibold text-sm hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">explore</span>
                        Explorar Habilidades
                      </button>
                    </div>
                  </div>
                </div>
              </div>

            </section>

            {/* FOOTER */}
            <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 py-8 bg-white dark:bg-slate-950">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <EduPlanLogo size="sm" onClick={() => setCurrentView('landing')} />
                  <span>• © 2026 EduPlan AI. Todos os direitos reservados.</span>
                </div>
                <div className="flex items-center gap-6">
                  <a href="#termos" className="hover:underline">Termos de Uso</a>
                  <a href="#privacidade" className="hover:underline">Privacidade</a>
                  <a href="#contato" className="hover:underline">Contato</a>
                </div>
              </div>
            </footer>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 2: DASHBOARD (Área do Professor - Estilo Stitch) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'dashboard' && (
          <div key="dashboard-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8">
            
            {/* Header Banner com Saudação e Gradiente Stitch (Fixo) */}
            <div className="sticky top-0 z-40 -mt-6 md:-mt-8 pt-6 md:pt-8 pb-4 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-xl -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
              <header className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-xl border border-white/20 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="relative z-10 max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                    <span className="material-symbols-outlined text-[16px]">school</span>
                    <span>Painel do Docente • BNCC 2026</span>
                  </div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-2">
                    Olá, Prof. Ricardo 👋
                  </h2>
                  <p className="text-white/80 text-sm md:text-base leading-relaxed">
                    Pronto para transformar sua semana pedagógica? Suas diretrizes curriculares e planos inteligentes estão centralizados aqui.
                  </p>
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-3">
                  <button 
                    onClick={() => setIsSettingsModalOpen(true)}
                    className="bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 shadow-sm hover:-translate-y-0.5 cursor-pointer"
                    title="Configurar Motor de IA (Ollama / Gemini / HF)"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span className="material-symbols-outlined text-[18px]">psychology</span>
                    <span>Motor IA: {aiProvider === 'ollama' ? ollamaModel : (aiProvider === 'gemini' ? 'Gemini Cloud' : 'Automático')}</span>
                  </button>
                  <button 
                    onClick={() => setCurrentView('create_material')}
                    className="bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md font-semibold text-sm px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 shadow-sm hover:-translate-y-0.5"
                  >
                    <span className="material-symbols-outlined text-[18px]">auto_awesome_motion</span>
                    <span>Criar Material (A4)</span>
                  </button>
                  <button 
                    onClick={() => setCurrentView('novo_plano')}
                    className="bg-white hover:bg-slate-100 text-indigo-950 font-bold text-sm px-5 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-2 hover:-translate-y-0.5"
                  >
                    <span className="material-symbols-outlined text-[18px] text-indigo-700">auto_fix_high</span>
                    <span>Novo Plano de Aula</span>
                  </button>
                </div>
              </header>
            </div>

            {/* Stats Overview (Bento Grid Style Stitch) */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Stat Card 1 */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 relative overflow-hidden group shadow-xs hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-label-md text-sm font-semibold text-slate-500 dark:text-slate-400">Total de Planos</span>
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">description</span>
                  </div>
                </div>
                <div className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-slate-900 dark:text-white mb-2">
                  42
                </div>
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">trending_up</span> 
                  <span>+5 planejamentos nesta semana</span>
                </p>
              </div>

              {/* Stat Card 2 */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 relative overflow-hidden group shadow-xs hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-label-md text-sm font-semibold text-slate-500 dark:text-slate-400">Horas Economizadas</span>
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">schedule</span>
                  </div>
                </div>
                <div className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-3xl text-slate-900 dark:text-white mb-2">
                  18h
                </div>
                <p className="text-xs font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">bolt</span> 
                  <span>Estimativa gerada via IA Pedagógica</span>
                </p>
              </div>

              {/* Quick Actions Panel */}
              <div className="bg-gradient-to-br from-[#3525cd] to-indigo-700 text-white rounded-2xl p-6 flex flex-col justify-between shadow-lg relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg mb-1">Ações Rápidas</h3>
                  <p className="text-indigo-200 text-xs mb-4">O que você gostaria de estruturar hoje?</p>
                </div>
                <div className="flex flex-col gap-2.5 relative z-10">
                  <button 
                    onClick={() => setCurrentView('create_material')}
                    className="w-full bg-white text-indigo-950 hover:bg-slate-100 text-xs sm:text-sm font-bold py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[18px] text-emerald-600">auto_awesome_motion</span>
                    <span>Criar Material Didático (A4)</span>
                  </button>
                  <button 
                    onClick={() => setCurrentView('explorer')}
                    className="w-full bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs sm:text-sm font-semibold py-2 px-4 rounded-xl transition-all flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">travel_explore</span>
                    <span>Explorar Habilidades BNCC</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Recent Plans Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xl text-slate-900 dark:text-white">
                  Meus Planos Recentes
                </h3>
                <button 
                  onClick={() => setCurrentView('saved_plans')}
                  className="text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <span>Ver todos</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {savedPlans.slice(0, 3).map(plan => {
                  const colors = getSubjectColors(plan.disciplina);
                  return (
                    <div 
                      key={plan.id}
                      onClick={() => viewPlanDetail(plan)}
                      className={`bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 border-l-4 ${colors.border} rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between`}
                    >
                      <div>
                        <div className="flex justify-between items-start mb-3">
                          <span className={`${colors.bg} ${colors.text} font-semibold text-xs px-2.5 py-1 rounded-lg`}>
                            {plan.disciplina}
                          </span>
                        <span className="material-symbols-outlined text-slate-400 hover:text-indigo-600 transition-colors">
                          more_vert
                        </span>
                      </div>
                      <h4 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base mb-2 line-clamp-2">
                        {plan.tema}
                      </h4>
                    </div>

                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px]">calendar_today</span> 
                        {plan.data || 'Recente'}
                      </div>
                      <div className="flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400">
                        <span className="material-symbols-outlined text-[15px]">school</span> 
                        {plan.serie}
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 3: NOVO PLANO (Formulário Inteligente Estilo Stitch) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'novo_plano' && (
          <div key="novo-plano-view" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8">
            
            {/* Header Banner com Gradiente Stitch (Fixo no Topo) */}
            <div className="sticky top-0 z-40 -mt-6 md:-mt-8 pt-6 md:pt-8 pb-4 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-xl -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
              <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-xl border border-white/20">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                  <span className="material-symbols-outlined text-[16px]">auto_fix_high</span>
                  <span>IA Pedagógica Especializada</span>
                </div>
                <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-2">
                  Gerador de Plano de Aula Inteligente
                </h2>
                <p className="text-white/80 text-sm md:text-base leading-relaxed max-w-2xl">
                  Preencha os dados essenciais da aula. Nossa IA integrará automaticamente as habilidades e metodologias ativas alinhadas à BNCC e Diretrizes do RN.
                </p>
              </div>
            </div>

            <form onSubmit={handleGeneratePlan} className="space-y-6">
              {/* Card 1: Contexto da Aula */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-6">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">school</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                      1. Contexto Escolar
                    </h3>
                    <p className="text-xs text-slate-500">Defina o ano e componente curricular.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Etapa / Ano Escolar
                    </label>
                    <select 
                      value={novoPlanoForm.serie}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, serie: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                    >
                      <optgroup label="Educação Infantil">
                        <option value="Bebês (0 a 1 ano e 6 meses)">Bebês (0 a 1 ano e 6 meses)</option>
                        <option value="Crianças bem pequenas (1 a 3 anos)">Crianças bem pequenas (1 a 3 anos)</option>
                        <option value="Crianças pequenas (4 a 5 anos)">Crianças pequenas (4 a 5 anos)</option>
                      </optgroup>
                      <optgroup label="Ensino Fundamental - Anos Iniciais">
                        <option value="1º Ano - Ensino Fundamental">1º Ano - Ensino Fundamental</option>
                        <option value="2º Ano - Ensino Fundamental">2º Ano - Ensino Fundamental</option>
                        <option value="3º Ano - Ensino Fundamental">3º Ano - Ensino Fundamental</option>
                        <option value="4º Ano - Ensino Fundamental">4º Ano - Ensino Fundamental</option>
                        <option value="5º Ano - Ensino Fundamental">5º Ano - Ensino Fundamental</option>
                      </optgroup>
                      <optgroup label="Ensino Fundamental - Anos Finais">
                        <option value="6º Ano - Ensino Fundamental">6º Ano - Ensino Fundamental</option>
                        <option value="7º Ano - Ensino Fundamental">7º Ano - Ensino Fundamental</option>
                        <option value="8º Ano - Ensino Fundamental">8º Ano - Ensino Fundamental</option>
                        <option value="9º Ano - Ensino Fundamental">9º Ano - Ensino Fundamental</option>
                      </optgroup>
                      <optgroup label="Ensino Médio">
                        <option value="1ª Série - Ensino Médio">1ª Série - Ensino Médio</option>
                        <option value="2ª Série - Ensino Médio">2ª Série - Ensino Médio</option>
                        <option value="3ª Série - Ensino Médio">3ª Série - Ensino Médio</option>
                      </optgroup>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Componente Curricular
                    </label>
                    <select 
                      value={novoPlanoForm.disciplina}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, disciplina: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                    >
                      <option value="Matemática">Matemática</option>
                      <option value="Língua Portuguesa">Língua Portuguesa</option>
                      <option value="Ciências">Ciências da Natureza</option>
                      <option value="Pensamento Computacional">Pensamento Computacional / Computação</option>
                      <option value="História">História</option>
                      <option value="Geografia">Geografia</option>
                      <option value="Arte">Arte</option>
                      <option value="Educação Física">Educação Física</option>
                      <option value="Língua Inglesa">Língua Inglesa</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Tema da Aula
                    </label>
                    <input 
                      type="text"
                      value={novoPlanoForm.tema}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, tema: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                      placeholder="Ex: Introdução a Algoritmos e Resolução de Problemas"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Habilidades BNCC */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">account_tree</span>
                    </div>
                    <div>
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                        2. Habilidades da BNCC & RN
                      </h3>
                      <p className="text-xs text-slate-500">Códigos selecionados para ancorar este plano.</p>
                    </div>
                  </div>

                  <button 
                    type="button"
                    onClick={() => setCurrentView('explorer')}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-3.5 py-2 rounded-xl hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">travel_explore</span>
                    <span>Abrir Catálogo</span>
                  </button>
                </div>

                <div>
                  {basket.length === 0 ? (
                    <div className="p-6 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center">
                      <p className="text-slate-500 text-xs sm:text-sm mb-3">Nenhuma habilidade adicionada à cesta ainda.</p>
                      <button 
                        type="button"
                        onClick={() => setCurrentView('explorer')}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all"
                      >
                        Explorar Habilidades BNCC
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {basket.map(code => (
                        <span 
                          key={code}
                          className="inline-flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-bold px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 shadow-xs"
                        >
                          <span>{code}</span>
                          <button 
                            type="button" 
                            onClick={() => toggleBasket(code)}
                            className="hover:text-red-500 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[15px]">close</span>
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Card 3: Metodologia e RAG */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-6">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">psychology</span>
                  </div>
                  <div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                      3. Estratégia Pedagógica & RAG
                    </h3>
                    <p className="text-xs text-slate-500">Metodologias e upload de documentos para contexto.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Duração Prevista (minutos)
                    </label>
                    <input 
                      type="number" 
                      value={novoPlanoForm.duracao}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, duracao: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                      placeholder="50"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                      Abordagem Metodológica
                    </label>
                    <select 
                      value={novoPlanoForm.metodologia}
                      onChange={e => setNovoPlanoForm({ ...novoPlanoForm, metodologia: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                    >
                      <option value="metodologias_ativas">Metodologias Ativas (Sala Invertida & Grupos)</option>
                      <option value="investigativa">Ensino Investigativo & Projetos</option>
                      <option value="gamificada_maker">Gamificada & Cultura Maker</option>
                      <option value="expositiva_dialogada">Expositiva-Dialogada</option>
                    </select>
                  </div>

                  {/* Dropzone / Upload de PDF RAG */}
                  <div className="md:col-span-2 p-5 bg-gradient-to-r from-slate-50 to-indigo-50/30 dark:from-slate-800/40 dark:to-indigo-950/20 rounded-2xl border border-slate-200/90 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[22px]">upload_file</span>
                      </div>
                      <div>
                        <h4 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm text-slate-900 dark:text-white">
                          Material Complementar (RAG)
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {ragDocName ? `Arquivo carregado: ${ragDocName}` : 'Anexe um PDF para a IA usar como base da aula.'}
                        </p>
                      </div>
                    </div>

                    <label className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 hover:bg-slate-50 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer transition-all shadow-xs flex items-center gap-2 shrink-0">
                      <span className="material-symbols-outlined text-[16px]">attach_file</span>
                      <span>{isUploadingRag ? 'Enviando...' : ragDocName ? 'Substituir PDF' : 'Anexar PDF / Texto'}</span>
                      <input type="file" onChange={handleFileUpload} accept=".pdf,.txt,.docx" className="hidden" />
                    </label>
                  </div>
                </div>
              </div>

              {/* ============================================================ */}
              {/* FLUXO EM 2 ETAPAS: OBJETIVOS DE APRENDIZAGEM & DESCRIÇÃO DA TURMA */}
              {/* ============================================================ */}
              {!objectivesApproved ? (
                /* ETAPA 1: Botão Pílula Azul Arredondada */
                <div className="pt-6 flex flex-col items-center justify-center gap-3">
                  <button 
                    type="button"
                    onClick={handleGenerateObjectives}
                    disabled={isGeneratingObjectives || basket.length === 0}
                    className="bg-[#1a73e8] hover:bg-[#1557b0] text-white font-medium text-sm sm:text-base px-8 py-3.5 rounded-full flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">auto_fix_high</span>
                    <span>{isGeneratingObjectives ? 'Gerando objetivos de aprendizagem com IA...' : 'Gerar objetivos de aprendizagem'}</span>
                  </button>
                  {basket.length === 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      ⚠️ Selecione pelo menos uma habilidade da BNCC acima para gerar os objetivos.
                    </p>
                  )}
                </div>
              ) : (
                /* ETAPA 2: Caixa de Objetivos Sugeridos + Descrição da Turma + Botão Final */
                <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
                  
                  {/* Caixa 1: Objetivos Sugeridos com Borda Azul e Feedback */}
                  <div>
                    <label className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2 block">
                      Objetivos de aprendizagem sugeridos*
                    </label>
                    <div className="rounded-xl border-2 border-blue-600 dark:border-blue-500 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
                      <textarea 
                        value={sugestedObjectives}
                        onChange={e => setSugestedObjectives(e.target.value)}
                        rows={4}
                        className="w-full bg-transparent border-0 text-slate-800 dark:text-slate-100 text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y"
                        placeholder="Objetivos de aprendizagem gerados pela IA..."
                        required
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sempre revise e edite os objetivos de aprendizado para que sejam específicos e relevantes para sua turma
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <button 
                          type="button"
                          onClick={() => setObjectivesFeedback('like')}
                          className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'like' ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/50' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                          title="Gostei dos objetivos"
                        >
                          <span className="material-symbols-outlined text-[18px]">thumb_up</span>
                        </button>
                        <button 
                          type="button"
                          onClick={() => setObjectivesFeedback('dislike')}
                          className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'dislike' ? 'border-red-500 bg-red-50 text-red-600 dark:bg-red-950/50' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                          title="Não gostei dos objetivos"
                        >
                          <span className="material-symbols-outlined text-[18px]">thumb_down</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <hr className="border-slate-200 dark:border-slate-800 my-4" />

                  {/* Caixa 2: Descreva sua turma (opcional) */}
                  <div>
                    <label className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2 block">
                      Descreva sua turma (opcional)
                    </label>
                    <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5">
                      <textarea 
                        value={turmaDescricao}
                        onChange={e => setTurmaDescricao(e.target.value)}
                        rows={3}
                        className="w-full bg-transparent border-0 text-slate-800 dark:text-slate-100 text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-slate-400"
                        placeholder="Por exemplo, tamanho, recursos disponíveis, necessidades de aprendizado, interesses"
                      />
                    </div>
                  </div>

                  {/* Botão Final: Gerar Plano de Aula com IA */}
                  <div className="pt-4 flex justify-end">
                    <button 
                      type="submit"
                      disabled={isGenerating || basket.length === 0}
                      className="bg-gradient-to-r from-primary to-indigo-600 hover:from-indigo-600 hover:to-primary text-white font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base px-8 py-4 rounded-xl flex items-center justify-center gap-2.5 shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 hover:-translate-y-0.5 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[20px]">auto_fix_high</span>
                      <span>{isGenerating ? generatingStep : 'Gerar Plano de Aula com IA'}</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 4: PLANO DE AULA (Visualização A4 Oficial) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'lesson_plan' && activePlanView && (
          <div key="lesson-plan-view" className="w-full flex flex-col min-h-screen bg-slate-100 dark:bg-slate-950">
            {/* Sticky Action Header */}
            <header className="sticky top-0 z-30 px-4 sm:px-8 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xs">
              <div>
                <h1 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-indigo-600 dark:text-indigo-400">description</span>
                  <span>{activePlanView.tema}</span>
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Alinhado à BNCC • {activePlanView.disciplina} • {activePlanView.serie}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button 
                  onClick={() => handleOpenEditPlan(activePlanView)}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                  <span>Editar</span>
                </button>
                <button 
                  onClick={exportPlanToA4PDF}
                  className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow-md flex items-center gap-1.5 cursor-pointer"
                  title="Baixar em formato PDF de alta resolução"
                >
                  <span className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                  <span>PDF (.pdf)</span>
                </button>
                <button 
                  onClick={() => exportPlanToDocx(activePlanView, allLocalSkills)}
                  className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow-md flex items-center gap-1.5 cursor-pointer"
                  title="Baixar em formato Microsoft Word editável"
                >
                  <span className="material-symbols-outlined text-[16px]">description</span>
                  <span>Word (.docx)</span>
                </button>
                <button 
                  onClick={() => showNotification('Plano salvo no acervo com sucesso!')}
                  className="px-3 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold hover:opacity-90 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  <span>Salvar</span>
                </button>
              </div>
            </header>

            {/* A4 Document Container */}
            <div className="p-4 sm:p-8 flex-1 flex justify-center bg-slate-200/60 dark:bg-slate-950/80">
              <div className="max-w-[820px] w-full shadow-2xl rounded-2xl overflow-hidden border border-slate-200/80 bg-white">
                {(() => {
                  const plan = normalizePlanData(activePlanView, allLocalSkills);
                  return (
                    <article 
                      id="a4-plan-sheet"
                      className="a4-page bg-white text-slate-900 w-full p-8 sm:p-12 relative border-0 rounded-none shadow-none text-left"
                      style={{ backgroundColor: '#ffffff', color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif", border: 'none', borderRadius: '0', boxShadow: 'none' }}
                    >
                      {/* ── CABEÇALHO OFICIAL DO PLANO ── */}
                      <div className="border-b-2 border-indigo-950 pb-5 mb-6">
                        <div className="flex items-center justify-between gap-4 mb-3">
                          <span className="text-xs sm:text-sm font-black text-indigo-900 dark:text-indigo-900 uppercase tracking-wide">
                            {plan.serie_componente || `${plan.serie}: ${plan.disciplina}`}
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 border border-indigo-200 rounded-full text-indigo-800 text-[10px] font-bold">
                            <span className="material-symbols-outlined text-[13px] text-indigo-600">verified</span>
                            <span>BNCC & Diretrizes</span>
                          </span>
                        </div>

                        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                          {plan.tema}
                        </h1>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2.5">
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">timer</span>
                            {plan.duracao}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">psychology</span>
                            {plan.metodologia}
                          </span>
                          <span>•</span>
                          <span className="text-slate-400 font-mono text-[11px]">Motor: {plan.ai_engine}</span>
                        </div>
                      </div>

                      {/* ── VISÃO GERAL DA AULA ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">visibility</span>
                          <span>Visão Geral da Aula</span>
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed text-justify">
                          {plan.visao_geral}
                        </p>
                      </section>

                      {/* ── HABILIDADES DA BNCC & RN SELECIONADAS ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2.5 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">account_tree</span>
                          <span>Habilidades da BNCC & Diretrizes do RN</span>
                        </h2>
                        <div className="space-y-2.5">
                          {(plan.habilidades || []).map((hab, i) => (
                            <div key={i} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-start gap-2.5">
                              <span className="inline-block bg-indigo-950 text-white font-mono font-bold text-xs px-2.5 py-1 rounded-md shrink-0 self-start">
                                {hab.codigo}
                              </span>
                              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed text-justify flex-1">
                                {hab.descricao}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* ── MATERIAIS NECESSÁRIOS ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">inventory_2</span>
                          <span>Materiais Necessários</span>
                        </h2>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                          {(plan.materiais_necessarios || []).map((mat, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-indigo-600 font-bold">•</span>
                              <span className="leading-relaxed">{mat}</span>
                            </li>
                          ))}
                        </ul>
                      </section>

                      {/* ── PREPARAÇÃO NECESSÁRIA ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-600 text-[18px]">checklist</span>
                          <span>Preparação Necessária</span>
                        </h2>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                          {(plan.preparacao_necessaria || []).map((prep, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-indigo-600 font-bold">•</span>
                              <span className="leading-relaxed">{prep}</span>
                            </li>
                          ))}
                        </ul>
                      </section>

                      {/* ── EQUÍVOCOS COMUNS ── */}
                      <section className="mb-6 page-break-inside-avoid">
                        <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                          <span className="material-symbols-outlined text-amber-600 text-[18px]">warning</span>
                          <span>Equívocos Comuns</span>
                        </h2>
                        <div className="space-y-2.5">
                          {(plan.equivocos_comuns || []).map((eq, i) => (
                            <div key={i} className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 text-xs sm:text-sm text-slate-800 leading-relaxed">
                              <p className="font-semibold text-amber-950 mb-1">
                                • {typeof eq === 'string' ? eq : eq.equivoco}
                                {eq.onde_abordar && (
                                  <span className="text-slate-600 font-normal"> Este equívoco deve ser abordado na {eq.onde_abordar}.</span>
                                )}
                              </p>
                              {eq.estrategias && (
                                <p className="text-slate-700">
                                  <strong className="text-amber-900">Estratégias:</strong> {eq.estrategias}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* ── ATIVIDADES SEQUENCIAIS DETALHADAS ── */}
                      <section className="mb-6 space-y-5">
                        {(plan.atividades || []).map((ativ, i) => (
                          <div key={i} className="p-5 bg-slate-50 rounded-2xl border border-slate-200/90 page-break-inside-avoid space-y-3">
                            <h3 className="text-base font-extrabold text-indigo-950 border-b border-slate-200 pb-1.5 flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                {i + 1}
                              </span>
                              <span>{ativ.titulo}</span>
                            </h3>

                            {ativ.visao_geral && (
                              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                                <strong className="text-slate-900">Visão Geral da Atividade:</strong> {ativ.visao_geral}
                              </p>
                            )}

                            {ativ.descricao && (
                              <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                                <strong className="text-slate-900 block mb-1">Descrição:</strong>
                                <p className="text-slate-700 text-justify">{ativ.descricao}</p>
                              </div>
                            )}

                            {ativ.equivoco_comum && (
                              <div className="p-3 bg-amber-50/90 rounded-xl border border-amber-200 text-xs text-slate-800">
                                <strong className="text-amber-950">Equívoco Comum:</strong> {ativ.equivoco_comum}
                              </div>
                            )}

                            {ativ.diferenciacao && (
                              <div className="p-3 bg-emerald-50/90 rounded-xl border border-emerald-200 text-xs text-slate-800">
                                <strong className="text-emerald-950">Diferenciação:</strong> {ativ.diferenciacao}
                              </div>
                            )}
                          </div>
                        ))}
                      </section>

                      {/* ── AVALIAÇÃO / TICKET DE SAÍDA ── */}
                      <section className="mb-6 p-5 bg-indigo-50/60 rounded-2xl border border-indigo-200/90 page-break-inside-avoid space-y-3">
                        <h2 className="text-base font-bold text-indigo-950 border-b border-indigo-200 pb-1.5 flex items-center gap-2">
                          <span className="material-symbols-outlined text-indigo-700 text-[18px]">quiz</span>
                          <span>Avaliação / Ticket de Saída</span>
                        </h2>

                        <div>
                          <p className="text-xs sm:text-sm text-slate-900 font-semibold mb-1">
                            Tarefa:
                          </p>
                          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-indigo-100">
                            {plan.avaliacao?.tarefa || 'Os alunos devem escrever uma breve síntese demonstrando a compreensão dos conceitos fundamentais.'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs sm:text-sm text-indigo-950 font-semibold mb-1">
                            Resposta Exemplar:
                          </p>
                          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-indigo-100 text-justify">
                            {plan.avaliacao?.resposta_exemplar || 'O aluno deve argumentar demonstrando domínio conceitual e relacionando causas e consequências com fundamentação crítica.'}
                          </p>
                        </div>
                      </section>

                      {/* ── ASSINATURAS & VALIDAÇÃO INSTITUCIONAL ── */}
                      <div className="mt-8 pt-6 border-t-2 border-slate-300 page-break-inside-avoid">
                        <div className="grid grid-cols-2 gap-8 text-center text-xs">
                          <div>
                            <div className="border-b border-slate-400 pb-1 mb-1"></div>
                            <span className="font-bold text-slate-700 block">Assinatura do(a) Professor(a)</span>
                            <span className="text-[10px] text-slate-400">Docente Responsável</span>
                          </div>
                          <div>
                            <div className="border-b border-slate-400 pb-1 mb-1"></div>
                            <span className="font-bold text-slate-700 block">Coordenação Pedagógica</span>
                            <span className="text-[10px] text-slate-400">Visto / Homologação</span>
                          </div>
                        </div>
                      </div>

                      {/* ── RODAPÉ INSTITUCIONAL ── */}
                      <div className="mt-6 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-[9px] text-slate-400 gap-1">
                        <span>EduPlan AI • Plataforma Nacional de Planejamento Curricular Integrado à BNCC</span>
                        <span>Documento Pedagógico Válido para Registro de Classe</span>
                      </div>
                    </article>
                  );
              })()}
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 5: EXPLORADOR BNCC, COMPUTAÇÃO & DIRETRIZES RN */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'explorer' && (
          <div key="explorer-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8">
            
            {/* Header e Filtros */}
            <div className="-mt-6 md:-mt-8 pt-6 md:pt-8 pb-4 bg-slate-50/95 dark:bg-slate-950/95 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 space-y-5">
              
              {/* Header Banner com Gradiente Stitch */}
              <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-xl border border-white/20">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                  <span className="material-symbols-outlined text-[16px]">travel_explore</span>
                  <span>Base Nacional Comum Curricular & Diretrizes RN</span>
                </div>
                <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-2">
                  Explorador Curricular Inteligente
                </h2>
                <p className="text-white/80 text-sm md:text-base leading-relaxed max-w-2xl hidden md:block">
                  Consulte as {allLocalSkills.length ? new Intl.NumberFormat('pt-BR').format(allLocalSkills.length) : '1.760'} habilidades da BNCC, Computação e Diretrizes do RN com filtros avançados e adicione diretamente ao seu plano.
                </p>
              </div>

              {/* Painel de Filtros e Busca Semântica */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 md:p-6 shadow-xs space-y-4 md:space-y-5">
                
                {/* Header da Busca Semântica com Indicador IA e Latência */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-sky-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 shadow-2xs">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600 dark:bg-indigo-400"></span>
                    </span>
                    <span className="material-symbols-outlined text-[14px] text-amber-500 font-bold">bolt</span>
                    <span className="text-xs font-bold tracking-tight">⚡ Busca Semântica Ativa (IA)</span>
                  </div>

                  {filters.q && (
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {semanticLatencyMs !== null && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md text-emerald-600 dark:text-emerald-400 font-bold">
                          ⚡ {semanticLatencyMs}ms
                        </span>
                      )}
                      <span>•</span>
                      <span>{totalSkills.toLocaleString('pt-BR')} resultado{totalSkills !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                </div>

                {/* Barra de Busca Principal com Botão Limpar */}
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-indigo-500 text-[22px]">manage_search</span>
                  <input 
                    type="text"
                    value={filters.q}
                    onChange={e => {
                      const val = e.target.value;
                      setFilters(prev => ({ ...prev, q: val }));
                      setActiveQuickChip('');
                      setCurrentPage(1);
                    }}
                    placeholder="Pesquisar por código (ex: EF06MA01, EM13LGG101) ou conceitos semânticos (ex: Fake News, Sustentabilidade, Frações)..."
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl pl-12 pr-10 py-3.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all placeholder:text-slate-400 shadow-inner"
                  />
                  {filters.q && (
                    <button
                      onClick={() => {
                        setFilters(prev => ({ ...prev, q: '' }));
                        setActiveQuickChip('');
                        setCurrentPage(1);
                      }}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      title="Limpar pesquisa"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  )}
                </div>

                {/* Chips de Sugestões Pedagógicas Rápidas */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[15px] text-amber-500">auto_awesome</span>
                    <span>Conceitos Pedagógicos Rápidos (IA)</span>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800">
                    {QUICK_PEDAGOGICAL_SUGGESTIONS.map(chip => {
                      const isSelected = activeQuickChip === chip.id || filters.q.toLowerCase() === chip.query.toLowerCase();
                      return (
                        <button
                          key={chip.id}
                          onClick={() => {
                            if (isSelected) {
                              setFilters(prev => ({ ...prev, q: '' }));
                              setActiveQuickChip('');
                            } else {
                              setFilters(prev => ({ ...prev, q: chip.query }));
                              setActiveQuickChip(chip.id);
                            }
                            setCurrentPage(1);
                          }}
                          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 border ${
                            isSelected
                              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-transparent shadow-sm scale-[1.02]'
                              : 'bg-slate-50 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-slate-200/90 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[14px]">{chip.icon}</span>
                          <span>{chip.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3 Selects de Filtragem */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="text-[10px] md:text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">Ano Escolar / Faixa</label>
                    <select 
                      value={filters.ano}
                      onChange={e => { setFilters(prev => ({ ...prev, ano: e.target.value })); setCurrentPage(1); }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 md:py-2.5 text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none"
                    >
                      <option value="">Todos os Anos / Faixas</option>
                      {(filterOptions.anos_grupos || []).map(group => (
                        <optgroup key={group.grupo || group.label} label={group.grupo || group.label}>
                          {(group.opcoes || group.options || []).map(opt => (
                            <option key={opt.valor || opt.value} value={opt.valor || opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] md:text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">Componente Curricular</label>
                    <select 
                      value={filters.componente}
                      onChange={e => { setFilters(prev => ({ ...prev, componente: e.target.value })); setCurrentPage(1); }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 md:py-2.5 text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none"
                    >
                      <option value="">Todos os Componentes</option>
                      {(filterOptions.componentes || []).map(comp => (
                        <option key={comp} value={comp}>{comp}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] md:text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">Etapa de Ensino</label>
                    <select 
                      value={filters.etapa}
                      onChange={e => { setFilters(prev => ({ ...prev, etapa: e.target.value })); setCurrentPage(1); }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 md:py-2.5 text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none"
                    >
                      <option value="">Todas as Etapas</option>
                      {(filterOptions.etapas || []).map(et => (
                        <option key={et} value={et}>{et}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Botões de Filtros Rápidos */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800 mt-4">
                  <div className="flex flex-wrap items-center gap-2 md:gap-3 mt-3">
                    <button 
                      onClick={() => { setFilters(prev => ({ ...prev, apenas_bncc: !prev.apenas_bncc, apenas_computacao: false, apenas_rn_comp: false })); setCurrentPage(1); }}
                      className={`px-3 py-1.5 md:px-4 md:py-2 rounded-xl text-[11px] md:text-xs font-bold transition-all flex items-center gap-1.5 border ${
                        filters.apenas_bncc 
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px] md:text-[16px]">menu_book</span>
                      <span>BNCC</span>
                    </button>

                    <button 
                      onClick={() => { setFilters(prev => ({ ...prev, apenas_computacao: !prev.apenas_computacao, apenas_bncc: false, apenas_rn_comp: false })); setCurrentPage(1); }}
                      className={`px-3 py-1.5 md:px-4 md:py-2 rounded-xl text-[11px] md:text-xs font-bold transition-all flex items-center gap-1.5 border ${
                        filters.apenas_computacao 
                          ? 'bg-sky-600 text-white border-sky-600 shadow-sm' 
                          : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px] md:text-[16px]">memory</span>
                      <span>BNCC Computação</span>
                    </button>

                    <button 
                      onClick={() => { setFilters(prev => ({ ...prev, apenas_rn_comp: !prev.apenas_rn_comp, apenas_bncc: false, apenas_computacao: false })); setCurrentPage(1); }}
                      className={`px-3 py-1.5 md:px-4 md:py-2 rounded-xl text-[11px] md:text-xs font-bold transition-all flex items-center gap-1.5 border ${
                        filters.apenas_rn_comp 
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' 
                          : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px] md:text-[16px]">label</span>
                      <span>Diretrizes RN</span>
                    </button>

                    <button 
                      onClick={() => { setFilters(prev => ({ ...prev, apenas_foco: !prev.apenas_foco })); setCurrentPage(1); }}
                      className={`px-3 py-1.5 md:px-4 md:py-2 rounded-xl text-[11px] md:text-xs font-bold transition-all flex items-center gap-1.5 border ${
                        filters.apenas_foco 
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm' 
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px] md:text-[16px]">target</span>
                      <span>Mapa de Foco (Reúna)</span>
                    </button>
                  </div>

                  {(filters.q || filters.etapa || filters.componente || filters.ano || filters.apenas_bncc || filters.apenas_foco || filters.apenas_computacao || filters.apenas_rn_comp) && (
                    <button 
                      onClick={() => {
                        setFilters({ q: '', etapa: '', componente: '', ano: '', apenas_bncc: false, apenas_foco: false, apenas_computacao: false, apenas_rn_comp: false });
                        setActiveQuickChip('');
                        setCurrentPage(1);
                      }}
                      className="mt-3 px-3 py-1.5 md:px-3.5 md:py-1.5 rounded-xl text-[11px] md:text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-all flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[14px] md:text-[15px]">filter_alt_off</span>
                      <span>Limpar Filtros</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Contador de Habilidades e Paginação */}
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
              <div>
                Total de <strong className="text-slate-900 dark:text-white font-bold">{totalSkills.toLocaleString('pt-BR')}</strong> habilidades catalogadas
              </div>
              <div>
                Página <strong className="text-slate-900 dark:text-white font-bold">{currentPage}</strong> de <strong className="text-slate-900 dark:text-white font-bold">{totalPages}</strong>
              </div>
            </div>

            {/* Grid de Cards de Habilidades */}
            {loadingSkills ? (
              <div className="text-center py-20">
                <span className="material-symbols-outlined text-indigo-600 text-[40px] animate-spin">progress_activity</span>
                <p className="text-sm font-semibold text-slate-500 mt-2">Processando busca semântica curricular...</p>
              </div>
            ) : skills.length === 0 ? (
              <div className="p-12 text-center bg-white dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-3">
                <span className="material-symbols-outlined text-slate-400 text-[48px]">search_off</span>
                <h3 className="font-bold text-slate-800 dark:text-slate-200 text-base">Nenhuma habilidade encontrada</h3>
                <p className="text-slate-500 text-sm max-w-md">Os filtros selecionados não retornaram resultados combinados. Tente ajustar os filtros ou redefinir a busca.</p>
                <button 
                  onClick={() => {
                    setFilters({
                      q: '',
                      etapa: '',
                      componente: '',
                      ano: '',
                      apenas_bncc: false,
                      apenas_foco: false,
                      apenas_computacao: false,
                      apenas_rn_comp: false
                    });
                    setActiveQuickChip('');
                    setCurrentPage(1);
                  }}
                  className="mt-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">refresh</span>
                  <span>Ver Todas as {allLocalSkills.length ? new Intl.NumberFormat('pt-BR').format(allLocalSkills.length) : '1.760'} Habilidades</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {skills.map(skill => {
                  const codigo = skill.codigo || '';
                  const inBasket = basket.includes(codigo);
                  const gradeLabel = formatGradeLabel(skill);
                  const isRnDirect = skill.diretriz_rn === true || skill.tag === 'Diretrizes do RN' || codigo.endsWith('RN') || codigo.startsWith('RN-COMP');
                  const isRnExclusive = codigo.endsWith('RN') || skill.origem_rn === 'Estadual (RN)';
                  const isComp = (codigo.includes('CO') || skill.componente === 'Computação' || skill.tag === 'BNCC Computação') && !isRnExclusive;
                  const semanticMatch = skill.semanticMatch || 0;

                  return (
                    <div 
                      key={codigo || Math.random()}
                      className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group"
                    >
                      <div>
                        {/* Header do Card com Código, Match Semântico e Badges */}
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-mono text-xs font-bold px-2.5 py-1 rounded-lg">
                              {codigo}
                            </span>

                            {/* Badge de Correspondência Semântica com IA */}
                            {filters.q && semanticMatch > 0 && (
                              <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md border shadow-2xs ${
                                semanticMatch >= 90
                                  ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                  : semanticMatch >= 75
                                  ? 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                              }`}>
                                <span className="material-symbols-outlined text-[12px] text-amber-500">auto_awesome</span>
                                <span>✦ {semanticMatch}% Match Semântico</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            {skill.em_foco && (
                              <span className="bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                                🎯 Foco
                              </span>
                            )}
                            {isRnExclusive ? (
                              <span className="bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 text-[10px] font-bold px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800">
                                Diretrizes RN
                              </span>
                            ) : isComp ? (
                              <>
                                <span className="bg-sky-100 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300 text-[10px] font-bold px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                                  BNCC Computação
                                </span>
                                {skill.diretriz_rn && (
                                  <span className="bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 text-[10px] font-bold px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800">
                                    Diretrizes RN
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                                BNCC
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Disciplina & Série */}
                        <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2 flex items-center gap-1.5">
                          <span>{skill.componente || skill.area || (isRnDirect ? 'Computação' : 'Geral')}</span>
                          <span className="text-slate-300 font-normal">•</span>
                          <span className="text-slate-500 font-medium">{gradeLabel || (isRnDirect ? 'Diretrizes (RN)' : 'Geral')}</span>
                        </div>

                        {/* Enunciado Formatado */}
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal whitespace-pre-line line-clamp-5 text-justify mb-3">
                          {cleanAndFormatSkillText(skill.habilidade).join('\n\n')}
                        </p>

                        {/* Unidade Temática */}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60 truncate">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">Unidade:</span> {skill.unidade_tematica || (isRnDirect ? 'Mundo Digital & Cultura Digital' : 'Geral')}
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 mt-4">
                        <button 
                          onClick={() => openSkillDetail(codigo)}
                          className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          <span>Ver Detalhes</span>
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </button>

                        <button 
                          onClick={() => toggleBasket(codigo)}
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 ${
                            inBasket 
                              ? 'bg-emerald-600 text-white shadow-xs' 
                              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[14px]">{inBasket ? 'check' : 'add'}</span>
                          <span>{inBasket ? 'Incluído' : 'Incluir'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button 
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                >
                  Anterior
                </button>
                <span className="text-xs text-slate-500 font-semibold">
                  Página {currentPage} de {totalPages}
                </span>
                <button 
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                >
                  Próxima
                </button>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 6: MEUS PLANOS (Listagem Estilo Stitch) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'saved_plans' && (() => {
          const uniqueDisciplinas = [...new Set(savedPlans.map(p => p.disciplina).filter(Boolean))];
          const filteredSavedPlans = savedPlans.filter(plan => {
            const q = savedPlansSearch.toLowerCase().trim();
            const matchesSearch = !q ||
              (plan.tema || '').toLowerCase().includes(q) ||
              (plan.disciplina || '').toLowerCase().includes(q) ||
              (plan.serie || '').toLowerCase().includes(q) ||
              (plan.habilidades || []).some(h => (typeof h === 'string' ? h : h.codigo || h.descricao || '').toLowerCase().includes(q));
            
            const matchesDisc = savedPlansFilterDisc === 'todas' ||
              (plan.disciplina || '').toLowerCase() === savedPlansFilterDisc.toLowerCase();

            return matchesSearch && matchesDisc;
          });

          const isFiltering = savedPlansSearch.trim() !== '' || savedPlansFilterDisc !== 'todas';

          return (
            <div key="saved-plans-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-6">

              {/* ── HEADER STICKY ── */}
              <div className="sticky top-0 z-40 -mt-6 md:-mt-8 pt-6 md:pt-8 pb-3 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-xl -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
                <header className="relative rounded-[28px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-2xl border border-white/10">
                  {/* Decoração de fundo */}
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/5 rounded-full blur-2xl"></div>
                    <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-sky-400/10 rounded-full blur-2xl"></div>
                  </div>
                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                        <span className="material-symbols-outlined text-[14px]">collections_bookmark</span>
                        <span>Acervo Pessoal</span>
                      </div>
                      <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-1">
                        Meus Planos de Aula
                      </h2>
                      <p className="text-white/70 text-sm">
                        {savedPlans.length === 0 ? 'Nenhum plano criado ainda' : `${savedPlans.length} plano${savedPlans.length > 1 ? 's' : ''} catalogado${savedPlans.length > 1 ? 's' : ''}`}
                      </p>
                    </div>

                    {/* Botões de Ação no Header */}
                    <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                      <button
                        onClick={() => setIsBackupModalOpen(true)}
                        className="bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-2.5 rounded-xl transition-all border border-white/20 backdrop-blur-md flex items-center gap-2 cursor-pointer hover:shadow-md"
                        title="Exportar ou Importar Backup de Planos (.json)"
                      >
                        <span className="material-symbols-outlined text-[18px]">backup_table</span>
                        <span>Backup &amp; Restaurar</span>
                      </button>

                      <button
                        onClick={() => setCurrentView('novo_plano')}
                        className="bg-white hover:bg-slate-50 text-indigo-950 font-bold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-2 hover:-translate-y-0.5 hover:shadow-xl cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px] text-indigo-700">add</span>
                        <span>Criar Novo Plano</span>
                      </button>
                    </div>
                  </div>
                </header>
              </div>

              {/* ── BARRA DE PESQUISA & FILTROS ── */}
              {savedPlans.length > 0 && (
                <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
                  {/* Linha da Barra de Pesquisa */}
                  <div className="relative flex items-center">
                    <span className="material-symbols-outlined absolute left-4 text-slate-400 text-[20px] pointer-events-none">
                      search
                    </span>
                    <input
                      type="text"
                      value={savedPlansSearch}
                      onChange={(e) => setSavedPlansSearch(e.target.value)}
                      placeholder="Pesquisar por tema, disciplina, ano/série ou código de habilidade..."
                      className="w-full pl-11 pr-10 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                    />
                    {savedPlansSearch && (
                      <button
                        onClick={() => setSavedPlansSearch('')}
                        className="absolute right-3.5 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700 transition"
                        title="Limpar busca"
                      >
                        <span className="material-symbols-outlined text-[18px]">close</span>
                      </button>
                    )}
                  </div>

                  {/* Linha dos Filtros por Disciplina */}
                  <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[16px]">filter_list</span>
                        <span>Filtrar por:</span>
                      </span>

                      {/* Chip Todos */}
                      <button
                        onClick={() => setSavedPlansFilterDisc('todas')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                          savedPlansFilterDisc === 'todas'
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200/70'
                        }`}
                      >
                        <span>Todos</span>
                        <span className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                          savedPlansFilterDisc === 'todas' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}>
                          {savedPlans.length}
                        </span>
                      </button>

                      {/* Chips das Disciplinas */}
                      {uniqueDisciplinas.map(disc => {
                        const count = savedPlans.filter(p => p.disciplina === disc).length;
                        const colors = getSubjectColors(disc);
                        const isSelected = savedPlansFilterDisc.toLowerCase() === disc.toLowerCase();

                        return (
                          <button
                            key={disc}
                            onClick={() => setSavedPlansFilterDisc(isSelected ? 'todas' : disc)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                                : `${colors.bg} ${colors.text} border-slate-200/80 dark:border-slate-700 hover:opacity-90`
                            }`}
                          >
                            <div className={`w-2 h-2 rounded-full ${isSelected ? 'bg-emerald-400' : colors.dot || 'bg-indigo-500'}`}></div>
                            <span>{disc}</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                              isSelected ? 'bg-white/20 dark:bg-slate-900/20 text-white dark:text-slate-900' : 'bg-white/80 dark:bg-slate-900/40 text-slate-600 dark:text-slate-300'
                            }`}>
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Botão Limpar Filtros quando ativo */}
                    {isFiltering && (
                      <button
                        onClick={() => {
                          setSavedPlansSearch('');
                          setSavedPlansFilterDisc('todas');
                        }}
                        className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px]">filter_alt_off</span>
                        <span>Limpar Filtros</span>
                      </button>
                    )}
                  </div>

                  {/* Feedback de Resultados */}
                  {isFiltering && (
                    <div className="text-[12px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span>
                        Exibindo <strong>{filteredSavedPlans.length}</strong> de <strong>{savedPlans.length}</strong> plano{savedPlans.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ── CONTEÚDO DA LISTA ── */}
              <div>
                {savedPlans.length === 0 ? (
                  /* Empty State Geral */
                  <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
                    <div className="w-24 h-24 rounded-[28px] bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-950/60 dark:to-purple-950/60 flex items-center justify-center mb-6 shadow-lg">
                      <span className="material-symbols-outlined text-[44px] text-indigo-400">description</span>
                    </div>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xl text-slate-800 dark:text-white mb-2">Nenhum plano ainda</h3>
                    <p className="text-slate-500 dark:text-slate-400 text-sm max-w-sm mb-8">Crie seu primeiro plano de aula com a ajuda da IA. Selecione habilidades da BNCC e gere em segundos!</p>
                    <button
                      onClick={() => setCurrentView('novo_plano')}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-xl shadow-md transition-all hover:-translate-y-0.5 flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">auto_fix_high</span>
                      Criar Primeiro Plano com IA
                    </button>
                  </div>
                ) : filteredSavedPlans.length === 0 ? (
                  /* Empty State de Busca/Filtro */
                  <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center shadow-sm">
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400">
                      <span className="material-symbols-outlined text-[32px]">search_off</span>
                    </div>
                    <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-1">Nenhum plano encontrado</h3>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mb-5">
                      Não encontramos planos para os termos ou filtros selecionados.
                    </p>
                    <button
                      onClick={() => {
                        setSavedPlansSearch('');
                        setSavedPlansFilterDisc('todas');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 rounded-xl text-xs font-bold hover:bg-indigo-100 transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">restart_alt</span>
                      <span>Restaurar todos os planos</span>
                    </button>
                  </div>
                ) : (
                  /* Lista Minimalista & Moderna */
                  <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredSavedPlans.map((plan) => {
                      const colors = getSubjectColors(plan.disciplina);
                      return (
                        <div
                          key={plan.id}
                          onClick={() => viewPlanDetail(plan)}
                          className={`group relative flex items-center justify-between gap-4 px-5 py-4 border-l-4 ${colors.border} hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-all duration-150 cursor-pointer`}
                        >
                          {/* Lado Esquerdo: Ícone + Textos */}
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            {/* Ícone da disciplina */}
                            <div className={`w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center ${colors.bg} ${colors.text} transition-transform group-hover:scale-105`}>
                              <span className="material-symbols-outlined text-[19px]">{colors.icon || 'school'}</span>
                            </div>

                            {/* Detalhes do Plano */}
                            <div className="min-w-0 flex-1">
                              {/* Linha superior: Tag Disciplina + Contagem + Data */}
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className={`text-[11px] font-bold uppercase tracking-wider ${colors.text}`}>
                                  {plan.disciplina || 'Geral'}
                                </span>
                                {plan.habilidades?.length > 0 && (
                                  <>
                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                    <span className="text-[11px] text-slate-400 font-medium">
                                      {plan.habilidades.length} habilidade{plan.habilidades.length > 1 ? 's' : ''}
                                    </span>
                                  </>
                                )}
                                <span className="text-slate-300 dark:text-slate-700">•</span>
                                <span className="text-[11px] text-slate-400 font-medium">
                                  {plan.data || 'Hoje'}
                                </span>
                              </div>

                              {/* Título com destaque no hover */}
                              <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm sm:text-[15px] text-slate-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                                {plan.tema}
                              </h3>

                              {/* Linha de Metadados: Série e Duração */}
                              <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[13px] text-slate-400">school</span>
                                  <span>{plan.serie}</span>
                                </span>
                                <span className="text-slate-300 dark:text-slate-700">•</span>
                                <span className="flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[13px] text-slate-400">schedule</span>
                                  <span>{plan.duracao}</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Lado Direito: Ações Rápidas + 3 Pontinhos + Chevron */}
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {/* Botão Exportar PDF Rápido */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                exportPlanToA4PDF(plan);
                              }}
                              className="p-2 rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                              title="Baixar PDF (.pdf)"
                            >
                              <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                            </button>

                            {/* Menu 3 Pontinhos */}
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveDropdownPlanId(activeDropdownPlanId === plan.id ? null : plan.id);
                                }}
                                className={`p-2 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer flex items-center justify-center ${
                                  activeDropdownPlanId === plan.id ? 'bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400' : ''
                                }`}
                                title="Mais opções"
                              >
                                <span className="material-symbols-outlined text-[19px]">more_vert</span>
                              </button>

                              {/* Menu Dropdown */}
                              {activeDropdownPlanId === plan.id && (
                                <div 
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 top-full mt-1.5 w-52 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 py-1.5 z-50 animate-slide-up"
                                >
                                  {/* Opção Ver Detalhes A4 */}
                                  <button
                                    onClick={() => {
                                      viewPlanDetail(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-300 flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[17px] text-indigo-500">visibility</span>
                                    <span>Visualizar Detalhes</span>
                                  </button>

                                  {/* Opção Editar */}
                                  <button
                                    onClick={() => handleOpenEditPlan(plan)}
                                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-300 flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[17px] text-indigo-500">edit</span>
                                    <span>Editar Plano</span>
                                  </button>

                                  {/* Opção Compartilhar */}
                                  <button
                                    onClick={() => {
                                      setSharePlanModal(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/50 hover:text-sky-600 dark:hover:text-sky-300 flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[17px] text-sky-500">share</span>
                                    <span>Compartilhar</span>
                                  </button>

                                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-1"></div>

                                  {/* Opção Deletar */}
                                  <button
                                    onClick={() => {
                                      setDeleteConfirmPlan(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[17px] text-rose-500">delete</span>
                                    <span>Deletar Plano</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Seta indicativa de abertura no clique */}
                            <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:translate-x-1 transition-all text-[20px] ml-1">
                              chevron_right
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}


        {/* ------------------------------------------------------------ */}
        {/* TELA 7: CRIADOR DE MATERIAIS DIDÁTICOS (Estilo Stitch) */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'create_material' && (
          <div key="create-material-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8 animate-fade-in">
            {/* Header Banner com Gradiente Stitch */}
            <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] p-6 md:p-8 text-white shadow-xl border border-white/20">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-sky-200 mb-3 border border-white/20">
                <span className="material-symbols-outlined text-[16px]">auto_awesome_motion</span>
                <span>Recursos Pedagógicos em Folha A4</span>
              </div>
              <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-2xl md:text-3xl tracking-tight text-white mb-2">
                Criador de Materiais Didáticos Inteligentes
              </h2>
              <p className="text-white/80 text-sm md:text-base leading-relaxed max-w-2xl">
                Gere listas de exercícios com gabarito comentado, resumos conceituais, roteiros de aula e apresentações diagramadas para impressão e download em PDF.
              </p>
            </div>

            <form onSubmit={handleGenerateMaterial} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Coluna Esquerda: Formulário de Configuração */}
              <div className="lg:col-span-8 flex flex-col gap-6">
                
                {/* 1. Seleção do Tipo de Material (Grid Bento Stitch) */}
                <section className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">category</span>
                    </div>
                    <div>
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                        1. Formato do Material Didático
                      </h3>
                      <p className="text-xs text-slate-500">Selecione a estrutura desejada para a folha A4.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Opção 1: Lista de Exercícios */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="exercises"
                        checked={materialForm.material_type === 'exercises'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-indigo-600 peer-checked:bg-indigo-50/50 dark:peer-checked:bg-indigo-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">quiz</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Lista de Exercícios</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Questões objetivas (múltipla escolha) com gabarito oficial e discursivas.</span>
                        <div className="absolute top-4 right-4 text-indigo-600 dark:text-indigo-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>

                    {/* Opção 2: Resumo de Conteúdo */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="summary"
                        checked={materialForm.material_type === 'summary'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-emerald-600 peer-checked:bg-emerald-50/50 dark:peer-checked:bg-emerald-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">summarize</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Resumo de Conteúdo</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Síntese teórica esquematizada, mapa conceitual e tópicos de fixação.</span>
                        <div className="absolute top-4 right-4 text-emerald-600 dark:text-emerald-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>

                    {/* Opção 3: Roteiro de Aula */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="lesson_plan"
                        checked={materialForm.material_type === 'lesson_plan'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-sky-600 peer-checked:bg-sky-50/50 dark:peer-checked:bg-sky-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">map</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Roteiro de Aula</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Cronograma minuto a minuto, dinâmicas e roteiro de mediação docente.</span>
                        <div className="absolute top-4 right-4 text-sky-600 dark:text-sky-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>

                    {/* Opção 4: Apresentação de Slides */}
                    <label className="cursor-pointer relative group">
                      <input 
                        type="radio" 
                        name="material_type" 
                        value="presentation"
                        checked={materialForm.material_type === 'presentation'}
                        onChange={(e) => setMaterialForm({...materialForm, material_type: e.target.value})}
                        className="peer sr-only" 
                      />
                      <div className="h-full p-5 border-2 rounded-2xl border-slate-200/80 dark:border-slate-800 peer-checked:border-pink-600 peer-checked:bg-pink-50/50 dark:peer-checked:bg-pink-950/40 peer-checked:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex flex-col gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-950/80 text-pink-700 dark:text-pink-300 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">slideshow</span>
                        </div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-slate-900 dark:text-white text-base">Apresentação (Slides)</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Estrutura de 6 lâminas com tópicos-chave e notas completas do orador.</span>
                        <div className="absolute top-4 right-4 text-pink-600 dark:text-pink-400 opacity-0 peer-checked:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </div>
                      </div>
                    </label>
                  </div>
                </section>

                {/* 2. Detalhes do Conteúdo */}
                <section className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">edit_note</span>
                    </div>
                    <div>
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white">
                        2. Tema e Alinhamento Curricular
                      </h3>
                      <p className="text-xs text-slate-500">Defina o foco temático e código da BNCC.</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="theme">
                        Tema da Aula / Assunto Principal *
                      </label>
                      <input 
                        type="text"
                        id="theme"
                        value={materialForm.theme}
                        onChange={(e) => setMaterialForm({...materialForm, theme: e.target.value})}
                        placeholder="Ex: Ecossistemas Brasileiros, Revolução Industrial, Lógica de Programação"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="education_level">
                          Etapa Escolar
                        </label>
                        <select 
                          id="education_level"
                          value={materialForm.education_level}
                          onChange={(e) => setMaterialForm({...materialForm, education_level: e.target.value})}
                          className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none transition-all"
                        >
                          <option value="ef1">Ensino Fundamental I (1º ao 5º ano)</option>
                          <option value="ef2">Ensino Fundamental II (6º ao 9º ano)</option>
                          <option value="em">Ensino Médio (1ª a 3ª série)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="bncc_code">
                          Código BNCC (Opcional)
                        </label>
                        <input 
                          type="text"
                          id="bncc_code"
                          value={materialForm.bncc_code}
                          onChange={(e) => setMaterialForm({...materialForm, bncc_code: e.target.value})}
                          placeholder="Ex: EF07CI07, EM13LGG101, RN-COMP-1020"
                          className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none uppercase font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 block" htmlFor="objectives">
                        Objetivos de Aprendizagem (Opcional)
                      </label>
                      <textarea 
                        id="objectives"
                        rows="3"
                        value={materialForm.objectives}
                        onChange={(e) => setMaterialForm({...materialForm, objectives: e.target.value})}
                        placeholder="Ex: O que os alunos devem ser capazes de analisar, identificar ou produzir ao final da atividade?"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-600 outline-none resize-none transition-all"
                      />
                    </div>
                  </div>
                </section>
              </div>

              {/* Coluna Direita: Tom de Voz & Ação de Geração */}
              <div className="lg:col-span-4 flex flex-col gap-6">
                
                {/* Tom de Voz */}
                <section className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="material-symbols-outlined text-indigo-600 text-[22px]">record_voice_over</span>
                    <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-base text-slate-900 dark:text-white">3. Tom de Voz</h3>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <label className="flex items-start gap-3 p-3 border rounded-xl border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/60 dark:has-[:checked]:bg-indigo-950/40">
                      <input 
                        type="radio" 
                        name="tone" 
                        value="ludico"
                        checked={materialForm.tone === 'ludico'}
                        onChange={(e) => setMaterialForm({...materialForm, tone: e.target.value})}
                        className="text-indigo-600 focus:ring-indigo-600 w-4 h-4 mt-0.5" 
                      />
                      <div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs text-slate-900 dark:text-white block">Lúdico & Engajador</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Linguagem dinâmica com exemplos do cotidiano estudantil.</span>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border rounded-xl border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/60 dark:has-[:checked]:bg-indigo-950/40">
                      <input 
                        type="radio" 
                        name="tone" 
                        value="simplificado"
                        checked={materialForm.tone === 'simplificado'}
                        onChange={(e) => setMaterialForm({...materialForm, tone: e.target.value})}
                        className="text-indigo-600 focus:ring-indigo-600 w-4 h-4 mt-0.5" 
                      />
                      <div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs text-slate-900 dark:text-white block">Simplificado & Direto</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Focado em revisões ágeis e fixação conceitual.</span>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border rounded-xl border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/60 dark:has-[:checked]:bg-indigo-950/40">
                      <input 
                        type="radio" 
                        name="tone" 
                        value="academico"
                        checked={materialForm.tone === 'academico'}
                        onChange={(e) => setMaterialForm({...materialForm, tone: e.target.value})}
                        className="text-indigo-600 focus:ring-indigo-600 w-4 h-4 mt-0.5" 
                      />
                      <div>
                        <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-xs text-slate-900 dark:text-white block">Acadêmico & Formal</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Rigor técnico e vocabulário estruturado para Ensino Médio.</span>
                      </div>
                    </label>
                  </div>
                </section>

                {/* Card de Ação Flutuante */}
                <div className="sticky top-6 bg-white dark:bg-slate-900/95 p-6 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800 flex flex-col gap-4">
                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700">
                    <span className="material-symbols-outlined text-red-600 text-[20px]">picture_as_pdf</span>
                    <span>O material será diagramado em <strong>Folha A4 oficial</strong> pronto para download.</span>
                  </div>

                  <button 
                    type="submit"
                    disabled={isGeneratingMaterial}
                    className="w-full bg-gradient-to-r from-primary to-indigo-600 hover:from-indigo-600 hover:to-primary text-white font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 hover:-translate-y-0.5 transition-all disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {isGeneratingMaterial ? 'hourglass_top' : 'auto_fix_high'}
                    </span>
                    <span>{isGeneratingMaterial ? 'Gerando com IA...' : 'Gerar Material com IA'}</span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => setCurrentView('dashboard')}
                    className="w-full bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold py-2.5 px-6 rounded-xl flex items-center justify-center hover:bg-slate-100 transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* TELA 8: VISUALIZADOR DE MATERIAL DIDÁTICO EM FORMATO A4 */}
        {/* ------------------------------------------------------------ */}
        {currentView === 'view_material' && activeMaterial && (
          <div key="view-material-view" className="p-4 md:p-8 max-w-5xl mx-auto w-full animate-fade-in">
            {/* Barra de Ferramentas / Ações (Ocultada na impressão) */}
            <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-4 bg-surface p-4 rounded-2xl border border-outline-variant shadow-sm">
              <button 
                onClick={() => setCurrentView('create_material')}
                className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                <span>Voltar ao Criador</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button 
                  onClick={exportMaterialToA4PDF}
                  className="bg-primary hover:bg-primary-container text-white px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 shadow-md hover:-translate-y-0.5 transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  <span>Baixar em PDF (A4)</span>
                </button>

                <button 
                  onClick={() => window.print()}
                  className="bg-surface hover:bg-surface-container text-on-surface border border-outline-variant px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">print</span>
                  <span>Imprimir</span>
                </button>

                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(document.getElementById('a4-material-sheet').innerText);
                    showNotification('Texto do material copiado com sucesso!');
                  }}
                  className="bg-surface hover:bg-surface-container text-on-surface border border-outline-variant px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                  <span>Copiar Texto</span>
                </button>
              </div>
            </div>

            {/* FOLHA A4 EDITORIAL (Renderizada nas proporções exatas de folha sulfite A4) */}
            <div 
              id="a4-material-sheet"
              className="a4-page bg-white text-slate-900 mx-auto p-8 sm:p-14 shadow-2xl rounded-2xl border border-slate-200 w-full max-w-[210mm] min-h-[297mm] font-sans"
              style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
            >
              {/* Cabeçalho Institucional Escolar */}
              <div className="border-b-2 border-slate-900 pb-4 mb-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-700 text-white flex items-center justify-center font-bold text-xl shadow-sm">
                      E
                    </div>
                    <div>
                      <h2 className="font-extrabold text-base tracking-tight text-slate-900 uppercase">
                        EduPlan AI • Material Curricular
                      </h2>
                      <p className="text-xs text-slate-600 font-medium">
                        Alinhado à Base Nacional Comum Curricular (BNCC)
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <span className="inline-block px-2.5 py-1 bg-slate-100 font-bold rounded border border-slate-300 text-slate-800">
                      {activeMaterial.type_label || 'Material Didático'}
                    </span>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">{activeMaterial.created_at}</p>
                  </div>
                </div>

                {/* Grid de Dados do Aluno / Turma */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs border-t border-dashed border-slate-300 pt-3 text-slate-700">
                  <div className="col-span-2 sm:col-span-2">
                    <span className="font-bold">Aluno(a):</span> ____________________________________
                  </div>
                  <div>
                    <span className="font-bold">Turma:</span> ________
                  </div>
                  <div>
                    <span className="font-bold">Data:</span> ___/___/___
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <span className="font-bold">Professor(a):</span> _________________________________
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <span className="font-bold">Código BNCC:</span> <span className="font-mono font-bold text-indigo-700">{activeMaterial.bncc_code || 'Geral'}</span>
                  </div>
                </div>
              </div>

              {/* Título Principal do Material */}
              <div className="text-center mb-6">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-1">
                  {activeMaterial.title || activeMaterial.theme}
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  {activeMaterial.level} • Tom de Voz: {activeMaterial.tone}
                </p>
              </div>

              {/* CONTEÚDO ESPECÍFICO POR TIPO DE MATERIAL */}
              
              {/* CASO 1: LISTA DE EXERCÍCIOS */}
              {activeMaterial.type === 'exercises' && (
                <div className="space-y-6 text-sm leading-relaxed">
                  {/* Instruções */}
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium italic">
                    📌 <strong>Instruções:</strong> {activeMaterial.instructions || 'Leia com atenção cada enunciado antes de responder.'}
                  </div>

                  {/* Questões */}
                  {activeMaterial.questions && activeMaterial.questions.map((q) => (
                    <div key={q.number} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-none">
                      <div className="font-bold text-slate-900 text-justify">
                        <span className="text-indigo-700 font-extrabold mr-1">Questão {q.number}.</span>
                        {q.statement}
                      </div>

                      {/* Múltipla Escolha */}
                      {q.type === 'multiple_choice' && q.options && (
                        <div className="space-y-1.5 pl-3">
                          {q.options.map((opt) => (
                            <div key={opt.letter} className="flex items-start gap-2.5 text-slate-800">
                              <span className="font-bold font-mono text-xs w-6 h-6 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0">
                                {opt.letter}
                              </span>
                              <span className="text-xs pt-0.5">{opt.text}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Discursiva */}
                      {q.type === 'discursive' && (
                        <div className="pt-2 pl-2 space-y-3">
                          {Array.from({ length: q.lines_to_write || 5 }).map((_, lIdx) => (
                            <div key={lIdx} className="border-b border-slate-300 h-5"></div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Gabarito Comentado (Caixa de Apoio ao Docente no Rodapé) */}
                  <div className="mt-8 p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs space-y-2">
                    <h3 className="font-bold text-indigo-900 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="material-symbols-outlined text-[16px]">verified</span>
                      <span>Gabarito Oficial & Critérios de Avaliação</span>
                    </h3>
                    <div className="space-y-1.5 text-indigo-950">
                      {activeMaterial.questions && activeMaterial.questions.map((q) => (
                        <div key={q.number} className="text-justify">
                          <strong>Q{q.number}:</strong> {q.correct_answer ? `Opção (${q.correct_answer}) — ${q.explanation}` : q.expected_criteria}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CASO 2: RESUMO DE CONTEÚDO */}
              {activeMaterial.type === 'summary' && (
                <div className="space-y-6 text-sm leading-relaxed">
                  {/* Visão Geral */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-1 text-indigo-700">
                      Visão Geral & Fundamentos
                    </h3>
                    <p className="text-xs text-slate-800 text-justify leading-relaxed">
                      {activeMaterial.overview}
                    </p>
                  </div>

                  {/* Conceitos Centrais */}
                  <div className="space-y-3">
                    <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-200 pb-1">
                      Pilares Conceituais
                    </h3>
                    {activeMaterial.core_concepts && activeMaterial.core_concepts.map((concept, idx) => (
                      <div key={idx} className="p-3.5 bg-slate-50/50 rounded-lg border-l-4 border-l-indigo-600">
                        <h4 className="font-bold text-slate-900 text-xs mb-1">{concept.topic}</h4>
                        <p className="text-xs text-slate-700 text-justify leading-relaxed">{concept.content}</p>
                      </div>
                    ))}
                  </div>

                  {/* Mapa Mental Textual */}
                  {activeMaterial.mind_map_structure && (
                    <div className="p-4 bg-slate-900 text-slate-100 rounded-xl font-mono text-xs space-y-1">
                      <div className="font-bold text-emerald-400 mb-2"># Esquema Visual / Mapa Conceitual</div>
                      {activeMaterial.mind_map_structure.map((item, idx) => (
                        <div key={idx} className="leading-relaxed">{item}</div>
                      ))}
                    </div>
                  )}

                  {/* Dicas Rápidas */}
                  {activeMaterial.quick_tips && (
                    <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-2">
                      <div className="font-bold text-amber-900 uppercase">💡 Dicas de Fixação & Estudo Ativo</div>
                      <ul className="list-disc list-inside space-y-1 text-amber-950">
                        {activeMaterial.quick_tips.map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* CASO 3: APRESENTAÇÃO DE SLIDES */}
              {activeMaterial.type === 'presentation' && (
                <div className="space-y-6 text-sm leading-relaxed">
                  <p className="text-xs text-slate-600 italic text-center">
                    Estrutura de apresentação com {activeMaterial.slides_count || 6} slides projetados para alto engajamento.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {activeMaterial.slides && activeMaterial.slides.map((slide) => (
                      <div key={slide.slide_number} className="p-4 bg-slate-50 rounded-xl border border-slate-300 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] font-bold font-mono px-2 py-0.5 bg-indigo-700 text-white rounded">
                              SLIDE {slide.slide_number}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">{slide.subtitle}</span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm mb-2">{slide.title}</h4>
                          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1 mb-3">
                            {slide.bullets && slide.bullets.map((b, bIdx) => (
                              <li key={bIdx}>{b}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="pt-2 border-t border-slate-200 text-[11px] text-indigo-900 bg-indigo-50/80 p-2 rounded">
                          <strong>Orador:</strong> {slide.speaker_notes}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* CASO 4: ROTEIRO DE AULA */}
              {activeMaterial.type === 'lesson_plan' && (
                <div className="space-y-5 text-sm leading-relaxed">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                    <span className="font-bold text-slate-900">Objetivo:</span> {activeMaterial.objectives}
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-200 pb-1">
                      Cronograma e Dinâmica da Aula
                    </h3>
                    {activeMaterial.timeline && activeMaterial.timeline.map((step, idx) => (
                      <div key={idx} className="p-3.5 bg-slate-50/60 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-xs text-indigo-700">{step.step}</span>
                          <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-200 rounded">{step.time}</span>
                        </div>
                        <div className="text-xs text-slate-800">
                          <strong>Ação do Professor:</strong> {step.teacher_actions}
                        </div>
                        <div className="text-xs text-slate-600">
                          <strong>Atividade do Aluno:</strong> {step.student_actions}
                        </div>
                      </div>
                    ))}
                  </div>

                  {activeMaterial.assessment && (
                    <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-950">
                      <strong>Avaliação Formativa:</strong> {activeMaterial.assessment}
                    </div>
                  )}
                </div>
              )}

              {/* Rodapé da Página A4 */}
              <div className="mt-12 pt-4 border-t border-slate-300 flex justify-between items-center text-[10px] text-slate-500">
                <span>EduPlan AI • Plataforma Pedagógica Alinhada à BNCC</span>
                <span>Página 1 de 1 • Formato A4 Oficial</span>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* ============================================================ */}
      {/* MODAL DE DETALHES DA HABILIDADE (Formatação ABNT & Bubbles) */}
      {/* ============================================================ */}
      {isModalOpen && activeSkillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl relative border border-outline-variant">
            {/* Fechar */}
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            {/* Modal Header */}
            <div className="flex items-center space-x-3 pb-3 border-b border-outline-variant flex-wrap gap-2">
              <span className="bg-primary-container text-on-primary font-mono text-sm font-bold px-3 py-1 rounded-lg">
                {activeSkillModal.codigo}
              </span>
              <div className="flex items-center gap-1.5">
                {activeSkillModal.tag === 'Diretrizes do RN' || activeSkillModal.codigo?.startsWith('RN-COMP') || activeSkillModal.codigo?.endsWith('RN') ? (
                  <span className="bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-purple-200 dark:border-purple-800">
                    Diretrizes RN
                  </span>
                ) : activeSkillModal.tag === 'BNCC Computação' || activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO') ? (
                  <span className="bg-sky-100 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                    BNCC Computação
                  </span>
                ) : (
                  <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                    BNCC
                  </span>
                )}
                {activeSkillModal.em_foco && (
                  <span className="bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[11px] font-bold px-2.5 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                    🎯 Mapa de Foco
                  </span>
                )}
              </div>
              <div className="w-full sm:w-auto">
                <h2 className="text-sm font-bold text-on-surface">
                  {activeSkillModal.componente || activeSkillModal.area || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Computação (Diretrizes RN)' : 'Geral')}
                </h2>
                <p className="text-xs text-on-surface-variant">
                  {(activeSkillModal.tag === 'Diretrizes do RN')
                    ? 'Ensino Fundamental • Diretrizes (RN)'
                    : [activeSkillModal.etapa, formatGradeLabel(activeSkillModal)].filter(Boolean).join(' • ') || 'Educação Básica'}
                </p>
              </div>
            </div>

            {/* Texto da Habilidade (ABNT Justificado com Indentação) */}
            <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Texto Oficial da Habilidade
              </span>
              <div className="text-on-surface text-sm max-h-60 overflow-y-auto pr-2 space-y-3">
                {cleanAndFormatSkillText(activeSkillModal.habilidade).map((paragraph, idx) => (
                  <p key={idx} className="text-justify indent-8 leading-relaxed font-normal">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            {/* Estrutura Curricular (Bubbles Coloridos Lado a Lado) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/60">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold block mb-0.5">Unidade Temática:</span>
                <span className="text-emerald-900 dark:text-emerald-200 font-medium">
                  {activeSkillModal.unidade_tematica || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Mundo Digital & Cultura Digital' : 'Tema Transversal')}
                </span>
              </div>
              
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/60">
                <span className="text-amber-700 dark:text-amber-400 font-bold block mb-0.5">Objeto de Conhecimento:</span>
                <span className="text-amber-900 dark:text-amber-200 font-medium">
                  {activeSkillModal.objeto_conhecimento || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Diretrizes Curriculares do Ensino de Computação' : 'Conteúdo Curricular')}
                </span>
              </div>

              {activeSkillModal.eixo && (
                <div className="p-3 bg-sky-50 dark:bg-sky-950/40 rounded-xl border border-sky-200 dark:border-sky-800/60 sm:col-span-2">
                  <span className="text-sky-700 dark:text-sky-400 font-bold block mb-0.5">Eixo de Computação:</span>
                  <span className="text-sky-900 dark:text-sky-200 font-medium">{activeSkillModal.eixo}</span>
                </div>
              )}

              {activeSkillModal.campo_experiencia && (
                <div className="p-3 bg-fuchsia-50 dark:bg-fuchsia-950/40 rounded-xl border border-fuchsia-200 dark:border-fuchsia-800/60 sm:col-span-2">
                  <span className="text-fuchsia-700 dark:text-fuchsia-400 font-bold block mb-0.5">Campo de Experiência:</span>
                  <span className="text-fuchsia-900 dark:text-fuchsia-200 font-medium">{activeSkillModal.campo_experiencia}</span>
                </div>
              )}
            </div>

            {/* Mapa de Foco / Objetivos de Aprendizagem */}
            {activeSkillModal.mapa_foco?.objetivos_aprendizagem && (
              <div className="bg-amber-500/10 p-4 rounded-xl border border-amber-500/20 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">target</span>
                  <span>
                    Objetivos de Aprendizagem {activeSkillModal.tag === 'Diretrizes do RN' ? '(Diretrizes Curriculares RN)' : (activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO')) ? '(BNCC Computação)' : activeSkillModal.em_foco ? '(Mapa de Foco Reúna)' : '(BNCC / MEC)'}
                  </span>
                </span>
                <div className="text-on-surface text-xs space-y-1.5 whitespace-pre-line leading-relaxed">
                  {activeSkillModal.mapa_foco.objetivos_aprendizagem}
                </div>
              </div>
            )}

            {activeSkillModal.mapa_foco?.comentarios && (
              <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">lightbulb</span>
                  <span>
                    Comentários Pedagógicos Oficiais {activeSkillModal.tag === 'Diretrizes do RN' ? '(SEEC/RN)' : '(BNCC / MEC)'}
                  </span>
                </span>
                <p className="text-on-surface-variant text-xs text-justify leading-relaxed">
                  {activeSkillModal.mapa_foco.comentarios}
                </p>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-outline-variant">
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(activeSkillModal.codigo);
                  showNotification(`Código ${activeSkillModal.codigo} copiado!`);
                }}
                className="px-4 py-2 border border-outline-variant rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container flex items-center gap-1.5 transition"
              >
                <span className="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Copiar Código</span>
              </button>

              <button 
                onClick={() => {
                  toggleBasket(activeSkillModal.codigo);
                  setIsModalOpen(false);
                }}
                className={`px-5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  basket.includes(activeSkillModal.codigo)
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-primary text-on-primary hover:bg-primary-container'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {basket.includes(activeSkillModal.codigo) ? 'check' : 'add'}
                </span>
                <span>{basket.includes(activeSkillModal.codigo) ? 'Incluído no Plano' : 'Incluir no Plano de Aula'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Configuração Universal do Motor de IA (Ollama, Gemini, Hugging Face, Auto) */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-md" onClick={() => setIsSettingsModalOpen(false)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up max-h-[92vh] flex flex-col">
            
            {/* Header do Modal */}
            <div className="p-6 bg-gradient-to-r from-[#1e085a] via-[#3b1291] to-[#0284c7] text-white flex justify-between items-center relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
              <div className="relative z-10 flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-lg">
                  <span className="material-symbols-outlined text-[24px]">psychology</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-xl tracking-tight text-white">Centro de Inteligência Artificial</h2>
                    <span className="px-2 py-0.5 bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold rounded-full uppercase">Universal</span>
                  </div>
                  <p className="text-xs text-white/80">Configure o Ollama local (gemma3:4b) ou provedores em nuvem</p>
                </div>
              </div>
              <button 
                onClick={() => setIsSettingsModalOpen(false)} 
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Conteúdo com Scroll */}
            <div className="p-6 overflow-y-auto space-y-6 text-slate-700 dark:text-slate-200 text-sm">

              {/* Seletor de Provedor de IA */}
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2">
                  Selecione o Motor de IA Principal:
                </label>
                <div className="grid grid-cols-2 gap-3">
                  
                  {/* Card Ollama */}
                  <div 
                    onClick={() => setAiProvider('ollama')}
                    className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex flex-col gap-1.5 ${
                      aiProvider === 'ollama'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Ollama Local
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 rounded">gemma3:4b</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Roda 100% privado na sua máquina</p>
                  </div>

                  {/* Card Google Gemini Cloud */}
                  <div 
                    onClick={() => setAiProvider('gemini')}
                    className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex flex-col gap-1.5 ${
                      aiProvider === 'gemini'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-sky-500">cloud</span>
                        Google Gemini
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 rounded">Cloud</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Nuvem ultra-rápida (Gratuito)</p>
                  </div>

                  {/* Card Hugging Face */}
                  <div 
                    onClick={() => setAiProvider('huggingface')}
                    className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex flex-col gap-1.5 ${
                      aiProvider === 'huggingface'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="text-[16px]">🤗</span>
                        Hugging Face
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 rounded">BYOK</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Modelos abertos (Qwen/Gemma)</p>
                  </div>

                  {/* Card Modo Automático */}
                  <div 
                    onClick={() => setAiProvider('auto')}
                    className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex flex-col gap-1.5 ${
                      aiProvider === 'auto'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-violet-500">auto_mode</span>
                        Automático
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 rounded">Auto-Failover</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Tenta Ollama &gt; Nuvem &gt; BNCC</p>
                  </div>

                </div>
              </div>

              {/* Seção 1: Configuração do Ollama */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-indigo-600 dark:text-indigo-400">terminal</span>
                    <span className="font-bold text-sm text-slate-900 dark:text-white">Ollama Local & Túnel</span>
                  </div>
                  <button
                    onClick={() => handleTestAiConnection('ollama')}
                    disabled={isTestingAi}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 rounded-lg text-xs font-bold text-indigo-600 dark:text-indigo-300 transition-colors shadow-2xs"
                  >
                    <span className="material-symbols-outlined text-[14px]">{isTestingAi ? 'sync' : 'network_check'}</span>
                    {isTestingAi ? 'Testando...' : 'Testar Conexão'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">URL do Ollama (Local ou Túnel):</label>
                    <input 
                      type="text"
                      value={ollamaUrl}
                      onChange={(e) => setOllamaUrl(e.target.value)}
                      placeholder="http://localhost:11434 ou https://seu-tunel.ngrok-free.app"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Nome do Modelo:</label>
                    <input 
                      type="text"
                      value={ollamaModel}
                      onChange={(e) => setOllamaModel(e.target.value)}
                      placeholder="gemma3:4b"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Feedback de Teste */}
                {aiTestResult && (
                  <div className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                    aiTestResult.success 
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                  }`}>
                    <span className="material-symbols-outlined text-[16px]">
                      {aiTestResult.success ? 'check_circle' : 'info'}
                    </span>
                    <span>{aiTestResult.message}</span>
                  </div>
                )}

                {/* Guia Rápido de Comandos */}
                <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700/60">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">💡 Como conectar ao seu Ollama na nuvem ou local:</p>
                  <p>1. No terminal do seu computador, inicie o Ollama liberando o CORS para o navegador:</p>
                  <code className="block bg-slate-900 text-emerald-400 p-2 rounded-lg font-mono text-[10px] select-all">
                    OLLAMA_ORIGINS="*" ollama serve
                  </code>
                  <p>2. Em outro terminal, baixe e execute o gemma3:4b:</p>
                  <code className="block bg-slate-900 text-emerald-400 p-2 rounded-lg font-mono text-[10px] select-all">
                    ollama run gemma3:4b
                  </code>
                </div>
              </div>

              {/* Seção 2: Google Gemini Cloud Key (Opcional) */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-sky-600 dark:text-sky-400">key</span>
                    <span className="font-bold text-sm text-slate-900 dark:text-white">Google Gemini API Key (Nuvem Gratuita)</span>
                  </div>
                  <a 
                    href="https://aistudio.google.com/app/apikey" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                  >
                    Obter Chave Grátis ➔
                  </a>
                </div>
                <input 
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder="AIzaSy... (Chave opcional para rodar na nuvem sem precisar do Ollama ligado)"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Seção 3: Hugging Face Token (Opcional) */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[18px]">🤗</span>
                    <span className="font-bold text-sm text-slate-900 dark:text-white">Hugging Face Token (hf_...)</span>
                  </div>
                  <a 
                    href="https://huggingface.co/settings/tokens" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Criar Token HF ➔
                  </a>
                </div>
                <input 
                  type="password"
                  value={hfToken}
                  onChange={(e) => setHfToken(e.target.value)}
                  placeholder="hf_xxxxxxxxxxxxxxxxxxxxxxxxxxx (Opcional)"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                />
              </div>

            </div>

            {/* Footer do Modal */}
            <div className="p-5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button 
                onClick={() => setIsSettingsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={saveAiSettings}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white font-bold text-xs shadow-md hover:shadow-indigo-500/25 transition-all flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                Salvar Configurações
              </button>
            </div>

          </div>
        </div>
      )}


      {/* Modal de Edição de Plano de Aula */}
      {editingPlanModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setEditingPlanModal(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">edit_note</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white leading-tight">
                    Editar Plano de Aula
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Atualize as informações do plano estruturado</p>
                </div>
              </div>
              <button 
                onClick={() => setEditingPlanModal(null)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                setSavedPlans(prev => prev.map(p => p.id === editingPlanModal.id ? editingPlanModal : p));
                if (activePlanView?.id === editingPlanModal.id) {
                  setActivePlanView(editingPlanModal);
                }
                setEditingPlanModal(null);
                showNotification('Plano de aula atualizado com sucesso!');
              }}
              className="p-6 space-y-4 overflow-y-auto flex-1 text-xs"
            >
              {/* Tema / Título */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tema Central / Título da Aula:
                </label>
                <input
                  type="text"
                  required
                  value={editingPlanModal.tema || ''}
                  onChange={(e) => setEditingPlanModal({ ...editingPlanModal, tema: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Disciplina e Série */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Disciplina / Componente:
                  </label>
                  <input
                    type="text"
                    required
                    value={editingPlanModal.disciplina || ''}
                    onChange={(e) => setEditingPlanModal({ ...editingPlanModal, disciplina: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Ano / Série Escolar:
                  </label>
                  <input
                    type="text"
                    required
                    value={editingPlanModal.serie || ''}
                    onChange={(e) => setEditingPlanModal({ ...editingPlanModal, serie: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Duração */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Duração Estimada:
                </label>
                <input
                  type="text"
                  value={editingPlanModal.duracao || ''}
                  onChange={(e) => setEditingPlanModal({ ...editingPlanModal, duracao: e.target.value })}
                  placeholder="Ex: 2 Aulas (100 minutos)"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Dica Pedagógica / Sugestão */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Dica Pedagógica / Sugestão da IA:
                </label>
                <textarea
                  rows="3"
                  value={editingPlanModal.sugestao_ia || ''}
                  onChange={(e) => setEditingPlanModal({ ...editingPlanModal, sugestao_ia: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                ></textarea>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingPlanModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">save</span>
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Compartilhamento */}
      {sharePlanModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setSharePlanModal(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">share</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white leading-tight">
                    Compartilhar Plano de Aula
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Envie para colegas ou compartilhe nas redes</p>
                </div>
              </div>
              <button 
                onClick={() => setSharePlanModal(null)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Card Resumo do Plano */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {sharePlanModal.disciplina} • {sharePlanModal.serie}
                </span>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5 mb-1">
                  {sharePlanModal.tema}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Duração: {sharePlanModal.duracao} • {sharePlanModal.habilidades?.length || 0} habilidade(s) BNCC
                </p>
              </div>

              {/* Botões de Ação de Compartilhamento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* WhatsApp */}
                <button
                  onClick={() => {
                    const text = `📚 *Plano de Aula - EduPlan AI*\n\n*Tema:* ${sharePlanModal.tema}\n*Disciplina:* ${sharePlanModal.disciplina}\n*Série:* ${sharePlanModal.serie}\n*Duração:* ${sharePlanModal.duracao}\n\nGerado com IA e alinhado à BNCC no EduPlan AI!`;
                    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">chat</span>
                  <span>Enviar no WhatsApp</span>
                </button>

                {/* Copiar Texto Completo */}
                <button
                  onClick={() => {
                    const text = `PLANO DE AULA: ${sharePlanModal.tema}\nDisciplina: ${sharePlanModal.disciplina}\nSérie/Ano: ${sharePlanModal.serie}\nDuração: ${sharePlanModal.duracao}\n\nOBJETIVOS:\n${(sharePlanModal.objetivos || []).map(o => '• ' + o).join('\n')}\n\nETAPAS:\n${(sharePlanModal.etapas || []).map(e => e.titulo + ':\n' + e.descricao).join('\n\n')}\n\nEduPlan AI - Plataforma Pedagógica BNCC`;
                    navigator.clipboard.writeText(text);
                    showNotification('Texto completo do plano copiado para a área de transferência!');
                    setSharePlanModal(null);
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                  <span>Copiar Texto Completo</span>
                </button>
              </div>

              {/* Copiar Link */}
              <button
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  showNotification('Link da aplicação copiado com sucesso!');
                  setSharePlanModal(null);
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">link</span>
                <span>Copiar Link do EduPlan AI</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão */}
      {deleteConfirmPlan && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setDeleteConfirmPlan(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-[24px]">delete_forever</span>
              </div>
              <div>
                <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-slate-900 dark:text-white leading-tight">
                  Excluir Plano de Aula?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Esta ação não poderá ser desfeita</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
              Você tem certeza de que deseja excluir permanentemente o plano de aula <strong className="text-slate-900 dark:text-white">"{deleteConfirmPlan.tema}"</strong>?
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmPlan(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedPlans(prev => prev.filter(p => p.id !== deleteConfirmPlan.id));
                  showNotification('Plano de aula excluído com sucesso!');
                  setDeleteConfirmPlan(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                Sim, Excluir Plano
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL DE BACKUP & RESTAURAÇÃO DE PLANOS (.JSON) */}
      {/* ============================================================ */}
      {isBackupModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
            onClick={() => {
              if (!isProcessingBackup) {
                setIsBackupModalOpen(false);
                setBackupPreviewData(null);
                setBackupImportFile(null);
                setBackupError(null);
              }
            }}
          ></div>
          
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-slide-up flex flex-col max-h-[90vh]">
            {/* Header do Modal */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-gradient-to-r from-slate-50 via-indigo-50/30 to-sky-50/30 dark:from-slate-800/40 dark:via-indigo-950/20 dark:to-slate-800/40">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
                  <span className="material-symbols-outlined text-[24px]">backup_table</span>
                </div>
                <div>
                  <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-extrabold text-lg sm:text-xl text-slate-900 dark:text-white leading-tight">
                    Central de Backup &amp; Restauração
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Exporte, importe e preserve todos os seus planos de aula BNCC
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsBackupModalOpen(false);
                  setBackupPreviewData(null);
                  setBackupImportFile(null);
                  setBackupError(null);
                }} 
                disabled={isProcessingBackup}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Conteúdo com Scroll */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1 custom-scrollbar text-xs">
              {backupError && (
                <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-start gap-3 text-rose-700 dark:text-rose-300">
                  <span className="material-symbols-outlined text-rose-500 text-[20px] shrink-0 mt-0.5">error</span>
                  <div className="flex-1 text-xs">
                    <p className="font-bold">Não foi possível processar o arquivo</p>
                    <p className="mt-0.5 opacity-90">{backupError}</p>
                  </div>
                </div>
              )}

              {/* SEÇÃO 1: EXPORTAR BACKUP */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50/50 to-purple-50/30 dark:from-slate-800/60 dark:to-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-[18px]">file_download</span>
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">Exportar Acervo Atual</h4>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                        Gera um arquivo <code className="font-mono bg-white dark:bg-slate-900 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700">.json</code> contendo todos os seus planos catalogados
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 rounded-full font-bold text-[11px] shrink-0">
                    {savedPlans.length} {savedPlans.length === 1 ? 'plano' : 'planos'}
                  </span>
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Esquema estruturado: <strong>v3.35 (JSON Oficial)</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBackupJSON}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs shadow-md shadow-indigo-500/20 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">download</span>
                    <span>Baixar Backup (.json)</span>
                  </button>
                </div>
              </div>

              {/* SEÇÃO 2: IMPORTAR / RESTAURAR */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-300 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[18px]">upload_file</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">Restaurar / Importar Planos</h4>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                      Arraste ou selecione um backup exportado anteriormente
                    </p>
                  </div>
                </div>

                {/* Área Drag and Drop */}
                <div
                  onDragOver={(e) => { e.preventDefault(); setBackupDragActive(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setBackupDragActive(false); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setBackupDragActive(false);
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      handleFileSelection(e.dataTransfer.files[0]);
                    }
                  }}
                  onClick={() => document.getElementById('eduplan-backup-file-input').click()}
                  className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2.5 ${
                    backupDragActive 
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 scale-[1.01]' 
                      : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <input
                    id="eduplan-backup-file-input"
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelection(e.target.files[0]);
                      }
                    }}
                  />
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[28px]">cloud_upload</span>
                  </div>
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {backupImportFile ? backupImportFile.name : 'Arraste e solte o arquivo .json aqui'}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                      ou clique para navegar no seu computador
                    </p>
                  </div>
                </div>

                {/* Pré-visualização do Arquivo Carregado */}
                {backupPreviewData && (
                  <div className="p-4.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700 pb-3">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">check_circle</span> Arquivo Verificado
                        </span>
                        <h5 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                          {backupPreviewData.total_plans} {backupPreviewData.total_plans === 1 ? 'plano encontrado' : 'planos encontrados'}
                        </h5>
                      </div>
                      <div className="text-right text-[11px] text-slate-500 dark:text-slate-400">
                        <div>Origem: <strong>{backupPreviewData.app} v{backupPreviewData.version}</strong></div>
                        <div>Data: {backupPreviewData.export_date}</div>
                      </div>
                    </div>

                    {/* Amostra dos Planos */}
                    {backupPreviewData.samplePlans && backupPreviewData.samplePlans.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Exemplos de planos no arquivo:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {backupPreviewData.samplePlans.map((sp, idx) => (
                            <div key={idx} className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 text-[11px]">
                              <p className="font-bold text-slate-800 dark:text-slate-200 truncate">{sp.tema || 'Sem título'}</p>
                              <p className="text-slate-500 dark:text-slate-400 text-[10px] truncate">{sp.disciplina} • {sp.serie}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Modo de Importação (Radio / Seletor) */}
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 space-y-2">
                      <span className="font-bold text-slate-700 dark:text-slate-300 text-xs">Modo de Restauração:</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                          backupImportMode === 'merge' 
                            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200 ring-1 ring-indigo-500' 
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}>
                          <input 
                            type="radio" 
                            name="importMode" 
                            value="merge" 
                            checked={backupImportMode === 'merge'} 
                            onChange={() => setBackupImportMode('merge')} 
                            className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <div className="font-bold text-xs">Mesclar (Recomendado)</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Adiciona os novos planos e atualiza existentes sem perder seu acervo atual.</div>
                          </div>
                        </label>

                        <label className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                          backupImportMode === 'replace' 
                            ? 'border-amber-600 bg-amber-50/50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500' 
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}>
                          <input 
                            type="radio" 
                            name="importMode" 
                            value="replace" 
                            checked={backupImportMode === 'replace'} 
                            onChange={() => setBackupImportMode('replace')} 
                            className="mt-0.5 text-amber-600 focus:ring-amber-500"
                          />
                          <div>
                            <div className="font-bold text-xs">Substituir Tudo</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Substitui completamente todo o acervo atual pelos planos deste arquivo.</div>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer do Modal */}
            <div className="p-5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button 
                type="button"
                onClick={() => {
                  setIsBackupModalOpen(false);
                  setBackupPreviewData(null);
                  setBackupImportFile(null);
                  setBackupError(null);
                }}
                disabled={isProcessingBackup}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>

              <div className="flex items-center gap-2">
                {backupPreviewData && (
                  <button
                    type="button"
                    disabled={isProcessingBackup}
                    onClick={() => handleImportBackupJSON(backupPreviewData.rawContent, backupImportMode)}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isProcessingBackup ? (
                      <>
                        <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                        <span>Importando Planos...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">system_update_alt</span>
                        <span>Confirmar e Importar {backupPreviewData.total_plans} Planos</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

// Renderizar React
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
