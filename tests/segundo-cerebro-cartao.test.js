// Cartão azul "Segundo Cérebro" (proposta B aprovada): substitui o badge
// em pílula do cabeçalho do Caderno, sem função nova — "Abrir grafo" leva
// à aba Turmas, onde cada cartão de turma já abre o grafo.
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

test('cabeçalho do Caderno usa o cartão, não mais o badge em pílula', () => {
  const sb = read('app/static/js/views/SecondBrain.jsx');
  expect(sb).not.toContain('badge="Segundo Cérebro & Memória Cognitiva Docente"');
  expect(sb).toContain('sb-brain-card');
  expect(sb).toContain('Segundo Cérebro');
  expect(sb).toContain('Memória cognitiva docente');
  expect(sb).toContain('Abrir grafo');
  // Mesma navegação existente: aba Turmas (cartões abrem o grafo).
  expect(sb).toContain("setSecondBrainTab('turmas')");
});

test('badgeNode atravessa PageHero até o PlanPageHeader', () => {
  expect(read('app/static/js/components/PageHero.jsx')).toContain('badgeNode={badgeNode}');
  expect(read('app/static/js/components/plan/PlanPageHeader.jsx'))
    .toContain('badgeNode ? badgeNode : badge');
});

test('CSS do cartão existe nos dois espelhos, com foco e mobile', () => {
  ['app/static/styles.css', 'public/static/styles.css'].forEach((rel) => {
    const css = read(rel);
    expect(css).toContain('.sb-brain-card {');
    expect(css).toContain('.sb-brain-card:focus-visible');
    expect(css).toContain('.sb-brain-card--ativo');
    expect(css).toContain('linear-gradient(120deg, #0a5cff, #0aa2ff)');
  });
});

test('cartão compacto de 76px em faixa horizontal (aprovado)', () => {
  const sb = read('app/static/js/views/SecondBrain.jsx');
  expect(sb).toContain('sb-brain-card__textos');
  expect(sb).toContain('width="48" height="48"');
  ['app/static/styles.css', 'public/static/styles.css'].forEach((rel) => {
    const css = read(rel);
    expect(css).toContain('height: 76px');
    expect(css).toContain('.sb-brain-card__textos');
    expect(css).toContain('@media (max-width: 560px)');
    expect(css).toContain('height: 72px');
  });
});
