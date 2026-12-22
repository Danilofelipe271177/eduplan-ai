// ═══════════════════════════════════════════════════════════════════
// CATEGORIAS DOS MATERIAIS DE APOIO AO PROFESSOR — fonte única de verdade.
//
// Script CLÁSSICO (sem import/export): carregado via <script> antes dos
// componentes/views; expõe window.SUPPORT_CATEGORIAS etc. para uso em
// scripts text/babel (LessonPlan.jsx e SupportMaterialModal.jsx).
//
// Os ids NÃO mudam: são os mesmos de SUPPORT_PRESETS (app.jsx) — o material
// gerado é salvo no plano por `tipo`, então o badge da biblioteca, o botão
// "Gerar com IA" e o modal precisam falar a mesma língua do preset.
//
// A paleta (accent/soft/line) de cada categoria é injetada como custom
// property no card da biblioteca e no painel do modal — assim o material
// carrega a sua cor em qualquer lugar.
// ═══════════════════════════════════════════════════════════════════
(function () {
  var CATEGORIAS = [
    {
      id: 'dever_casa',
      rotulo: 'Dever de Casa',
      icone: 'home_work',
      accent: '#0866ff', soft: '#e7f0ff', line: '#bcd6ff',
      descricao: 'Exercícios práticos com gabarito',
      rodape: 'Para casa',
      prompt: 'Crie uma atividade de dever de casa que ajude a absorver o conteúdo desta aula',
      filtros: ['impressao'],
    },
    {
      id: 'mais_opcoes',
      rotulo: 'Opções Didáticas',
      icone: 'diversity_3',
      accent: '#1877f2', soft: '#eaf3ff', line: '#c6d6ec',
      descricao: 'Metodologias ativas & DUA',
      rodape: 'Roteiros',
      prompt: 'Inclua mais opções para os estudantes.',
      filtros: [],
    },
    {
      id: 'avaliacoes_formativas',
      rotulo: 'Avaliações Formativas',
      icone: 'quiz',
      accent: '#004faf', soft: '#e3edfb', line: '#a9c9fa',
      descricao: 'Rubricas & ticket de saída',
      rodape: 'Checagem',
      prompt: 'Desenvolva avaliações formativas (por exemplo, atividades de conclusão, enquetes rápidas) para cada atividade.',
      filtros: ['avaliacoes'],
    },
    {
      id: 'ganchos',
      rotulo: 'Ganchos de Engajamento',
      icone: 'bolt',
      accent: '#b45309', soft: '#fffbeb', line: '#fcd34d',
      descricao: 'Histórias & provocações reais',
      rodape: 'Abertura',
      prompt: 'Criar mais ganchos',
      filtros: [],
    },
    {
      id: 'teste_10x5',
      rotulo: 'Simulado 10x5',
      icone: 'assignment',
      accent: '#7e22ce', soft: '#faf5ff', line: '#e9d5ff',
      descricao: '10 itens com distratores',
      rodape: 'Diagnóstico',
      prompt: 'Crie um teste com 10 perguntas, cada pergunta com 5 alternativas',
      filtros: ['impressao', 'avaliacoes'],
    },
  ];

  var PADRAO = {
    id: '', rotulo: 'Material de apoio', icone: 'auto_awesome',
    accent: '#1877f2', soft: '#eaf3ff', line: '#c6d6ec',
    descricao: '', rodape: '', prompt: '', filtros: [],
  };

  // Categoria de um material salvo (pelo `tipo`).
  function suporteCategoriaDe(tipo) {
    for (var i = 0; i < CATEGORIAS.length; i++) {
      if (CATEGORIAS[i].id === tipo) return CATEGORIAS[i];
    }
    return PADRAO;
  }

  // O payload do material: no card da biblioteca chega embrulhado
  // ({tipo, titulo, dados}); no modal chega solto (o próprio `dados`).
  function suporteDados(material) {
    if (!material) return {};
    if (material.dados && typeof material.dados === 'object') return material.dados;
    return material;
  }

  // Resumo curto do material salvo — usado no card da biblioteca e no rail
  // do modal.
  function suporteResumoMaterial(material) {
    var d = suporteDados(material);
    var questoes = Array.isArray(d.questions) ? d.questions.length : 0;
    if (questoes > 0) return questoes + ' ' + (questoes === 1 ? 'questão' : 'questões') + ' + gabarito comentado';
    if (Array.isArray(d.timeline) && d.timeline.length > 0) return d.timeline.length + ' momentos de roteiro';
    if (d.formative_eval) return 'Rubrica + ticket de saída';
    if (Array.isArray(d.answer_key) && d.answer_key.length > 0) return 'Gabarito comentado';
    return 'Complemento pronto para uso';
  }

  // Descrição curta do material salvo (visão geral/objetivo/instruções).
  function suporteDescricaoMaterial(material) {
    var d = suporteDados(material);
    var texto = d.overview || d.objective || d.instructions || '';
    return String(texto).replace(/\s+/g, ' ').trim();
  }

  window.SUPPORT_CATEGORIAS = CATEGORIAS;
  window.SUPPORT_CATEGORIA_PADRAO = PADRAO;
  window.suporteCategoriaDe = suporteCategoriaDe;
  window.suporteResumoMaterial = suporteResumoMaterial;
  window.suporteDescricaoMaterial = suporteDescricaoMaterial;
})();
