// Camada de leitura da Matriz de Referência para Avaliação de
// Competências Digitais e Midiáticas (MEC/SEB, dez/2026) — Fase 2 da
// adequação. Recorte avaliativo sobre 109 das 141 habilidades de
// Computação; o catálogo não muda e habilidade fora das 109 não
// ganha selo nem texto. Dado gerado de data/matriz_edm_mec_2026.json
// por scripts/gerar-matriz-edm-frontend.mjs, carregado sob demanda
// (ficha da habilidade e busca), fora do carregamento inicial.
//
// Proibidos do documento: eixo cognitivo não é nível/escada,
// complexidade não é proficiência, célula vazia não é "não se
// ensina", matriz não é currículo.
(function () {
  'use strict';

  var SRC = './static/matriz-edm-mec-2026.json?v=1.0';
  var promise = null;

  function loadMatrizEdm() {
    if (window.__matrizEdmDados) return Promise.resolve(window.__matrizEdmDados);
    if (promise) return promise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    promise = fetch(SRC)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (dados) {
        if (dados) window.__matrizEdmDados = dados;
        return dados;
      })
      .catch(function () { return null; });
    promise.then(function (dados) { if (!dados) promise = null; });
    return promise;
  }

  // Entrada da habilidade na matriz, ou null fora das 109 (EI, faixa,
  // RN e demais componentes não têm lugar nesta matriz).
  function matrizEdmDaHabilidade(codigo, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte || !codigo) return null;
    return fonte.habilidades[codigo] || null;
  }

  function normalizar(texto) {
    if (typeof window.normalizeSemanticText === 'function') {
      return window.normalizeSemanticText(texto || '');
    }
    return String(texto || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Sinônimos oficiais: termo do documento -> objetos de aprendizagem
  // que o materializam. Cidadania digital é dimensão transversal
  // (não um quarto eixo): aponta para os objetos de segurança,
  // direitos, convivência e participação. EDM nomeia a área inteira;
  // na busca aponta para os objetos de Cultura Digital das três
  // etapas, sem despejar as 109 no resultado.
  var TERMOS_OFICIAIS = {
    'cidadania digital': [
      'Segurança, direitos e participação digital',
      'Convivência e segurança em ambientes digitais',
      'Impactos das tecnologias e participação social',
      'Analisar criticamente artefatos (segurança/privacidade)',
      'Agir pessoal e coletivamente',
    ],
    'letramento midiatico': [
      'Pesquisa e avaliação de informações',
      'Usos e impactos das tecnologias e produção de conteúdos',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Expressar e partilhar informações/soluções',
    ],
    'letramento informacional': [
      'Pesquisa e avaliação de informações',
      'Avaliação, produção e compartilhamento de conteúdos',
    ],
    'educacao midiatica': [
      'Pesquisa e avaliação de informações',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Expressar e partilhar informações/soluções',
    ],
    'letramento digital': [
      'Componentes e funcionamento dos sistemas digitais',
      'Redes, protocolos e sistemas digitais',
      'Segurança cibernética e proteção de dados',
      'Compreender possibilidades e limites da Computação',
    ],
    'letramento computacional': [
      'Operações lógicas',
      'Organização e representação de informações',
      'Construção e análise de algoritmos',
      'Organização e representação de dados',
      'Elaboração e implementação de algoritmos',
      'Construção, teste e aperfeiçoamento de soluções',
    ],
    'educacao digital e midiatica': [
      'Pesquisa e avaliação de informações',
      'Usos e impactos das tecnologias e produção de conteúdos',
      'Segurança, direitos e participação digital',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Convivência e segurança em ambientes digitais',
      'Impactos das tecnologias e participação social',
      'Expressar e partilhar informações/soluções',
      'Agir pessoal e coletivamente',
    ],
    'competencias digitais e midiaticas': [
      'Pesquisa e avaliação de informações',
      'Segurança, direitos e participação digital',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Convivência e segurança em ambientes digitais',
    ],
  };
  TERMOS_OFICIAIS.edm = TERMOS_OFICIAIS['educacao digital e midiatica'];

  // Consulta que é exatamente um termo oficial ou o nome de um dos
  // 24 objetos de aprendizagem devolve os códigos das habilidades
  // daquele recorte; qualquer outra consulta devolve null e a busca
  // segue o caminho normal.
  function codigosPorTermoOficial(query, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte || !query) return null;
    var termo = normalizar(query);
    var nomes = TERMOS_OFICIAIS[termo];
    if (!nomes) {
      var objeto = fonte.objetos.filter(function (o) {
        return normalizar(o.nome) === termo;
      });
      if (!objeto.length) return null;
      nomes = objeto.map(function (o) { return o.nome; });
    }
    var codigos = new Set();
    fonte.objetos.forEach(function (o) {
      if (nomes.indexOf(o.nome) >= 0) {
        o.codigos.forEach(function (c) { codigos.add(c); });
      }
    });
    return [...codigos].sort();
  }

  window.loadMatrizEdm = loadMatrizEdm;
  window.matrizEdmDaHabilidade = matrizEdmDaHabilidade;
  window.codigosMatrizEdmPorTermo = codigosPorTermoOficial;
  window.MATRIZ_EDM_TERMOS_OFICIAIS = TERMOS_OFICIAIS;
})();
