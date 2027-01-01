/**
 * Chips de filtro rápido do Explorador (2027-01-01, pedido de Danilo
 * com a skill Impeccable): trilho segmentado de largura total, sem
 * mudar o comportamento dos filtros.
 */
const fs = require('fs');
const path = require('path');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const explorer = ler('app/static/js/views/Explorer.jsx');
const css = ler('app/static/styles.css');

test('os 4 chips vivem no trilho segmentado com aria-pressed', () => {
  expect(explorer).toContain('className="explorer-chips" role="group" aria-label="Filtros rápidos"');
  for (const flag of ['filters.apenas_bncc', 'filters.apenas_computacao', 'filters.apenas_rn_comp', 'matrizAtiva']) {
    expect(explorer).toContain(`aria-pressed={${flag}}`);
    expect(explorer).toContain(`explorer-chip\${${flag} ? ' explorer-chip--ativo' : ''}`);
  }
  expect(explorer).not.toContain('grid grid-cols-2 sm:flex');
});

test('comportamento dos filtros inalterado', () => {
  expect(explorer).toContain('apenas_bncc: !prev.apenas_bncc, apenas_computacao: false, apenas_rn_comp: false');
  expect(explorer).toContain('apenas_computacao: !prev.apenas_computacao, apenas_bncc: false, apenas_rn_comp: false');
  expect(explorer).toContain('apenas_rn_comp: !prev.apenas_rn_comp, apenas_bncc: false, apenas_computacao: false');
  expect(explorer).toContain('aria-expanded={matrizAtiva}');
  expect(explorer).toContain("apenas_matriz: false, matriz_etapa: '', matriz_objeto: '', matriz_eixo_cognitivo: ''");
});

test('CSS: largura total, 4 colunas no desktop, 2 no celular, alvo 44px', () => {
  const bloco = css.slice(css.indexOf('.explorer-chips {'), css.indexOf('/* Fase 3 MEC'));
  expect(bloco).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
  expect(bloco).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
  expect(bloco).toContain('min-height: 44px');
  expect(bloco).toContain('.explorer-chip:focus-visible');
  expect(bloco).toContain('background: var(--primary)');
  expect(bloco).toContain('prefers-reduced-motion');
});
