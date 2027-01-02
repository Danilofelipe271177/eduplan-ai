/**
 * Gráfico da Matriz EDM — opção A (2027-01-01, escolha de Danilo):
 * células por habilidade no lugar das barras, eixos como pontinhos.
 * Dados, denominadores e textos honestos inalterados.
 */
const fs = require('fs');
const path = require('path');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const secondBrain = ler('app/static/js/views/SecondBrain.jsx');
const css = ler('app/static/styles.css');

test('objetos viram células contáveis, sem barra', () => {
  expect(secondBrain).toContain('nb-edm__celulas');
  expect(secondBrain).toContain('nb-edm__celula');
  expect(secondBrain).toContain('Array.from({ length: obj.total }');
  expect(secondBrain).toContain('i < obj.trabalhadas');
  expect(secondBrain).not.toContain('nb-edm__track');
  expect(css).not.toContain('.nb-edm__track');
  expect(css).toContain('.nb-edm__celula.is-on');
});

test('não se aplica vira pílula tracejada, fração e aria preservados', () => {
  expect(secondBrain).toContain('className="nb-edm__na"');
  expect(css).toContain('border: 1px dashed');
  expect(secondBrain).toContain('${obj.trabalhadas} de ${obj.total} registradas');
  expect(secondBrain).toContain('das 141 habilidades de');
  expect(secondBrain).toContain('Eixo cognitivo é operação predominante, não nível.');
});

test('eixos cognitivos como pontinhos contáveis', () => {
  expect(secondBrain).toContain('nb-edm__pontos');
  expect(secondBrain).toContain('Array.from({ length: eixo.total }');
  expect(secondBrain).toContain('${eixo.trabalhadas} de ${eixo.total} registradas');
  expect(css).toContain('.nb-edm__ponto.is-on');
  expect(css).toContain('.dark .nb-edm__celula.is-on');
});
