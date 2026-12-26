/**
 * Toggle DUA plano a plano (prévia aprovada em 2026-12-26).
 *
 * Desligado (padrão): sem diretiva nos prompts do Nano e sem selo.
 * Ligado: diretiva nos objetivos/plano/material, selo "DUA ATIVO" na
 * impressão paginada e estado preservado na normalização (editar plano
 * salvo não apaga o selo; plano novo nasce desligado no formulário).
 */
import { ChromeAIProvider } from '../app/static/js/services/chrome-ai-provider.js';

global.window = global;
require('../app/static/js/utils/plan-normalizer.js');
require('../app/static/js/services/exports.js');
require('../app/static/js/services/impressao-paginada.js');

const ENUNCIADO = 'Analisar e construir cadeias alimentares simples.';
const calls = [];
let nextResponse = '{}';

beforeEach(() => {
  calls.length = 0;
  window._bncc_skills_cache = [
    { codigo: 'EF04CI04', componente: 'Ciências', unidade_tematica: 'Vida e evolução', habilidade: ENUNCIADO },
  ];
  delete window.allLocalSkills;
  window.ChromeAI = {
    generateWithChromeAI: async (prompt, system, onProgress, options) => {
      calls.push({ prompt, system, options });
      return nextResponse;
    },
  };
});

const PLAN_JSON = JSON.stringify({
  title: 'Cadeias alimentares',
  overview: 'Visão geral.',
  objectives: [
    { codigo: 'EF04CI04', descricao: 'Comparar cadeias alimentares simples do cotidiano.', bloomLevel: 4, bloomLabel: 'Analisar', verbo: 'Comparar' },
  ],
  activities: [
    { titulo: 'Sondagem', visao_geral: '(10 min) Sondagem', descricao: 'Pergunta.', diferenciacao: 'Apoio visual.' },
    { titulo: 'Investigação', visao_geral: '(25 min) Investigação', descricao: 'Comparar.', diferenciacao: 'Duplas.' },
    { titulo: 'Fechamento', visao_geral: '(15 min) Ticket', descricao: 'Registro.', diferenciacao: 'Oral.' },
  ],
  assessment: { tarefa: 'Ticket de saída.', resposta_exemplar: 'Fundamentada.' },
  materials: ['Cartões'],
  durationMinutes: 50,
  methodology: 'Investigativa',
  bloom_level: 4,
});

const PARAMS_PLANO = {
  skill_codes: ['EF04CI04'],
  theme: 'Cadeias alimentares',
  target_grade: '4º ano',
  discipline: 'Ciências',
  duration: '50 minutos',
  bloom_level: 'analisar',
};

