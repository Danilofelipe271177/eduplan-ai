window.PEDAGOGICAL_CONCEPT_GRAPH = {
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

// Banco curado de sugestões rápidas dinâmicas (24 temas). Cada tema declara
// componente(s), etapa(s) (AI=Anos Iniciais, AF=Anos Finais, EM=Ensino Médio)
// e termo de busca validado contra o catálogo real em
// tests/sugestoes-dinamicas.test.js — tema sem habilidade real no recorte
// declarado faz o teste falhar e sai do banco.
window.QUICK_PEDAGOGICAL_SUGGESTIONS = [
  { id: 'sustentabilidade', label: 'Sustentabilidade', query: 'Sustentabilidade', icon: 'forest', tone: 0, transversal: true, componentes: ['Ciências', 'Geografia'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'fake_news', label: 'Fake News & Mídia', query: 'Fake News', icon: 'verified_user', tone: 1, componentes: ['Língua Portuguesa', 'História'], etapas: ['AF', 'EM'] },
  { id: 'pensamento_computacional', label: 'Pensamento Computacional', query: 'Pensamento Computacional', icon: 'code_blocks', tone: 2, componentes: ['Matemática', 'Computação'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'educacao_financeira', label: 'Educação Financeira', query: 'Educação Financeira', icon: 'savings', tone: 3, componentes: ['Matemática'], etapas: ['AF', 'EM'] },
  { id: 'fracoes', label: 'Frações & Proporções', query: 'Frações', icon: 'donut_large', tone: 4, componentes: ['Matemática'], etapas: ['AI', 'AF'] },
  { id: 'ia', label: 'Inteligência Artificial', query: 'Inteligência Artificial', icon: 'psychology', tone: 5, transversal: true, componentes: ['Computação'], etapas: ['AF', 'EM'] },
  { id: 'mudancas_climaticas', label: 'Mudanças Climáticas', query: 'Mudanças Climáticas', icon: 'device_thermostat', tone: 6, componentes: ['Ciências', 'Geografia'], etapas: ['AI', 'AF'] },
  { id: 'argumentacao', label: 'Argumentação & Debate', query: 'Argumentação', icon: 'record_voice_over', tone: 7, componentes: ['Língua Portuguesa'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'geometria', label: 'Geometria Espacial', query: 'Geometria', icon: 'view_in_ar', tone: 8, componentes: ['Matemática'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'genetica', label: 'Genética & Evolução', query: 'Genética', icon: 'biotech', tone: 9, componentes: ['Ciências', 'Biologia'], etapas: ['AF', 'EM'] },
  { id: 'democracia', label: 'Democracia & Cidadania', query: 'Democracia', icon: 'scales', tone: 7, componentes: ['História', 'Geografia'], etapas: ['AF'] },
  { id: 'inclusao', label: 'Inclusão & Diversidade', query: 'Inclusão', icon: 'users-three', tone: 4, transversal: true, componentes: [], etapas: ['AI', 'AF', 'EM'] },
  { id: 'probabilidade', label: 'Probabilidade & Chance', query: 'Probabilidade', icon: 'dice-five', tone: 3, componentes: ['Matemática'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'poesia', label: 'Poesia & Rima', query: 'Poesia', icon: 'feather', tone: 5, componentes: ['Língua Portuguesa', 'Arte'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'producao_texto', label: 'Produção de Texto', query: 'Produção de Texto', icon: 'note-pencil', tone: 7, componentes: ['Língua Portuguesa'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'leitura', label: 'Leitura & Interpretação', query: 'Leitura', icon: 'book-open', tone: 0, componentes: ['Língua Portuguesa'], etapas: ['AI', 'AF'] },
  { id: 'cultura', label: 'Cultura Afro-Brasileira e Indígena', query: 'Cultura Afro-Brasileira', icon: 'globe', tone: 6, componentes: ['História', 'Geografia', 'Arte', 'Língua Portuguesa'], etapas: ['AI', 'AF'] },
  { id: 'direitos_humanos', label: 'Direitos Humanos', query: 'Direitos Humanos', icon: 'heart', tone: 9, componentes: ['História', 'Geografia'], etapas: ['AF'] },
  { id: 'saude', label: 'Saúde & Bem-Estar', query: 'Saúde', icon: 'pulse', tone: 1, transversal: true, componentes: ['Ciências', 'Educação Física'], etapas: ['AI', 'AF'] },
  { id: 'alimentacao', label: 'Alimentação Saudável', query: 'Nutrição', icon: 'carrot', tone: 0, transversal: true, componentes: ['Ciências'], etapas: ['AI'] },
  { id: 'energia', label: 'Energia & Eletricidade', query: 'Energia', icon: 'lightning', tone: 3, componentes: ['Ciências', 'Física'], etapas: ['AF', 'EM'] },
  { id: 'agua', label: 'Água & Saneamento', query: 'Água', icon: 'drop', tone: 8, transversal: true, componentes: ['Ciências', 'Geografia'], etapas: ['AI', 'AF', 'EM'] },
  { id: 'mapas', label: 'Mapas & Território', query: 'Mapas', icon: 'map-trifold', tone: 0, componentes: ['Geografia'], etapas: ['AI', 'AF'] },
  { id: 'dados_graficos', label: 'Dados & Gráficos', query: 'Gráficos', icon: 'chart-bar', tone: 2, componentes: ['Matemática'], etapas: ['AI', 'AF', 'EM'] }
];

// Banco de sugestões rápidas da Educação Infantil (15 temas). Componente é
// vazio na etapa: cada tema declara as faixas etárias em que a busca retorna
// habilidade real de EI no catálogo, validado em
// tests/sugestoes-dinamicas.test.js. Temas de EI não entram no rodízio geral.
window.QUICK_SUGGESTIONS_EI = [
  { id: 'ei_brincar', label: 'Brincar & Interagir', query: 'brincadeiras', icon: 'puzzle-piece', tone: 0, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_corpo', label: 'Corpo & Movimento', query: 'corpo', icon: 'person-simple-run', tone: 1, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_historias', label: 'Histórias & Imaginação', query: 'histórias', icon: 'book-open-text', tone: 2, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_musica', label: 'Música & Ritmo', query: 'música', icon: 'music-notes', tone: 3, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_sons', label: 'Sons & Formas', query: 'sons', icon: 'speaker-high', tone: 4, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_cuidado', label: 'Cuidado & Bem-Estar', query: 'cuidado', icon: 'heart', tone: 5, faixas: ['bebes', 'bem_pequenas'] },
  { id: 'ei_objetos', label: 'Objetos & Materiais', query: 'objetos', icon: 'cube', tone: 6, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_escrita', label: 'Leitura, Escrita & Textos', query: 'escrita', icon: 'pencil-line', tone: 7, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_danca', label: 'Dança & Gestos', query: 'dança', icon: 'person-arms-spread', tone: 8, faixas: ['bebes', 'pequenas'] },
  { id: 'ei_interacoes', label: 'Interações & Relações', query: 'interações', icon: 'users-three', tone: 9, faixas: ['bebes', 'bem_pequenas', 'pequenas'] },
  { id: 'ei_emocoes', label: 'Emoções & Expressão', query: 'emoções', icon: 'smiley', tone: 4, faixas: ['bebes', 'pequenas'] },
  { id: 'ei_explorar', label: 'Explorar Ambientes', query: 'explorar', icon: 'compass', tone: 0, faixas: ['bebes', 'bem_pequenas'] },
  { id: 'ei_numeros', label: 'Números & Contagem', query: 'números', icon: 'hash', tone: 2, faixas: ['bem_pequenas', 'pequenas'] },
  { id: 'ei_natureza', label: 'Natureza & Fenômenos', query: 'natureza', icon: 'leaf', tone: 1, faixas: ['bem_pequenas', 'pequenas'] },
  { id: 'ei_desenho', label: 'Desenho & Faz de Conta', query: 'desenho', icon: 'palette', tone: 5, faixas: ['pequenas'] }
];

// Seleção dinâmica dos 10 chips:
// - sem filtro: rodízio semanal determinístico (igual para todos, sem
//   repetir nenhum tema da semana anterior: janela de 10, passo de 10);
// - com componente/etapa/ano: temas coerentes primeiro, transversais da
//   etapa completando; recorte sem tema coerente mostra só transversais e,
//   se nem isso houver, retorna [] e a seção some da tela.
window.selectQuickSuggestions = function (filters, date) {
  const bank = window.QUICK_PEDAGOGICAL_SUGGESTIONS || [];
  const f = filters || {};
  const norm = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const componente = norm(f.componente);
  let band = '';
  const ano = norm(f.ano);
  const etapa = norm(f.etapa);
  const anoNum = ano.match(/(\d)/);
  if (ano.indexOf('serie') !== -1 || etapa === 'ensino medio') band = 'EM';
  else if (ano.indexOf('bebes') !== -1 || ano.indexOf('criancas') !== -1 || etapa === 'educacao infantil') band = 'EI';
  else if (anoNum) band = Number(anoNum[1]) <= 5 ? 'AI' : 'AF';
  const naEtapa = (t) => !band || t.etapas.indexOf(band) !== -1;
  if (band === 'EI') {
    // Educação Infantil: só temas de EI; faixa escolhida filtra pelos temas
    // com retorno real nela; componente não filtra a etapa. Rodízio semanal
    // determinístico entre os elegíveis, igual para todos.
    let faixa = '';
    if (ano.indexOf('bem pequenas') !== -1) faixa = 'bem_pequenas';
    else if (ano.indexOf('bebes') !== -1) faixa = 'bebes';
    else if (ano.indexOf('criancas pequenas') !== -1) faixa = 'pequenas';
    const elegiveis = (window.QUICK_SUGGESTIONS_EI || [])
      .filter((t) => !faixa || t.faixas.indexOf(faixa) !== -1);
    if (!elegiveis.length) return [];
    const agoraEI = date instanceof Date ? date : new Date();
    const semanaEI = Math.floor(agoraEI.getTime() / (7 * 24 * 60 * 60 * 1000));
    const inicioEI = ((semanaEI * 5) % elegiveis.length + elegiveis.length) % elegiveis.length;
    const outEI = [];
    for (let i = 0; i < Math.min(10, elegiveis.length); i++) outEI.push(elegiveis[(inicioEI + i) % elegiveis.length]);
    return outEI;
  }
  if (!componente && !band) {
    const agora = date instanceof Date ? date : new Date();
    const semana = Math.floor(agora.getTime() / (7 * 24 * 60 * 60 * 1000));
    const inicio = ((semana * 10) % bank.length + bank.length) % bank.length;
    const out = [];
    for (let i = 0; i < Math.min(10, bank.length); i++) out.push(bank[(inicio + i) % bank.length]);
    return out;
  }
  const doComponente = (t) => componente && t.componentes.some((c) => norm(c) === componente);
  const primarios = bank.filter((t) => naEtapa(t) && (componente ? doComponente(t) : true));
  const transversais = bank.filter((t) => t.transversal && naEtapa(t) && primarios.indexOf(t) === -1);
  return primarios.concat(transversais).slice(0, 10);
};

window.STOPWORDS_PT_SET = new Set([
  'de', 'a', 'o', 'que', 'e', 'do', 'da', 'em', 'um', 'para', 'com', 'nao', 'uma', 'os', 'no',
  'se', 'na', 'por', 'mais', 'as', 'dos', 'como', 'mas', 'ao', 'ele', 'das', 'seu', 'sua', 'ou',
  'quando', 'muito', 'nos', 'ja', 'eu', 'tambem', 'so', 'pelo', 'pela', 'ate', 'isso', 'ela',
  'entre', 'depois', 'sem', 'mesmo', 'aos', 'seus', 'quem', 'nas', 'me', 'esse', 'eles', 'voce',
  'essa', 'num', 'nem', 'suas', 'meu', 'minha', 'tem', 'numa', 'pelos', 'elas', 'qual',
  'lhe', 'deles', 'essas', 'esses', 'pelas', 'este', 'dele', 'tu', 'te', 'voces', 'vos', 'lhes',
  'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas', 'nosso', 'nossa', 'nossos', 'nossas', 'dela',
  'delas', 'esta', 'estes', 'estas', 'aquele', 'aquela', 'aqueles', 'aquelas', 'isto', 'aquilo'
]);
