/**
 * Origem da habilidade — classificação só pelo campo explícito `tag`.
 *
 * Semântica do catálogo (2.330, após a limpeza de 2026-12-23 que
 * excluiu 1.302 sintéticos etiquetados como BNCC): tag "BNCC" 1.580
 * (oficiais BNCC 2018), "BNCC Computação" 141,
 * "RN Ensino Médio/Fundamental" 609 (habilidades próprias das
 * Diretrizes do RN). O campo `diretriz_rn` NÃO é origem: marca a
 * camada RN sobreposta (640 = 609 RN próprias + 31 de Computação
 * nacional adotadas pela rede estadual) e não deve alimentar o
 * filtro "Diretrizes RN" nem o selo do card — regressão reportada
 * em 2026-12-22, quando o filtro listava a camada inteira com
 * pílula "BNCC".
 */
(function () {
  'use strict';

  function tagOf(skill) {
    return String((skill && skill.tag) || '');
  }

  function isRn(skill) {
    var tag = tagOf(skill);
    return tag.indexOf('RN') === 0 || tag === 'Diretrizes do RN';
  }

  function isBncc(skill) {
    return tagOf(skill) === 'BNCC';
  }

  function isBnccComputacao(skill) {
    return tagOf(skill) === 'BNCC Computação';
  }

  var api = { isRn: isRn, isBncc: isBncc, isBnccComputacao: isBnccComputacao };
  if (typeof window !== 'undefined') window.SkillOrigin = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