describe('Nano: diretiva DUA só quando ligado', () => {
  test('plano desligado: sem diretiva, dua_ativo false', async () => {
    nextResponse = PLAN_JSON;
    const plano = await new ChromeAIProvider().generateLessonPlan({ ...PARAMS_PLANO });
    expect(calls[0].prompt).not.toContain('DUA ATIVO (toggle');
    expect(plano.dua_ativo).toBe(false);
  });

  test('plano ligado: diretiva completa e dua_ativo true', async () => {
    nextResponse = PLAN_JSON;
    const plano = await new ChromeAIProvider().generateLessonPlan({ ...PARAMS_PLANO, dua_ativo: true });
    const prompt = calls[0].prompt;
    expect(prompt).toContain('DUA ATIVO (toggle do professor)');
    expect(prompt).toContain('múltiplos meios de representação');
    expect(prompt).toContain('múltiplos meios de ação e expressão');
    expect(prompt).toContain('múltiplos meios de engajamento');
    expect(prompt).toContain('Sem inventar diagnóstico');
    expect(prompt).toContain('sem rotular aluno');
    expect(prompt).toContain('sem separar a turma');
    expect(prompt).toContain('somando exatamente a duração');
    // Guarda de fonte e Bloom em progressão intactos.
    expect(prompt).toContain(`[EF04CI04] ${ENUNCIADO}`);
    expect(prompt).toContain('sondagem pode ficar abaixo');
    expect(plano.dua_ativo).toBe(true);
  });

  test('objetivos e material respeitam o toggle', async () => {
    nextResponse = JSON.stringify([
      { codigo: 'EF04CI04', descricao: 'Comparar cadeias alimentares simples do cotidiano.', bloomLevel: 4, bloomLabel: 'Analisar', verbo: 'Comparar' },
    ]);
    const provider = new ChromeAIProvider();
    await provider.generateObjectives({ skill_codes: ['EF04CI04'], theme: 'Cadeias', bloom_level: 'analisar' });
    expect(calls[calls.length - 1].prompt).not.toContain('DUA ATIVO (toggle');
    await provider.generateObjectives({ skill_codes: ['EF04CI04'], theme: 'Cadeias', bloom_level: 'analisar', dua_ativo: true });
    expect(calls[calls.length - 1].prompt).toContain('DUA ATIVO (toggle do professor)');

    nextResponse = JSON.stringify({ type: 'summary', title: 'Resumo', overview: 'Visão.', core_concepts: [], mind_map: '', study_tips: [] });
    await provider.generateMaterial({ material_type: 'summary', theme: 'Cadeias', skill_codes: ['EF04CI04'] });
    expect(calls[calls.length - 1].prompt).not.toContain('DUA ATIVO (toggle');
    await provider.generateMaterial({ material_type: 'summary', theme: 'Cadeias', skill_codes: ['EF04CI04'], dua_ativo: true });
    expect(calls[calls.length - 1].prompt).toContain('DUA ATIVO (toggle do professor)');
  });
});

describe('selo e persistência do estado no plano', () => {
  const planoBase = {
    id: 'plan-dua-1',
    tema: 'Cadeias alimentares',
    serie: '4º ano',
    disciplina: 'Ciências',
    duracao: '50 min',
    metodologia: 'Investigativa',
    visao_geral: 'Sequência.',
    habilidades: [{ codigo: 'EF04CI04', descricao: ENUNCIADO }],
    atividades: [{ titulo: 'Sondagem', descricao: 'Passos.' }],
    avaliacao: { tarefa: 'Ticket.', resposta_exemplar: 'Fundamentada.' },
  };

  test('normalizador preserva dua_ativo (editar/exportar não apaga o selo)', () => {
    expect(window.normalizePlanData({ ...planoBase, dua_ativo: true }, []).dua_ativo).toBe(true);
    expect(window.normalizePlanData({ ...planoBase, dua_ativo: false }, []).dua_ativo).toBe(false);
    expect(window.normalizePlanData({ ...planoBase }, []).dua_ativo).toBe(false);
  });

  test('impressão paginada: selo só quando ligado', () => {
    const ligado = window.DocenteImpressao.htmlDoPlano({ ...planoBase, dua_ativo: true }, { pool: [] });
    const desligado = window.DocenteImpressao.htmlDoPlano({ ...planoBase, dua_ativo: false }, { pool: [] });
    expect(ligado).toContain('DUA ATIVO');
    expect(ligado).toContain('selo-dua');
    expect(desligado).not.toContain('DUA ATIVO');
  });
});

describe('refinamento de campo com contexto DUA (Nano)', () => {
  test('desligado sem diretiva; ligado preserva opções DUA', async () => {
    nextResponse = 'Texto refinado.';
    const provider = new ChromeAIProvider();
    const base = {
      field_key: 'atividades.0.diferenciacao',
      current_value: 'Opções visuais e orais.',
      instruction: 'Deixe mais claro.',
    };
    await provider.refineField({ ...base, plan_context: { tema: 'Cadeias', dua_ativo: false } });
    expect(calls[calls.length - 1].prompt).not.toContain('DUA ATIVO (toggle');
    const resultado = await provider.refineField({ ...base, plan_context: { tema: 'Cadeias', dua_ativo: true } });
    const prompt = calls[calls.length - 1].prompt;
    expect(prompt).toContain('DUA ATIVO (toggle do professor)');
    expect(prompt).toContain('Preserve as opções DUA');
    expect(prompt).toContain('Sem inventar diagnóstico');
    expect(resultado.refined_value).toBe('Texto refinado.');
  });
});
