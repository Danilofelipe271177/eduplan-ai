window.INITIAL_CLASSES = [
  {
    id: 'class-8a-geo',
    name: '8º Ano A - Vespertino',
    subject: 'Geografia',
    grade: '8º Ano - Ensino Fundamental',
    shift: 'Vespertino',
    students_count: 28,
    aee_notes: '2 estudantes com TEA e 1 com Baixa Visão (necessitam de materiais com contraste ampliado e enunciados objetivos).',
    pedagogical_style: 'Aprendizagem Baseada em Problemas (PBL), estudos de caso regionais e cartografia tátil.',
    taught_skills: ['EF08GE15', 'EF08GE20', 'RN-GEO-08'],
    created_at: '2026-02-10'
  },
  {
    id: 'class-9b-hist',
    name: '9º Ano B - Matutino',
    subject: 'História',
    grade: '9º Ano - Ensino Fundamental',
    shift: 'Matutino',
    students_count: 32,
    aee_notes: '1 estudante com TDAH (beneficia-se de segmentação de tarefas e dinâmicas mão na massa).',
    pedagogical_style: 'Sala de Aula Invertida e debates investigativos com fontes primárias.',
    taught_skills: ['EF09HI01', 'EF09HI02', 'RN-HIST-08'],
    created_at: '2026-02-12'
  },
  {
    id: 'class-7c-cienc',
    name: '7º Ano C - Integral',
    subject: 'Ciências',
    grade: '7º Ano - Ensino Fundamental',
    shift: 'Integral',
    students_count: 25,
    aee_notes: 'Turma heterogênea com alta resposta a experimentos práticos em laboratório e gamificação.',
    pedagogical_style: 'Metodologia Investigativa e Cultura Maker.',
    taught_skills: ['EF07CI07', 'EF07CI08'],
    created_at: '2026-02-15'
  }
];

window.INITIAL_JOURNAL_ENTRIES = [
  {
    id: 'journal-1',
    class_id: 'class-8a-geo',
    class_name: '8º Ano A - Vespertino',
    theme: 'Geografia do RN: Matriz Eólica e Salinas da Costa Branca',
    date: '2026-08-22',
    what_worked: 'O estudo de caso sobre os ventos alísios e a análise das fotos das salinas de Macau geraram enorme engajamento. A divisão em trios cooperativos facilitou a participação dos alunos de AEE.',
    what_to_improve: 'A atividade de cálculo de proporcionalidade de energia eólica levou 15 minutos a mais do que o planejado. Na próxima aula, fornecer a tabela já pré-estruturada.',
    rating: 5,
    bncc_codes: ['EF08GE20', 'RN-GEO-08']
  },
  {
    id: 'journal-2',
    class_id: 'class-9b-hist',
    class_name: '9º Ano B - Matutino',
    theme: 'Proclamação da República e Cidadania',
    date: '2026-08-20',
    what_worked: 'O debate sobre os símbolos republicanos e a charge histórica despertou discussões críticas muito maduras.',
    what_to_improve: 'Reservar mais 10 minutos para a síntese escrita individual no Ticket de Saída.',
    rating: 4,
    bncc_codes: ['EF09HI01']
  }
];

