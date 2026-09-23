window.normalizePlanData = function normalizePlanData(plan, skillsPool = []) {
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

  const visao_geral = plan.visao_geral || plan.overview || `Esta aula orienta os estudantes na investigação crítica e reflexão sobre ${tema}, articulando os conceitos curriculares de ${disciplina} com a análise de fontes, situações práticas e engajamento colaborativo.`;

  let materiais_necessarios = plan.materiais_necessarios || plan.materiais || plan.resources || plan.recursos || [];
  if (typeof materiais_necessarios === 'string') materiais_necessarios = [materiais_necessarios];
  if (!Array.isArray(materiais_necessarios) || materiais_necessarios.length === 0) {
    materiais_necessarios = [
      `Cópias de textos, charges e fontes documentais sobre ${tema}.`,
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

  let avaliacao = plan.avaliacao || {};
  if (typeof avaliacao === 'string') {
    avaliacao = { tarefa: avaliacao, resposta_exemplar: 'Resposta fundamentada demonstrando domínio dos conceitos.' };
  } else if (!avaliacao.tarefa) {
    avaliacao = {
      tarefa: `Os alunos devem escrever um breve parágrafo (5 a 8 linhas) respondendo à seguinte pergunta: "Como as transformações estudadas em ${tema} impactaram a vida da população e a organização social? Justifique citando um mecanismo institucional e um exemplo concreto."`,
      resposta_exemplar: `O aluno deve argumentar demonstrando compreensão dos mecanismos de poder e das consequências sociais, citando exemplos de como as estruturas foram preservadas ou transformadas e justificando com base nas evidências analisadas.`
    };
  }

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
};
