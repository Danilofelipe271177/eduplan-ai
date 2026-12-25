// "Segundo Cérebro" em tamanho de botão (variante B aprovada): botão
// inteiro clicável de 44px no cabeçalho do Caderno, sem botão "Abrir
// grafo" separado e sem função nova — o clique leva à aba Turmas, onde
// cada cartão de turma já abre o grafo.
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

test('cabeçalho do Caderno usa o cartão, não mais o badge em pílula', () => {
  const sb = read('app/static/js/views/SecondBrain.jsx');
  expect(sb).not.toContain('badge="Segundo Cérebro & Memória Cognitiva Docente"');
  expect(sb).toContain('sb-brain-card');
  expect(sb).toContain('Segundo Cérebro');
  expect(sb).toContain('Memória cognitiva docente');
  expect(sb).not.toContain('>Abrir grafo');
  expect(sb).not.toContain('sb-brain-card__abrir');
  expect(sb).toContain('aria-label="Segundo Cérebro — Memória cognitiva docente. Abrir o grafo na aba Turmas"');
  expect(sb).toContain('title="Segundo Cérebro · Memória cognitiva docente"');
  // Mesma navegação existente: aba Turmas (cartões abrem o grafo).
  expect(sb).toContain("setSecondBrainTab('turmas')");
});

test('badgeNode atravessa PageHero até o PlanPageHeader', () => {
  expect(read('app/static/js/components/PageHero.jsx')).toContain('badgeNode={badgeNode}');
  expect(read('app/static/js/components/plan/PlanPageHeader.jsx'))
    .toContain('badgeNode ? badgeNode : badge');
});

test('CSS do botão existe nos dois espelhos, com foco e mobile', () => {
  ['app/static/styles.css', 'public/static/styles.css'].forEach((rel) => {
    const css = read(rel);
    expect(css).toContain('.sb-brain-card {');
    expect(css).toContain('.sb-brain-card:focus-visible');
    expect(css).toContain('.sb-brain-card--ativo');
    expect(css).toContain('linear-gradient(120deg, #0a5cff, #0aa2ff)');
  });
});

test('botão de 44px harmonizado com os vizinhos (variante B aprovada)', () => {
  const sb = read('app/static/js/views/SecondBrain.jsx');
  expect(sb).toContain('sb-brain-card__textos');
  expect(sb).toContain('width="24" height="24"');
  ['app/static/styles.css', 'public/static/styles.css'].forEach((rel) => {
    const css = read(rel);
    expect(css).toContain('height: 44px');
    expect(css).toContain('border-radius: 12px');
    expect(css).toContain('.sb-brain-card__textos');
    expect(css).toContain('prefers-reduced-motion');
    expect(css).not.toContain('.sb-brain-card__abrir');
  });
});
