// Grafo derivado mínimo (graph engineering, forma mínima aprovada
// por Danilo em 2027-01-02): relações explícitas somente onde a
// fonte afirma, geradas por scripts/gerar-grafo-derivado.mjs do
// catálogo + matriz EDM. Uso piloto único: explicar no card do
// Conector Transversal por que a sugestão conecta com a cesta,
// com caminho verificável e fonte. Sem relação oficial, nenhum
// texto. Ranking intacto: isto só explica, não ordena.
// Carregado sob demanda (modal aberto), fora do carregamento inicial.
(function () {
  'use strict';

  var SRC = './static/grafo-derivado.json?v=1.0';
  var promise = null;

  function loadGrafoDerivado() {
    if (window.__grafoDerivadoDados) {
      return Promise.resolve(window.__grafoDerivadoDados);
    }
    if (promise) return promise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    promise = fetch(SRC)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (dados) {
        if (dados) window.__grafoDerivadoDados = dados;
        return dados;
      })
      .catch(function () { return null; });
    promise.then(function (dados) { if (!dados) promise = null; });
    return promise;
  }

  function entrada(codigo, dados) {
    var fonte = dados || window.__grafoDerivadoDados;
    if (!fonte || !fonte.habilidades || !codigo) return null;
    return fonte.habilidades[String(codigo).trim().toUpperCase()] || null;
  }

  function comum(a, b) {
    var listaB = Array.isArray(b) ? b : [];
    return (Array.isArray(a) ? a : []).filter(function (x) {
      return listaB.indexOf(x) >= 0;
    });
  }

  // Relações oficiais compartilhadas entre a sugestão e UMA
  // habilidade da cesta, da mais específica para a mais geral.
  // Etapa/ano/componente sozinhos não explicam conexão (o Conector
  // já filtra por etapa) e ficam fora de propósito.
  function relacoesCom(sugestao, cesta) {
    var relacoes = [];
    comum(sugestao.objetos_edm, cesta.objetos_edm).forEach(function (objeto) {
      relacoes.push({
        tipo: 'mesmo_objeto_edm',
        texto: 'mesmo objeto de aprendizagem da Matriz EDM: ' + objeto,
        fonte: 'Matriz EDM (MEC/SEB, dez/2026)',
      });
    });
    if (sugestao.eixo && sugestao.eixo === cesta.eixo) {
      relacoes.push({
        tipo: 'mesmo_eixo_conhecimento',
        texto: 'mesmo eixo do conhecimento: ' + sugestao.eixo,
        fonte: 'BNCC Computação (catálogo)',
      });
    }
    comum(sugestao.eixos_cognitivos_edm, cesta.eixos_cognitivos_edm)
      .forEach(function (eixo) {
        relacoes.push({
          tipo: 'mesmo_eixo_cognitivo_edm',
          texto: 'mesmo eixo cognitivo na Matriz EDM: ' + eixo +
            ' (operação predominante, não nível)',
          fonte: 'Matriz EDM (MEC/SEB, dez/2026)',
        });
      });
    if (sugestao.unidade && sugestao.unidade === cesta.unidade &&
        sugestao.unidade !== sugestao.eixo) {
      relacoes.push({
        tipo: 'mesma_unidade_tematica',
        texto: 'mesma unidade temática: ' + sugestao.unidade,
        fonte: 'Catálogo (BNCC/Diretrizes RN)',
      });
    }
    if (sugestao.componente && sugestao.componente === cesta.componente) {
      relacoes.push({
        tipo: 'mesmo_componente',
        texto: 'mesmo componente: ' + sugestao.componente,
        fonte: 'Catálogo (BNCC/Diretrizes RN)',
      });
    }
    return relacoes;
  }

  // Explicação da sugestão contra os códigos da cesta com que ela
  // conecta: no máximo 2 relações, sem repetir texto, cada uma com
  // o código da cesta e a fonte. Sem relação oficial, [] — o card
  // fica como hoje, sem texto inventado.
  function explicacaoConector(codigoSugestao, codigosCesta, dados) {
    var sugestao = entrada(codigoSugestao, dados);
    if (!sugestao || !Array.isArray(codigosCesta)) return [];
    var porTipo = {};
    codigosCesta.forEach(function (codigoCesta) {
      var cesta = entrada(codigoCesta, dados);
      if (!cesta) return;
      relacoesCom(sugestao, cesta).forEach(function (relacao) {
        if (!porTipo[relacao.tipo]) {
          porTipo[relacao.tipo] = {
            tipo: relacao.tipo,
            texto: relacao.texto,
            fonte: relacao.fonte,
            com_codigo: String(codigoCesta).trim().toUpperCase(),
          };
        }
      });
    });
    var ordem = [
      'mesmo_objeto_edm', 'mesmo_eixo_conhecimento',
      'mesmo_eixo_cognitivo_edm', 'mesma_unidade_tematica',
      'mesmo_componente',
    ];
    return ordem.filter(function (tipo) { return porTipo[tipo]; })
      .map(function (tipo) { return porTipo[tipo]; })
      .slice(0, 2);
  }

  window.loadGrafoDerivado = loadGrafoDerivado;
  window.explicacaoConectorGrafo = explicacaoConector;
})();
