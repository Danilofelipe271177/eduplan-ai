// Lacunas do grafo: DUA/Método reais, todas as habilidades, plano reutilizável.
const fs = require('fs');
const path = require('path');

beforeAll(() => {
  global.window = global.window || {};
  const src = fs.readFileSync(path.join(__dirname, '..', 'app/static/js/views/SecondBrain.jsx'), 'utf8');
  const start = src.indexOf('window.nbResolveParentId');
  const end = src.indexOf('// ViewBox do SVG do grafo', start);
  // eslint-disable-next-line no-eval
  window.nbClampNodePos = window.nbClampNodePos || ((x, y) => ({ x, y }));
  eval(src.slice(start, end));
});

const base = { id: 't1', name: 'Turma', grade: '7º Ano', subject: 'Ciências', shift: 'Integral', students_count: 25 };
const build = (cls, extra = {}) => window.nbBuildGraphData({
  cls, customGraphNotes: [], graphFilterType: 'all', journalEntries: [], savedPlans: [], ...extra,
});

test('DUA/Método só com dado real da turma, com rótulo real', () => {
  const sem = build({ ...base, taught_skills: [] });
  expect(sem.nodes.filter((n) => n.type === 'dua' || n.type === 'methodology')).toHaveLength(0);
  const com = build({ ...base, taught_skills: [], aee_notes: '1 estudante com TEA', pedagogical_style: 'Aprendizagem Baseada em Problemas (PBL)' });
  const dua = com.nodes.find((n) => n.type === 'dua');
  const mth = com.nodes.find((n) => n.type === 'methodology');
  expect(dua.desc).toContain('TEA');
  expect(mth.desc).toContain('PBL');
  expect(mth.metodologiaId).toBe('problematizadora');
});

test('todas as habilidades, deduplicadas e validadas, sem fallback inventado', () => {
  const many = Array.from({ length: 10 }, (_, i) => `EF07CI${String(i + 1).padStart(2, '0')}`);
  const catalog = many.map((c) => ({ codigo: c, habilidade: 'desc ' + c }));
  const g = build({ ...base, taught_skills: [...many, 'EF07CI01-7ANO', 'XYZ999'] }, { catalog });
  expect(g.nodes.filter((n) => n.type === 'bncc')).toHaveLength(10);
  const vazio = build({ ...base, taught_skills: [] });
  expect(vazio.nodes.filter((n) => n.type === 'bncc')).toHaveLength(0);
});

test('plano salvo reutilizável: contexto com habilidades/tema do plano', () => {
  const plan = { id: 'p1', class_id: 't1', tema: 'Ecossistemas', habilidades: [{ codigo: 'EF07CI07' }, { codigo: 'EF07CI08' }], metodologia: 'Cultura Maker' };
  const g = build({ ...base, taught_skills: ['EF07CI07'] }, { savedPlans: [plan] });
  const node = g.nodes.find((n) => n.type === 'plan');
  expect(node.planId).toBe('p1');
  const ctx = window.nbPlanContextFromGraph({ cls: { ...base, taught_skills: [] }, node, classNotes: [] });
  expect(ctx.skillCodes).toEqual(['EF07CI07', 'EF07CI08']);
  expect(ctx.tema).toBe('Ecossistemas');
  expect(ctx.metodologia).toBe('maker');
});
