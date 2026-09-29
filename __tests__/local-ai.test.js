const { LocalAI, LOCAL_AI_ENGINE } = require('../app/static/js/services/local-ai.js');

const SKILL_PARAMS = {
  skill_codes: ['EF07MA05'],
  theme: 'Frações e porcentagem',
  bloom_level: 4,
};

function trapApi(name, touches) {
  try {
    Object.defineProperty(window, name, {
      configurable: true,
      get() {
        touches.push(name);
        return undefined;
      },
    });
  } catch (err) {}
}

function releaseApi(name) {
  try {
    delete window[name];
  } catch (err) {}
}

describe('local-ai.js', () => {
  let ai;

  beforeEach(() => {
    ai = new LocalAI();
    releaseApi('LanguageModel');
    releaseApi('ai');
  });

  afterEach(() => {
    releaseApi('LanguageModel');
    releaseApi('ai');
  });

  describe('identidade do provider', () => {
    test('instancia como provider local com engine de fallback', () => {
      expect(ai.name).toBe('local');
      expect(ai.aiEngine).toBe(LOCAL_AI_ENGINE);
      expect(ai.aiEngine).toBe('Fallback Pedagógico Local');
    });
  });

  describe('checkAvailability', () => {
    test('reporta suporte sem modelo disponivel', async () => {
      const caps = await ai.checkAvailability();

      expect(caps.supported).toBe(true);
      expect(caps.modelAvailable).toBe(false);
      expect(caps.available).toBe('yes');
      expect(caps.status).toBe('available');
      expect(typeof caps.message).toBe('string');
    });

    test('nao referencia window.LanguageModel nem window.ai', async () => {
      const touches = [];
      trapApi('LanguageModel', touches);
      trapApi('ai', touches);

      const caps = await ai.checkAvailability();

      expect(caps.supported).toBe(true);
      expect(touches).toEqual([]);
    });

    test('nenhum metodo do fallback toca na Prompt API', async () => {
      const touches = [];
      trapApi('LanguageModel', touches);
      trapApi('ai', touches);

      await ai.generateObjectives(SKILL_PARAMS);
      await ai.generateLessonPlan(SKILL_PARAMS);
      await ai.generateMaterial({ theme: 'Frações' });
      await ai.refineField({ fieldValue: 'objetivo antigo' });
      await expect(ai.uploadContext({})).rejects.toThrow();

      expect(touches).toEqual([]);
    });

    test('nao exige a Prompt API instalada no ambiente', async () => {
      const caps = await ai.checkAvailability();

      expect(window.LanguageModel).toBeUndefined();
      expect(window.ai).toBeUndefined();
      expect(caps.modelAvailable).toBe(false);
    });
  });

  describe('generateObjectives', () => {
    test('devolve objetivos deterministicos com codigo BNCC e bloom', async () => {
      const first = await ai.generateObjectives(SKILL_PARAMS);
      const second = await ai.generateObjectives(SKILL_PARAMS);

      expect(first).toEqual(second);
      expect(first).toHaveLength(1);
      expect(first[0]).toEqual({
        codigo: 'EF07MA05',
        descricao: expect.stringContaining('Frações e porcentagem'),
        bloomLevel: 4,
        bloomLabel: 'Analisar',
        verbo: 'Analisar',
      });
      expect(first[0].descricao).toContain('EF07MA05');
    });

    test('nunca rejeita e usa codigo BNCC padrao sem skill_codes', async () => {
      const objectives = await ai.generateObjectives();

      expect(objectives).toHaveLength(1);
      expect(objectives[0].codigo).toBe('BNCC');
      expect(objectives[0].bloomLevel).toBe(2);
      expect(objectives[0].bloomLabel).toBe('Compreender');
      expect(typeof objectives[0].descricao).toBe('string');
    });

    test('gera um objetivo por codigo informado', async () => {
      const objectives = await ai.generateObjectives({
        skill_codes: ['EF07MA05', 'EF07MA06'],
        theme: 'Probabilidade',
        bloom_level: 6,
      });

      expect(objectives.map((item) => item.codigo)).toEqual(['EF07MA05', 'EF07MA06']);
      expect(objectives.map((item) => item.verbo)).toEqual(['Criar', 'Criar']);
    });

    test('normaliza bloom_level a partir de string', async () => {
      const objectives = await ai.generateObjectives({
        skill_codes: ['EF07MA05'],
        theme: 'Frações',
        bloom_level: 'compreender',
      });

      expect(objectives[0].bloomLevel).toBe(2);
      expect(objectives[0].bloomLabel).toBe('Compreender');
    });
  });

  describe('generateLessonPlan', () => {
    test('devolve plano honesto sem atribuir Gemini Nano', async () => {
      const plan = await ai.generateLessonPlan({
        theme: 'Revolução Industrial',
        skill_codes: ['EF09HM01'],
        methodology: 'Aprendizagem baseada em problemas',
        bloom_level: 'analisar',
        duration: '90 min',
      });

      expect(plan.durationMinutes).toBe(90);
      expect(plan.methodology).toBe('Aprendizagem baseada em problemas');
      expect(plan.bloom_level).toBe(4);
      expect(plan.ai_engine).toBe(LOCAL_AI_ENGINE);
      expect(plan.ai_engine).not.toMatch(/Gemini Nano/);
      expect(JSON.stringify(plan)).not.toMatch(/Gemini Nano/);
      expect(plan.title).toBe('Plano de Aula: Revolução Industrial');
      expect(plan.fallback).toBe(true);
      expect(plan.skill_codes).toEqual(['EF09HM01']);
      expect(plan.habilidades[0].codigo).toBe('EF09HM01');
      expect(plan.objectives).toHaveLength(1);
      expect(plan.activities.length).toBeGreaterThan(0);
      expect(plan.assessment.tarefa).toBeTruthy();
    });

    test('usa duracao e metodologia padrao quando ausentes', async () => {
      const plan = await ai.generateLessonPlan({ theme: 'Frações' });

      expect(plan.durationMinutes).toBe(50);
      expect(plan.methodology).toBe('Não especificada');
      expect(plan.bloom_level).toBe(3);
      expect(plan.generated_at).toBeTruthy();
    });

    test('limita a duracao entre 10 e 600 minutos', async () => {
      const tooShort = await ai.generateLessonPlan({ theme: 'X', duration: '5 min' });
      const tooLong = await ai.generateLessonPlan({ theme: 'X', duration: '1000' });

      expect(tooShort.durationMinutes).toBe(10);
      expect(tooLong.durationMinutes).toBe(600);
    });
  });

  describe('generateMaterial', () => {
    test('devolve conteudo nao vazio', async () => {
      const material = await ai.generateMaterial({
        type: 'worksheet',
        theme: 'Frações',
      });

      expect(material.type).toBe('worksheet');
      expect(material.title).toBe('Material: Frações');
      expect(typeof material.content).toBe('string');
      expect(material.content.length).toBeGreaterThan(0);
      expect(material.metadata.fallback).toBe(true);
      expect(material.ai_engine).toBe(LOCAL_AI_ENGINE);
      expect(JSON.stringify(material)).not.toMatch(/Gemini Nano/);
    });

    test('usa tipo e titulo padrao quando ausentes', async () => {
      const material = await ai.generateMaterial();

      expect(material.type).toBe('didactic_material');
      expect(material.title).toBe('Material Didático');
      expect(material.content).toContain('Material Didático');
    });
  });

  describe('refineField', () => {
    test('devolve o valor refinado com espacamento normalizado', async () => {
      const result = await ai.refineField({ fieldValue: '  objetivo com  espacos  extra  ' });

      expect(result.original).toBe('  objetivo com  espacos  extra  ');
      expect(result.corrected).toBe('objetivo com espacos extra');
      expect(result.explanation).toBeTruthy();
      expect(result.confidence).toBe(0.5);
      expect(result.ai_engine).toBe(LOCAL_AI_ENGINE);
    });

    test('aceita current_value e value como chaves do valor', async () => {
      const viaCurrentValue = await ai.refineField({ current_value: 'valor  antigo' });
      const viaValue = await ai.refineField({ value: ' outro  valor' });

      expect(viaCurrentValue.corrected).toBe('valor antigo');
      expect(viaValue.corrected).toBe('outro valor');
    });

    test('sem valor de entrada devolve string vazia', async () => {
      const result = await ai.refineField({});

      expect(result.original).toBe('');
      expect(result.corrected).toBe('');
      expect(result.ai_engine).toBe(LOCAL_AI_ENGINE);
    });
  });

  describe('uploadContext', () => {
    test('rejeita pedindo o backend', async () => {
      await expect(ai.uploadContext({})).rejects.toThrow(/backend/);
    });
  });

  describe('normalizeBloomLevel', () => {
    test('aceita niveis numericos dentro da escala', async () => {
      const levels = [
        [1, 1],
        [4, 4],
        [6, 6],
        [2.6, 3],
      ];

      for (const [input, expected] of levels) {
        const objectives = await ai.generateObjectives({
          skill_codes: ['EF07MA05'],
          theme: 'Frações',
          bloom_level: input,
        });
        expect(objectives[0].bloomLevel).toBe(expected);
      }
    });

    test('cai no fallback para numeros fora da escala', async () => {
      const objectives = await ai.generateObjectives({
        skill_codes: ['EF07MA05'],
        theme: 'Frações',
        bloom_level: 9,
      });
      const plan = await ai.generateLessonPlan({ theme: 'Frações', bloom_level: NaN });

      expect(objectives[0].bloomLevel).toBe(2);
      expect(plan.bloom_level).toBe(3);
    });

    test('aceita strings numericas, rotulos e aliases', async () => {
      const levels = [
        ['3', 3],
        [' 4 ', 4],
        ['compreender', 2],
        ['criar', 6],
        ['avaliar', 5],
        ['Evaluar', 5],
        ['entender', 2],
      ];

      for (const [input, expected] of levels) {
        const objectives = await ai.generateObjectives({
          skill_codes: ['EF07MA05'],
          theme: 'Frações',
          bloom_level: input,
        });
        expect(objectives[0].bloomLevel).toBe(expected);
      }
    });

    test('cai no fallback para strings vazias ou desconhecidas', async () => {
      const levels = ['', 'banana', null, true, Infinity];

      for (const input of levels) {
        const objectives = await ai.generateObjectives({
          skill_codes: ['EF07MA05'],
          theme: 'Frações',
          bloom_level: input,
        });
        expect(objectives[0].bloomLevel).toBe(2);
      }
    });
  });

  describe('schemas exportados', () => {
    test('OBJECTIVE_SCHEMA descreve a forma dos objetivos', () => {
      const { OBJECTIVE_SCHEMA, LESSON_PLAN_SCHEMA, MATERIAL_SCHEMA } = require('../app/static/js/services/local-ai.js');

      expect(OBJECTIVE_SCHEMA.type).toBe('array');
      expect(OBJECTIVE_SCHEMA.minItems).toBe(1);
      expect(LESSON_PLAN_SCHEMA.required).toContain('durationMinutes');
      expect(MATERIAL_SCHEMA.required).toEqual(['type', 'title', 'content']);
    });
  });
});
