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

  // ---- Fase 3: filtro da matriz no Explorador ----
  // Eixos cognitivos por etapa, na ordem do documento. A ordem é a
  // da matriz, não escada: eixo é operação predominante, não nível.
  var EIXOS_COGNITIVOS = {
    'Anos Iniciais do Ensino Fundamental':
      ['Reconhecer', 'Compreender', 'Aplicar', 'Analisar', 'Avaliar'],
    'Anos Finais do Ensino Fundamental':
      ['Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'],
    'Ensino Médio':
      ['Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'],
  };
  var ETAPAS_MATRIZ = Object.keys(EIXOS_COGNITIVOS);
  var ROTULOS_ETAPA = {
    'Anos Iniciais do Ensino Fundamental': 'Anos Iniciais (1º–5º ano)',
    'Anos Finais do Ensino Fundamental': 'Anos Finais (6º–9º ano)',
    'Ensino Médio': 'Ensino Médio',
  };

  // Códigos das células que casam etapa/objeto/eixo cognitivo (e,
  // opcionalmente, eixo do conhecimento). Sem nenhum critério,
  // devolve as 109. Combinação sem enunciado devolve [] — célula
  // vazia é recorte da matriz, não proibição de ensinar.
  function codigosFiltroMatriz(criterios, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte) return null;
    var c = criterios || {};
    var codigos = [];
    Object.keys(fonte.habilidades).forEach(function (codigo) {
      var h = fonte.habilidades[codigo];
      if (c.etapa && h.etapa !== c.etapa) return;
      var casa = h.celulas.some(function (cel) {
        if (c.objeto && cel.objeto !== c.objeto) return false;
        if (c.eixo_cognitivo && cel.eixo_cognitivo !== c.eixo_cognitivo) return false;
        if (c.eixo_conhecimento && cel.eixo_conhecimento !== c.eixo_conhecimento) return false;
        return true;
      });
      // Habilidade sem célula com código (não ocorre nas 109) só
      // entra no recorte sem critério de célula.
      if (casa || (!c.objeto && !c.eixo_cognitivo && !c.eixo_conhecimento)) {
        codigos.push(codigo);
      }
    });
    return codigos.sort();
  }

  // Opções do filtro com contagens derivadas da camada (nunca
  // digitadas): etapas com total da etapa; objetos da etapa (ou de
  // todas, agrupados por quem chama) com o total do objeto — zero
  // incluído, para o objeto só de complementos não sumir; eixos
  // cognitivos da etapa com o total dentro de etapa+objeto.
  function opcoesFiltroMatriz(criterios, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte) return null;
    var c = criterios || {};
    var etapas = ETAPAS_MATRIZ.map(function (etapa) {
      return {
        valor: etapa,
        rotulo: ROTULOS_ETAPA[etapa],
        total: codigosFiltroMatriz({ etapa: etapa }, fonte).length,
      };
    });
    var objetos = fonte.objetos
      .filter(function (o) { return !c.etapa || o.etapa === c.etapa; })
      .map(function (o) {
        return {
          valor: o.nome,
          etapa: o.etapa,
          eixo_conhecimento: o.eixo_conhecimento,
          total: codigosFiltroMatriz(
            { etapa: o.etapa, objeto: o.nome, eixo_cognitivo: c.eixo_cognitivo },
            fonte).length,
        };
      });
    var nomesEixos = c.etapa
      ? EIXOS_COGNITIVOS[c.etapa]
      : ['Reconhecer', 'Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'];
    var eixos = nomesEixos.map(function (eixo) {
      return {
        valor: eixo,
        total: codigosFiltroMatriz(
          { etapa: c.etapa, objeto: c.objeto, eixo_cognitivo: eixo },
          fonte).length,
      };
    });
    return { etapas: etapas, objetos: objetos, eixos_cognitivos: eixos };
  }

  window.loadMatrizEdm = loadMatrizEdm;
  window.codigosFiltroMatrizEdm = codigosFiltroMatriz;
  window.opcoesFiltroMatrizEdm = opcoesFiltroMatriz;
  window.MATRIZ_EDM_EIXOS_COGNITIVOS = EIXOS_COGNITIVOS;
  window.matrizEdmDaHabilidade = matrizEdmDaHabilidade;
  window.codigosMatrizEdmPorTermo = codigosPorTermoOficial;
  window.MATRIZ_EDM_TERMOS_OFICIAIS = TERMOS_OFICIAIS;
})();
