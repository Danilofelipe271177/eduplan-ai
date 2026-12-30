// Linha divisória única no cabeçalho (pedido de Danilo, 2026-12-30):
// o wrapper do PageHero repetia a borda que o PlanPageHeader interno
// já desenha (.plan-header border-bottom), e as telas com PageHero
// (Explorador, Meus Planos, Caderno) mostravam duas linhas.
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

test('PageHero não repete a borda do PlanPageHeader interno', () => {
  const hero = read('app/static/js/components/PageHero.jsx');
  expect(hero).not.toMatch(/className="[^"]*\bborder-b\b/);
  expect(hero).toContain('className="w-full min-w-0 pb-4 mb-5"');
  // A linha única continua sendo a do cabeçalho interno (sticky).
  const css = read('app/static/styles.css');
  expect(css).toMatch(/\.plan-header \{[^}]*border-bottom: 1px solid var\(--border\)/);
});
