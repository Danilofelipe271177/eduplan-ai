// Grafo -> plano: o contexto montado a partir do nó/turma precisa alimentar
// a cesta de habilidades e a descrição da turma que o gerador realmente lê.
const fs = require('fs');
const path = require('path');

beforeAll(() => {
  global.window = global.window || {};
  const src = fs.readFileSync(path.join(__dirname, '..', 'app/static/js/views/SecondBrain.jsx'), 'utf8');
  const start = src.indexOf('window.nbPlanContextFromGraph');
  const end = src.indexOf('// ViewBox do SVG do grafo', start);
  // eslint-disable-next-line no-eval
  eval(src.slice(start, end));
});

const cls = {
  id: 'turma-7c', name: '7º Ano C - Integral', grade: '7º Ano', subject: 'Ciências',
  shift: 'Integral', students_count: 25,
  aee_notes: 'TEA: rotina visual', pedagogical_style: 'Investigativo',
  taught_skills: ['EF07CI07', 'EF07CI08'],
};

test('nó BNCC entra sozinho na cesta, com turma e DUA na descrição', () => {
  const ctx = window.nbPlanContextFromGraph({
    cls,
    node: { type: 'bncc', code: 'EF07CI08', title: 'EF07CI08 - Dinâmica dos Ecossistemas', desc: 'Avaliar impactos.' },
    classNotes: [{ title: 'Saída de campo', desc: 'rio local' }],
  });
  expect(ctx.skillCodes).toEqual(['EF07CI08']);
  expect(ctx.classroomDescription).toContain('7º Ano C - Integral');
  expect(ctx.classroomDescription).toContain('TEA: rotina visual');
  expect(ctx.classroomDescription).toContain('Saída de campo');
  expect(ctx.formPatch.class_id).toBe('turma-7c');
  expect(ctx.formPatch.disciplina).toBe('Ciências');
});

test('raiz usa todas as habilidades ensinadas', () => {
  const ctx = window.nbPlanContextFromGraph({ cls, node: { type: 'root', title: cls.name }, classNotes: [] });
  expect(ctx.skillCodes).toEqual(['EF07CI07', 'EF07CI08']);
  expect(ctx.tema).toBe('');
});

test('nó DUA vira metodologia inclusiva e Maker vira maker', () => {
  expect(window.nbPlanContextFromGraph({ cls, node: { type: 'dua', title: 'Gamificação & Inclusão DUA' } }).metodologia)
    .toBe('inclusiva_personalizada');
  expect(window.nbPlanContextFromGraph({ cls, node: { type: 'methodology', title: 'Cultura Maker' } }).metodologia)
    .toBe('maker');
});
