const {
  installChromeAIMocks,
  uninstallChromeAIMocks,
  setMockState,
} = require('../tests/mocks/chrome-ai');

const CHROME_AI_PATH = '../app/static/js/services/chrome-ai.js';

const { ChromeAIProvider } = require('../app/static/js/services/chrome-ai-provider.js');

const VALID_OBJECTIVES = JSON.stringify([
  {
    codigo: 'EF07CI07',
    descricao: 'Identificar e explicar processos de transformação da matéria presentes no cotidiano.',
    bloomLevel: 4,
    bloomLabel: 'Analisar',
    verbo: 'Analisar',
  },
  {
    codigo: 'EF07CI08',
    descricao: 'Propor experimentos investigativos para comparar propriedades de materiais.',
    bloomLevel: 6,
    bloomLabel: 'Criar',
    verbo: 'Criar',
  },
]);

const OBJECTIVES_PARAMS = {
  skill_codes: ['EF07CI07', 'EF07CI08'],
  theme: 'Transformações químicas',
  target_grade: '9º Ano',
  subject: 'Ciências',
};

function dropWindow(name) {
  for (const holder of [window, global, globalThis]) {
    if (!holder) continue;
    try {
      delete holder[name];
    } catch (err) {
      try {
        holder[name] = undefined;
      } catch (err2) {}
    }
  }
}

function removeChromeAI() {
  dropWindow('ChromeAI');
}

function ensureChromeAI() {
  if (window.ChromeAI) return;
  jest.isolateModules(() => {
    require(CHROME_AI_PATH);
  });
}

describe('chrome-ai-provider.js', () => {
  let provider;

  beforeEach(() => {
    installChromeAIMocks();
    ensureChromeAI();
    provider = new ChromeAIProvider();
  });

  afterEach(() => {
    uninstallChromeAIMocks();
    removeChromeAI();
  });

  describe('checkAvailability', () => {
    test('prompt readily retorna supported coerente', async () => {
      const caps = await provider.checkAvailability();

      expect(caps.supported).toBe(true);
      expect(caps.available).toBe('readily');
      expect(caps.status).toBe('readily');
      expect(typeof caps.message).toBe('string');
      expect(caps.message.length).toBeGreaterThan(0);
      expect(caps.engine).toBe('Gemini Nano (Local)');
    });

    test('prompt unavailable retorna not supported', async () => {
      setMockState({ prompt: 'unavailable' });

      const caps = await provider.checkAvailability();

      expect(caps.supported).toBe(false);
      expect(caps.available).toBe('no');
      expect(typeof caps.message).toBe('string');
    });

    test('sem window.ChromeAI retorna indisponível sem lançar', async () => {
      removeChromeAI();

      const caps = await provider.checkAvailability();

      expect(caps.supported).toBe(false);
      expect(caps.available).toBe('no');
      expect(caps.message).toMatch(/window\.ChromeAI indisponível/);
    });
  });

  describe('generateObjectives', () => {
    test('JSON válido vira array normalizado com codigo/descricao/bloomLevel', async () => {
      setMockState({ promptReply: VALID_OBJECTIVES });

      const objectives = await provider.generateObjectives(OBJECTIVES_PARAMS);

      expect(Array.isArray(objectives)).toBe(true);
      expect(objectives).toHaveLength(2);

      expect(objectives[0]).toEqual(
        expect.objectContaining({
          codigo: 'EF07CI07',
          bloomLevel: 4,
          bloomLabel: 'Analisar',
          verbo: 'Analisar',
        })
      );
      expect(typeof objectives[0].descricao).toBe('string');
      expect(objectives[0].descricao.length).toBeGreaterThan(0);

      expect(objectives[1]).toEqual(
        expect.objectContaining({
          codigo: 'EF07CI08',
          bloomLevel: 6,
          bloomLabel: 'Criar',
          verbo: 'Criar',
        })
      );
      expect(typeof objectives[1].descricao).toBe('string');
    });

    test('código fora da lista informada é realinhado às skill_codes', async () => {
      setMockState({
        promptReply: JSON.stringify([
          {
            codigo: 'XX99XX99',
            descricao: 'Objetivo devolvido com código trocado pelo modelo gerador.',
            bloomLevel: 2,
          },
        ]),
      });

      const objectives = await provider.generateObjectives(OBJECTIVES_PARAMS);

      expect(objectives).toHaveLength(1);
      expect(objectives[0].codigo).toBe('EF07CI07');
      expect(objectives[0].bloomLevel).toBe(2);
    });

    test('resposta sem JSON lança erro claro', async () => {
      setMockState({ promptReply: 'isto nao e json' });

      await expect(provider.generateObjectives(OBJECTIVES_PARAMS)).rejects.toThrow(
        /Não foi possível interpretar o JSON/
      );
    });

    test('array vazio lança erro de objetivos inválidos', async () => {
      setMockState({ promptReply: '[]' });

      await expect(provider.generateObjectives(OBJECTIVES_PARAMS)).rejects.toThrow(
        /objetivos inválidos/
      );
    });

    test('sem window.ChromeAI lança erro claro', async () => {
      removeChromeAI();

      await expect(provider.generateObjectives(OBJECTIVES_PARAMS)).rejects.toThrow(
        /window\.ChromeAI\.generateWithChromeAI indisponível/
      );
    });
  });

  describe('refineField', () => {
    test('retorna exatamente {status, refined_value, ai_engine}', async () => {
      setMockState({
        promptReply: 'Objetivo reescrito com foco na investigação científica.',
      });

      const result = await provider.refineField({
        field_key: 'objetivos',
        current_value: 'Objetivo genérico.',
        instruction: 'torne mais específico',
      });

      expect(result).toEqual({
        status: 'success',
        refined_value: 'Objetivo reescrito com foco na investigação científica.',
        ai_engine: 'Gemini Nano (Local)',
      });
      expect(typeof result.refined_value).toBe('string');
      expect(result.refined_value.trim().length).toBeGreaterThan(0);
    });

    test('extrai refined_value quando o modelo devolve JSON', async () => {
      setMockState({
        promptReply: '{"refined_value":"Valor extraído do JSON devolvido."}',
      });

      const result = await provider.refineField({
        field_key: 'avaliacao',
        current_value: 'valor antigo',
        instruction: 'reformule',
      });

      expect(result).toEqual({
        status: 'success',
        refined_value: 'Valor extraído do JSON devolvido.',
        ai_engine: 'Gemini Nano (Local)',
      });
    });

    test('sem instrução lança erro claro', async () => {
      await expect(
        provider.refineField({ field_key: 'objetivos', current_value: 'texto' })
      ).rejects.toThrow(/Instrução de refinamento ausente/);
    });

    test('falha do Gemini Nano é embrulhada com contexto', async () => {
      setMockState({ createError: 'sessão indisponível' });

      await expect(
        provider.refineField({
          field_key: 'objetivos',
          current_value: 'texto',
          instruction: 'melhore',
        })
      ).rejects.toThrow(/Falha ao refinar campo com Gemini Nano/);
    });
  });

  describe('recursos não suportados', () => {
    test('generateMaterial lança com code not-supported', async () => {
      const error = await provider.generateMaterial({}).catch((e) => e);

      expect(error).toBeInstanceOf(Error);
      expect(error.code).toBe('not-supported');
    });

    test('uploadContext lança com code not-supported', async () => {
      const error = await provider.uploadContext({}).catch((e) => e);

      expect(error).toBeInstanceOf(Error);
      expect(error.code).toBe('not-supported');
    });
  });
});
