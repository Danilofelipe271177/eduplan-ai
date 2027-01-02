/**
 * Grafo derivado mínimo no Conector (aprovado por Danilo em
 * 2027-01-02): explicação "conecta porque:" só com relação oficial
 * e fonte; sem relação, nenhum texto; ranking intacto.
 */
const fs = require('fs');
const path = require('path');

require('../app/static/js/utils/grafo-derivado.js');
const dados = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', 'app/static/grafo-derivado.json'), 'utf8'));
const explicacao = (sugestao, cesta) =>
  window.explicacaoConectorGrafo(sugestao, cesta, dados);

test('mesmo objeto EDM explica com caminho e fonte MEC', () => {
  // EF05CO08 e outra habilidade do mesmo objeto, se existir na
  // cesta; senão eixo do conhecimento compartilhado.
  const objeto = dados.habilidades.EF05CO08.objetos_edm[0];
  const par = Object.keys(dados.habilidades).find((c) =>
    c !== 'EF05CO08' &&
    dados.habilidades[c].objetos_edm.includes(objeto));
  const resultado = explicacao('EF05CO08', [par]);
  expect(resultado[0].tipo).toBe('mesmo_objeto_edm');
  expect(resultado[0].texto).toContain(objeto);
  expect(resultado[0].fonte).toContain('MEC/SEB');
  expect(resultado[0].com_codigo).toBe(par);
});

test('mesmo eixo do conhecimento explica com fonte do catálogo', () => {
  const resultado = explicacao('EF09CO07', ['EF05CO08']);
  expect(resultado.map((r) => r.tipo)).toContain('mesmo_eixo_conhecimento');
  resultado.forEach((r) => expect(r.fonte).toBeTruthy());
});

test('sem relação oficial, nenhum texto inventado', () => {
  // Língua Portuguesa × Computação: etapa/ano iguais não explicam.
  expect(explicacao('EF05CO08', ['EF05LP01'])).toEqual([]);
  expect(explicacao('EF05CO08', [])).toEqual([]);
  expect(explicacao('XX00XX00', ['EF05LP01'])).toEqual([]);
});

test('no máximo 2 relações, sem repetir tipo', () => {
  const resultado = explicacao('EF05CO08', ['EF05CO08', 'EF09CO07']);
  expect(resultado.length).toBeLessThanOrEqual(2);
  expect(new Set(resultado.map((r) => r.tipo)).size)
    .toBe(resultado.length);
});
