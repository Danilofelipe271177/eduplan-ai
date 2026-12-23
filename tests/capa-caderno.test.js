// Capa de caderno moderna: cor pela disciplina (paleta de Meus Planos),
// não mais rotativa por índice — Ciências verde, Geografia laranja, História âmbar.
const fs = require('fs');
const path = require('path');

beforeAll(() => {
  global.window = global.window || {};
  const src = fs.readFileSync(path.join(__dirname, '..', 'app/static/js/views/SecondBrain.jsx'), 'utf8');
  const end = src.indexOf('window.nbResolveParentId');
  // eslint-disable-next-line no-eval
  eval(src.slice(0, end));
});

test('disciplinas do print mapeiam para a paleta dos cards de Meus Planos', () => {
  expect(window.nbSubjectCoverClass('Ciências')).toBe('nb-subj-ciencias');
  expect(window.nbSubjectCoverClass('Geografia')).toBe('nb-subj-geografia');
  expect(window.nbSubjectCoverClass('História')).toBe('nb-subj-historia');
  expect(window.nbSubjectCoverClass('Matemática')).toBe('nb-subj-matematica');
  expect(window.nbSubjectCoverClass('Computação')).toBe('nb-subj-computacao');
});

test('ordem importa: Educação Física não cai em Física; fallback é o azul DocenteIA', () => {
  expect(window.nbSubjectCoverClass('Educação Física')).toBe('nb-subj-edfisica');
  expect(window.nbSubjectCoverClass('Física')).toBe('nb-subj-fisica');
  expect(window.nbSubjectCoverClass('')).toBe('nb-subj-default');
  expect(window.nbSubjectCoverClass(null)).toBe('nb-subj-default');
  expect(window.nbSubjectCoverClass('Disciplina Nova')).toBe('nb-subj-default');
});

test('toda classe retornada tem tokens de capa no CSS', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'app/static/styles.css'), 'utf8');
  const subjects = ['Matemática', 'Ciências', 'História', 'Geografia', 'Língua Portuguesa', 'Arte',
    'Educação Física', 'Física', 'Química', 'Inglês', 'Ensino Religioso', 'Filosofia',
    'Sociologia', 'Literatura', 'Computação', 'Outra'];
  subjects.forEach((s) => {
    const cls = window.nbSubjectCoverClass(s);
    expect(css).toMatch(new RegExp(`\\.${cls}\\s*\\{`));
  });
});
