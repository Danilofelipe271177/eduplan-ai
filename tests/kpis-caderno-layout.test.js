/**
 * KPIs do Caderno (2027-01-01, pedido de Danilo com a skill
 * Impeccable): 4 cards em largura total, sem a célula vazia da
 * grade antiga de 5 colunas e sem legenda duplicada.
 */
const fs = require('fs');
const path = require('path');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const secondBrain = ler('app/static/js/views/SecondBrain.jsx');
const css = ler('app/static/styles.css');

test('só os 4 KPIs derivados, sem Mapa de Foco e sem legenda duplicada', () => {
  for (const label of ['Acervo total', 'BNCC Geral', 'BNCC Computação', 'Diretrizes do RN']) {
    expect(secondBrain).toContain(`label: '${label}'`);
  }
  expect(secondBrain).not.toContain('nb-tape-legend');
  expect(secondBrain).not.toContain('Mapa de Foco');
  expect(secondBrain).toContain('className="nb-tape nb-stagger" role="list" aria-label="Indicadores do acervo"');
  // números derivados, nunca digitados
  expect(secondBrain).toContain('_fmtKpi(statsData && statsData.total_habilidades)');
  expect(secondBrain).toContain('_fmtKpi(_fontesKpi.bncc)');
  expect(secondBrain).toContain('_fmtKpi(_fontesKpi.bncc_computacao)');
  expect(secondBrain).toContain('_fmtKpi(_fontesKpi.rn)');
});

test('CSS: largura total, 4 colunas no desktop, 2 no celular, sem 5ª coluna', () => {
  const bloco = css.slice(css.indexOf('.nb-tape {'), css.indexOf('.nb-page {'));
  expect(bloco).toContain('width: 100%');
  expect(bloco).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
  expect(bloco).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
  expect(bloco).not.toContain('repeat(5');
  expect(bloco).toContain('prefers-reduced-motion');
  expect(bloco).toContain('margin-top: auto');
});
