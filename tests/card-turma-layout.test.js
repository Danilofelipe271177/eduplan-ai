/**
 * Card da turma no Caderno (2027-01-01, pedido de Danilo com a
 * skill Impeccable): hierarquia moderna sem mudar dados,
 * denominadores nem textos honestos da Matriz EDM.
 */
const fs = require('fs');
const path = require('path');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const secondBrain = ler('app/static/js/views/SecondBrain.jsx');
const css = ler('app/static/styles.css');

test('medidores sem numeração, textos honestos da matriz intactos', () => {
  expect(secondBrain).toContain('className="nb-meters"');
  for (const label of ['BNCC Geral', 'BNCC Computação', 'Diretrizes do RN']) {
    expect(secondBrain).toContain(`<span>${label}</span>`);
  }
  expect(secondBrain).not.toContain('1. BNCC Geral');
  expect(secondBrain).toContain('das 141 habilidades de');
  expect(secondBrain).toContain('Eixo cognitivo é operação predominante, não nível.');
  expect(secondBrain).toContain('nb-edm__na');
  expect(secondBrain).toContain('Não se aplica');
  expect(secondBrain).toContain('className="nb-edm__eixo"');
  expect(secondBrain).toContain('className="nb-connected"');
});

test('CSS: sem régua/faixa lateral, barras limpas, eixos em pílulas', () => {
  expect(css).toContain('.nb-panel--cobertura .nb-page__ruler { display: none; }');
  expect(css).not.toContain('border-left: 4px solid var(--cover');
  expect(css).toContain('@media (min-width: 1024px) { .nb-meters { grid-template-columns: repeat(3, 1fr);');
  expect(css).not.toContain('repeating-linear-gradient(to right, rgba(255, 255, 255, .45)');
  expect(css).toContain('.nb-edm__eixo {');
  expect(css).toContain('.nb-connected {');
  expect(css).toContain('.nb-chip-code {');
});