window.INITIAL_RECENT_PLANS = [
  {
    id: 'plan-geo-rn',
    class_id: 'class-8a-geo',
    class_name: '8º Ano A - Vespertino',
    tema: 'Geografia do Rio Grande do Norte: Da Caatinga aos Ventos e Salinas da Costa Branca',
    disciplina: 'Geografia',
    serie: '8º Ano - Ensino Fundamental (Diretrizes do RN)',
    duracao: '2 Aulas (100 minutos)',
    tema_central: 'Dinâmica Socioespacial, Recursos Naturais e Matriz Eólica',
    data: 'Recém-gerado',
    badge_cor: 'border-l-primary',
    visao_geral: 'Esta sequência didática investigativa conduz os estudantes do 8º ano a analisar criticamente a organização do espaço potiguar sob a perspectiva da Aprendizagem Baseada em Problemas (PBL). Os alunos articulam os fatores físico-naturais (relevo da Depressão Sertaneja e Chapada do Apodi, clima semiárido com chuvas irregulares e bioma Caatinga) à rede hidrográfica (bacias do Piranhas-Açu e Apodi-Mossoró). A investigação avança para os vetores econômicos modernos: a produção salineira da Costa Branca (favorecida por alta insolação e ventos constantes) e o protagonismo do RN na matriz eólica nacional, analisando seus benefícios de transição energética e seus impactos socioambientais nas comunidades locais.',
    objetivos: [
      'Compreender a configuração socioespacial e a regionalização do Rio Grande do Norte a partir dos seus polos econômicos e condicionantes geográficos.',
      'Analisar a evolução das atividades econômicas potiguares (salinas de Macau/Areia Branca, fruticultura irrigada no Vale do Açu e complexos eólicos no Mato Grande).',
      'Avaliar os impactos socioambientais e as desigualdades regionais no RN, formulando hipóteses de desenvolvimento territorial sustentável.'
    ],
    habilidades: [
      {
        codigo: 'EF08GE20',
        descricao: 'Analisar características de países e regiões no que se refere aos aspectos populacionais, urbanos, políticos e econômicos, e discutir as desigualdades e as pressões sobre a natureza.',
        componente: 'Geografia',
        ano: '8º Ano'
      },
      {
        codigo: 'RN-GEO08',
        descricao: 'Reconhecer as especificidades físico-naturais, os domínios morfoclimáticos (Caatinga e Litoral), a hidrografia potiguar e o potencial de energias renováveis (eólica e solar) no RN.',
        componente: 'Geografia',
        ano: '8º Ano / Diretrizes do RN'
      },
      {
        codigo: 'EF08GE15',
        descricao: 'Analisar a importância dos recursos hídricos, bacias hidrográficas e os desafios relacionados à gestão da água no semiárido.',
        componente: 'Geografia',
        ano: '8º Ano'
      }
    ],
    materiais_necessarios: [
      'Cartogramas físicos e temáticos do Rio Grande do Norte (hipsometria, isoieta, bacias hidrográficas e parques eólicos).',
      'Dossiês de Estudo de Caso impressos: Caso A (Fruticultura no Vale do Açu) e Caso B (Complexos eólicos no Mato Grande).',
      'Fichas estruturadas de Análise de Problemas (PBL) com matriz de causas, impactos e propostas.',
      'Fichas individuais do Ticket de Saída impressas.'
    ],
    preparacao_necessaria: [
      'Organizar o espaço da sala de aula em 4 a 5 bancadas colaborativas de investigação temática.',
      'Disponibilizar os cartogramas regionais e infográficos comparativos entre a bacia do Piranhas-Açu e a do Apodi-Mossoró.',
      'Estruturar o roteiro do Fórum Potiguar de Sustentabilidade para o fechamento reflexivo da aula.'
    ],
    equivocos_comuns: [
      {
        equivoco: 'Considerar o semiárido potiguar como um ambiente homogêneo e sem vida, ignorando a biodiversidade da Caatinga e as áreas úmidas de exceção.',
        onde_abordar: 'Atividade 1 (Investigação e Mapeamento)',
        estrategias: 'Apresentar dados sobre a flora/fauna endêmica da Caatinga e os aquíferos locais.'
      },
      {
        equivoco: 'Supor que fontes de energia renovável (como parques eólicos) são 100% isentas de impactos socioambientais sobre comunidades rurais.',
        onde_abordar: 'Atividade 3 (Fórum PBL)',
        estrategias: 'Apresentar relatos sobre uso do solo, ruído acústico e arrendamento de terras.'
      }
    ],
    atividades: [
      {
        titulo: 'Atividade 1: Cartografia Problematizadora — Relevo, Bacias e Clima do RN (25 min)',
        visao_geral: 'Os alunos analisarão as conexões espaciais entre relevo, dinâmica atmosférica e disponibilidade hídrica no estado.',
        descricao: '1. O professor apresenta o mapa hipsométrico e hidrográfico do RN com a questão disparadora: Por que o RN concentra 95% do sal marinho do Brasil e ventos tão intensos, mas enfrenta escassez hídrica no sertão? 2. Análise das bacias do Piranhas-Açu e Apodi-Mossoró. 3. Síntese em quadro comparativo.',
        equivoco_comum: 'Achar que a escassez de água no sertão decorre apenas da ausência de chuvas, em vez da sazonalidade e taxa de evapotranspiração.',
        diferenciacao: 'Fornecer cartogramas com legendas simplificadas e apoio visual para AEE.'
      },
      {
        titulo: 'Atividade 2: Investigação Socioeconômica — Ouro Branco (Sal) e Gigantes dos Ventos (45 min)',
        visao_geral: 'Exame dos mecanismos econômicos e vantagens geográficas que tornaram o RN líder em sal marinho e energia eólica.',
        descricao: '1. Distribuição de infográficos sobre as salinas de Macau/Areia Branca e complexos eólicos do Mato Grande. 2. Mapeamento da latitude, constância dos ventos alísios e relevo plano costeiro. 3. Esquematização do fluxo de produção e exportação.',
        equivoco_comum: 'Confundir energia limpa com ausência de planejamento territorial.',
        diferenciacao: 'Organização em duplas cooperativas com papéis complementares (leitor-analista e relator-sintetizador).'
      },
      {
        titulo: 'Atividade 3: Fórum PBL — Convivência com o Semiárido e Sustentabilidade (30 min)',
        visao_geral: 'Aplicação do conhecimento para propor soluções a dilemas reais da realidade potiguar.',
        descricao: '1. Apresentação dos dossiês de estudo de caso com dilemas reais. 2. Cada grupo atua como Conselho Territorial e elabora 2 propostas de mitigação. 3. Mini-debate simulado e síntese coletiva no quadro.',
        equivoco_comum: 'Propor soluções genéricas sem considerar as especificidades regionais do RN.',
        diferenciacao: 'Permitir manifestação em múltiplos formatos: síntese escrita, mapa mental ou pitch oral.'
      }
    ],
    etapas: [
      {
        titulo: 'Momento 1: Sondagem e Cartografia (25 min)',
        descricao: 'Apresentação do mapa hidrográfico do RN, relevo da Depressão Sertaneja e questão disparadora sobre o semiárido e a Costa Branca.'
      },
      {
        titulo: 'Momento 2: Ilhas de Investigação ABP (45 min)',
        descricao: 'Análise dos polos de sal marinho (Macau/Areia Branca), energia eólica (Mato Grande) e fruticultura irrigada (Vale do Açu).'
      },
      {
        titulo: 'Momento 3: Fórum Potiguar e Debate (30 min)',
        descricao: 'Apresentação das propostas de desenvolvimento sustentável e síntese territorial mediada pelo professor.'
      }
    ],
    avaliacao: {
      criterios: [
        'Compreensão dos condicionantes geográficos do RN (ventos alísios, semiárido e litoral).',
        'Capacidade de análise crítica sobre impactos socioambientais da energia eólica e salinas.',
        'Participação colaborativa no estudo de caso e preenchimento do Ticket de Saída.'
      ],
      tarefa: 'Ticket de Saída: Explique como as condições geográficas e naturais do RN impulsionaram sua economia e aponte um desafio socioambiental a ser superado.',
      resposta_exemplar: 'O relevo e o clima semiárido com alta insolação explicam tanto a irregularidade hídrica das bacias do Piranhas-Açu e Apodi quanto a elevada evaporação propícia para o sal marinho na Costa Branca. Os ventos alísios constantes viabilizam a liderança em energia eólica. O desafio é assegurar que esses empreendimentos beneficiem diretamente as populações locais, minimizando impactos na Caatinga e em comunidades rurais.'
    },
    sugestao_ia: 'Utilize o Google Earth para sobrevoar virtualmente as salinas de Macau e os aerogeradores do Mato Grande para enriquecer o letramento cartográfico digital.'
  },
  {
    id: 'plan-1',
    class_id: 'class-7c-cienc',
    class_name: '7º Ano C - Integral',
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
    class_id: 'class-9b-hist',
    class_name: '9º Ano B - Matutino',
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
