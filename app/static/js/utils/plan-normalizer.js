window.deriveComponente = function deriveComponente(basket, pool) {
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

window.recursosDigitaisDoPlano = function recursosDigitaisDoPlano(plan) {
  const ehValido = (item) => item && typeof item === 'object'
    && typeof item.url === 'string' && typeof item.titulo === 'string' && item.titulo.trim() !== '';
  const diretos = (plan && Array.isArray(plan.recursos_digitais))
    ? plan.recursos_digitais.filter(ehValido)
    : [];
  if (diretos.length > 0) {
    // Plano salvo guarda foto do recurso; o estado do link vem da última
    // verificação. Link quebrado entra substituído por equivalente vivo,
    // sem quebrar o plano; sem equivalente, o card sai.
    const seletor = window.RecursosSelector;
    if (seletor && typeof seletor.comStatusLink === 'function'
      && Array.isArray(window.__RECURSOS_CATALOG) && window.__RECURSOS_CATALOG.length > 0) {
      const ids = diretos.map(r => r.id).filter(Boolean);
      if (ids.length === diretos.length && typeof seletor.resolveRecursosIds === 'function') {
        try {
          const resolvidos = seletor.resolveRecursosIds(ids);
          if (Array.isArray(resolvidos)) return resolvidos;
        } catch (err) { /* mantém a foto salva abaixo */ }
      }
      return diretos.map(r => seletor.comStatusLink(r)).filter(r => !seletor.linkQuebrado(r));
    }
    return diretos;
  }
  const ids = (plan && Array.isArray(plan.recursos_digitais_ids)) ? plan.recursos_digitais_ids : [];
  if (ids.length > 0 && window.RecursosSelector && typeof window.RecursosSelector.resolveRecursosIds === 'function') {
    try {
      const resolvidos = window.RecursosSelector.resolveRecursosIds(ids);
      if (Array.isArray(resolvidos) && resolvidos.length > 0) return resolvidos;
    } catch (err) {
      return [];
    }
  }
  return [];
};

window.normalizePlanData = function normalizePlanData(plan, skillsPool = []) {
  const pool = (Array.isArray(skillsPool) && skillsPool.length > 0) ? skillsPool : (window._bncc_skills_cache || []);

  const componenteUnicoDoPool = () => {
    const vistos = [];
    for (let i = 0; i < pool.length; i++) {
      const comp = pool[i] && (pool[i].componente || pool[i].area);
      if (comp && vistos.indexOf(comp) === -1) vistos.push(comp);
    }
    return vistos.length === 1 ? vistos[0] : '';
  };

  const componenteEm = (serieComponente) => {
    const texto = String(serieComponente || '').trim();
    if (!texto || texto.indexOf(':') === -1) return '';
    return texto.slice(texto.lastIndexOf(':') + 1).trim();
  };

  if (!plan) {
    const disciplinaNeutra = componenteUnicoDoPool() || 'Componente Curricular';
    const serieNeutra = '9º Ano - Ensino Fundamental';
    const materiaisNeutros = [
      'Cópias de textos, imagens e fontes documentais sobre o tema da aula.',
      'Cartões de estudo de caso e questões orientadoras para pequenos grupos.',
      'Papel pardo, cartolinas e marcadores para produção coletiva.'
    ];
    return {
      serie_componente: `${serieNeutra}: ${disciplinaNeutra}`,
      tema: 'Plano de Aula',
      disciplina: disciplinaNeutra,
      serie: serieNeutra,
      duracao: '2 aulas (100 min)',
      metodologia: 'Metodologias Ativas e Aprendizagem Colaborativa',
      ai_engine: 'ollama/gemma3:4b',
      visao_geral: `Esta aula orienta os estudantes na investigação crítica e reflexão sobre o tema proposto, articulando os conceitos curriculares de ${disciplinaNeutra} com a análise de fontes, situações práticas e engajamento colaborativo.`,
      materiais_necessarios: materiaisNeutros,
      preparacao_necessaria: [
        'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração ativa.',
        `Selecionar e imprimir as fontes de estudo e documentos orientadores de ${disciplinaNeutra}.`,
        'Preparar um quadro comparativo coletivo que será preenchido durante a síntese das atividades.'
      ],
      equivocos_comuns: [
        {
          equivoco: `A ideia simplificada de que os processos estudados em ${disciplinaNeutra} ocorreram sem tensões ou divergências.`,
          onde_abordar: 'Atividade 1',
          estrategias: 'Questionar os estudantes sobre quem eram os protagonistas envolvidos e quais interesses orientavam as ações no contexto estudado.'
        },
        {
          equivoco: `A crença de que as consequências do tema foram homogêneas para toda a sociedade.`,
          onde_abordar: 'Atividade 3',
          estrategias: 'Apresentar dados e relatos comparativos para demonstrar o impacto diferenciado entre diferentes segmentos.'
        }
      ],
      atividades: [
        {
          titulo: 'Atividade 1: Investigação Inicial e Levantamento de Hipóteses',
          visao_geral: 'Os alunos compreenderão o contexto inicial e as tensões fundamentais do tema.',
          descricao: 'Apresente aos grupos uma fonte disparadora sobre o tema. Instrua os alunos a listar as características principais. Facilite uma discussão mediada com uma pergunta provocadora. Sintetize as respostas focando na estrutura do conceito.',
          equivoco_comum: 'Achar que o processo foi uniforme. O professor intervém apresentando critérios críticos e fontes documentais.',
          diferenciacao: 'Fornecer glossários com termos-chave do conteúdo e permitir representações visuais ou esquemáticas.'
        },
        {
          titulo: 'Atividade 2: Análise dos Mecanismos e Relações de Causa',
          visao_geral: 'Os alunos analisarão os mecanismos e o funcionamento do sistema estudado.',
          descricao: 'Entregue um esquema representativo aos grupos. Peça que desenhem um fluxograma indicando as relações de causa e efeito. Aprofunde com a pergunta de facilitação. Finalize solicitando uma síntese do papel dos atores envolvidos.',
          equivoco_comum: 'Confundir aspectos superficiais com causas estruturais. O professor ressalta as conexões do sistema estudado.',
          diferenciacao: 'Utilizar a estratégia de papéis atribuídos no grupo para representação das dinâmicas.'
        },
        {
          titulo: 'Atividade 3: Conflitos, Resistências e Conexões Contemporâneas',
          visao_geral: 'Os estudantes conectarão as transformações estudadas às reações sociais e impactos práticos.',
          descricao: 'Distribua estudos de caso para os grupos com breves dossiês. Desafie os alunos a criar uma manchete ou tomada de posição. Promova um debate mediado. Conclua com uma frase-síntese de cada grupo.',
          equivoco_comum: 'Ver os eventos como fatos isolados. O professor questiona continuidades e rupturas ao longo do tempo.',
          diferenciacao: 'Oferecer dossiês em múltiplos formatos para atender a diferentes níveis de proficiência em leitura.'
        }
      ],
      avaliacao: {
        tarefa: `Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "Como as transformações estudadas em Plano de Aula impactaram a vida da população e a organização social? Justifique citando um mecanismo institucional e um exemplo concreto."`,
        resposta_exemplar: 'O aluno deve argumentar demonstrando compreensão dos conceitos centrais e das consequências estudadas, citando exemplos concretos e justificando com base nas evidências analisadas.'
      },
      habilidades: [],
      recursos: materiaisNeutros,
      recursos_digitais: [],
      objetivos: [
        'Analisar criticamente os principais aspectos do tema proposto.',
        `Investigar fontes e evidências relacionando causas e consequências em ${disciplinaNeutra}.`
      ]
    };
  }

  const rawHabs = plan.habilidades || plan.skills || plan.skill_codes || plan.basket || [];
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
  }

  const scBackend = String(plan.serie_componente || '').trim();
  const scComponente = componenteEm(scBackend);
  const derivada = window.deriveComponente(rawHabs, pool);
  const serie = plan.serie || plan.ano || plan.grade || '9º Ano - Ensino Fundamental';
  const manual = plan.disciplinaTouched ? (plan.disciplina || plan.componente || plan.area) : '';

  let disciplina = '';
  if (scComponente) disciplina = scComponente;
  else if (manual) disciplina = manual;
  else if (derivada) disciplina = derivada;
  else if (plan.disciplina || plan.componente || plan.area) disciplina = plan.disciplina || plan.componente || plan.area;
  else disciplina = 'Componente Curricular';

  const serie_componente = scBackend || `${serie}: ${disciplina}`;
  const tema = plan.tema || plan.title || plan.tema_central || 'Plano de Aula';
  const duracao = plan.duracao || plan.duration || '2 aulas (100 min)';
  const data = plan.data || plan.created_at || 'Hoje';
  const metodologia = plan.metodologia || (plan.methodology === 'investigativa' ? 'Ensino por Investigação e Análise Crítica' : 'Metodologias Ativas e Aprendizagem Colaborativa');
  const ai_engine = plan.ai_engine || plan._ai_engine || 'ollama/gemma3:4b';

  const visao_geral = plan.visao_geral || plan.overview || `Esta aula orienta os estudantes na investigação crítica e reflexão sobre ${tema}, articulando os conceitos curriculares de ${disciplina} com a análise de fontes, situações práticas e engajamento colaborativo.`;

  let materiais_necessarios = plan.materiais_necessarios || plan.materiais || plan.resources || plan.recursos || [];
  if (typeof materiais_necessarios === 'string') materiais_necessarios = [materiais_necessarios];
  if (!Array.isArray(materiais_necessarios) || materiais_necessarios.length === 0) {
    materiais_necessarios = [
      `Cópias de textos, imagens e fontes documentais sobre ${tema}.`,
      'Cartões de estudo de caso e questões orientadoras para pequenos grupos.',
      'Papel pardo, cartolinas e marcadores para produção coletiva.'
    ];
  }

  let preparacao_necessaria = plan.preparacao_necessaria || plan.preparacao || [];
  if (typeof preparacao_necessaria === 'string') preparacao_necessaria = [preparacao_necessaria];
  if (!Array.isArray(preparacao_necessaria) || preparacao_necessaria.length === 0) {
    preparacao_necessaria = [
      'Organizar a sala em grupos de quatro a cinco alunos para promover a colaboração ativa.',
      `Selecionar e imprimir as fontes de estudo e documentos orientadores de ${disciplina}.`,
      'Preparar um quadro comparativo coletivo que será preenchido durante a síntese das atividades.'
    ];
  }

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

  let atividades = plan.atividades || [];
  if (!Array.isArray(atividades) || atividades.length === 0) {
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
          equivoco_comum: 'Achar que o processo foi uniforme. O professor intervém apresentando critérios críticos e fontes documentais.',
          diferenciacao: 'Fornecer glossários com termos-chave do conteúdo e permitir representações visuais ou esquemáticas.'
        },
        {
          titulo: 'Atividade 2: Análise dos Mecanismos e Relações de Causa',
          visao_geral: 'Os alunos analisarão os mecanismos e o funcionamento do sistema estudado.',
          descricao: 'Entregue um esquema representativo aos grupos. Peça que desenhem um fluxograma indicando as relações de causa e efeito. Aprofunde com a pergunta de facilitação. Finalize solicitando uma síntese do papel dos atores envolvidos.',
          equivoco_comum: 'Confundir aspectos superficiais com causas estruturais. O professor ressalta as conexões do sistema estudado.',
          diferenciacao: 'Utilizar a estratégia de papéis atribuídos no grupo para representação das dinâmicas.'
        },
        {
          titulo: 'Atividade 3: Conflitos, Resistências e Conexões Contemporâneas',
          visao_geral: 'Os estudantes conectarão as transformações estudadas às reações sociais e impactos práticos.',
          descricao: 'Distribua estudos de caso para os grupos com breves dossiês. Desafie os alunos a criar uma manchete ou tomada de posição. Promova um debate mediado. Conclua com uma frase-síntese de cada grupo.',
          equivoco_comum: 'Ver os eventos como fatos isolados. O professor questiona continuidades e rupturas ao longo do tempo.',
          diferenciacao: 'Oferecer dossiês em múltiplos formatos para atender a diferentes níveis de proficiência em leitura.'
        }
      ];
    }
  }

  let avaliacao = plan.avaliacao || {};
  if (typeof avaliacao === 'string') {
    avaliacao = { tarefa: avaliacao, resposta_exemplar: 'Resposta fundamentada demonstrando domínio dos conceitos.' };
  } else if (!avaliacao.tarefa) {
    avaliacao = {
      tarefa: `Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "Como as transformações estudadas em ${tema} impactaram a vida da população e a organização social? Justifique citando um mecanismo institucional e um exemplo concreto."`,
      resposta_exemplar: `O aluno deve argumentar demonstrando compreensão dos conceitos e das consequências sociais, citando exemplos concretos e justificando com base nas evidências analisadas.`
    };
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
    recursos_digitais: window.recursosDigitaisDoPlano(plan),
    // Selo do toggle DUA sobrevive à normalização (editar/exportar não apaga).
    dua_ativo: !!plan.dua_ativo,
    objetivos: plan.objectives || plan.objetivos || [
      `Analisar criticamente os principais aspectos de ${tema}.`,
      `Investigar fontes e evidências relacionando causas e consequências em ${disciplina}.`
    ]
  };
};
