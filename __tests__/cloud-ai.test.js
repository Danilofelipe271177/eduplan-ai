const { CloudAI } = require('../app/static/js/services/cloud-ai.js');

const OBJECTIVE = {
  codigo: 'EF07CI07',
  descricao: 'Identificar processos de transformação da matéria.',
  bloomLevel: 4,
  bloomLabel: 'Analisar',
  verbo: 'Analisar',
};

function okResponse(payload) {
  return { ok: true, status: 200, statusText: 'OK', json: async () => payload };
}

function errorResponse(status, statusText, payload) {
  return { ok: false, status, statusText, json: async () => payload };
}

describe('cloud-ai.js', () => {
  let ai;
  let errorSpy;

  beforeEach(() => {
    ai = new CloudAI();
    global.fetch = jest.fn();
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  describe('checkAvailability', () => {
    test('servidor de saude responde disponivel', async () => {
      fetch.mockResolvedValueOnce({ ok: true });

      const caps = await ai.checkAvailability();

      expect(caps).toEqual({
        available: 'yes',
        status: 'available',
        supported: true,
        message: 'Servidor de IA acessível.',
      });
      expect(fetch).toHaveBeenCalledWith('/api/health', { method: 'GET', cache: 'no-cache' });
    });

    test('resposta sem ok reporta servidor indisponivel', async () => {
      fetch.mockResolvedValueOnce({ ok: false });

      const caps = await ai.checkAvailability();

      expect(caps.available).toBe('no');
      expect(caps.status).toBe('unavailable');
      expect(caps.supported).toBe(false);
      expect(caps.message).toBe('Servidor de IA não respondendo.');
    });

    test('erro de rede reporta mensagem de offline', async () => {
      fetch.mockRejectedValueOnce(new Error('offline: rede indisponível no teste'));

      const caps = await ai.checkAvailability();

      expect(caps.available).toBe('no');
      expect(caps.status).toBe('error');
      expect(caps.supported).toBe(false);
      expect(caps.message).toContain('offline: rede indisponível no teste');
      expect(caps.message).toContain('Erro de conexão com servidor');
    });
  });

  describe('generateObjectives', () => {
    test('sucesso devolve o shape objectives do endpoint gemini', async () => {
      fetch.mockResolvedValueOnce(okResponse({ objectives: [OBJECTIVE] }));
      const params = { skill_codes: ['EF07CI07'], theme: 'Transformações químicas' };

      const objectives = await ai.generateObjectives(params);

      expect(objectives).toEqual([OBJECTIVE]);
      const [url, options] = fetch.mock.calls[0];
      expect(url).toBe('/api/ai/gemini/generate-objectives');
      expect(options.method).toBe('POST');
      expect(options.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(options.body)).toEqual(params);
    });

    test('sucesso tambem aceita o shape objective', async () => {
      fetch.mockResolvedValueOnce(okResponse({ objective: [OBJECTIVE] }));

      const objectives = await ai.generateObjectives({ theme: 'X' });

      expect(objectives).toEqual([OBJECTIVE]);
    });

    test('sem objectives devolve lista vazia', async () => {
      fetch.mockResolvedValueOnce(okResponse({}));

      const objectives = await ai.generateObjectives({ theme: 'X' });

      expect(objectives).toEqual([]);
    });

    test('erro de rede e propagado', async () => {
      fetch.mockRejectedValueOnce(new Error('offline: rede indisponível no teste'));

      await expect(ai.generateObjectives({ theme: 'X' })).rejects.toThrow(
        'offline: rede indisponível no teste'
      );
    });
  });

  describe('generateLessonPlan', () => {
    test('sucesso devolve o shape plan', async () => {
      fetch.mockResolvedValueOnce(okResponse({ plan: { title: 'Plano X' } }));

      const plan = await ai.generateLessonPlan({ theme: 'X' });

      expect(plan).toEqual({ title: 'Plano X' });
      expect(fetch.mock.calls[0][0]).toBe('/api/ai/gemini/generate-lesson-plan');
    });

    test('sucesso devolve plan_data quando plan nao existe', async () => {
      fetch.mockResolvedValueOnce(okResponse({ plan_data: { title: 'Plano Y' } }));

      const plan = await ai.generateLessonPlan({ theme: 'Y' });

      expect(plan).toEqual({ title: 'Plano Y' });
    });

    test('sucesso devolve o payload quando nao ha chaves de plano', async () => {
      fetch.mockResolvedValueOnce(okResponse({ title: 'Plano Z' }));

      const plan = await ai.generateLessonPlan({ theme: 'Z' });

      expect(plan).toEqual({ title: 'Plano Z' });
    });
  });

  describe('generateMaterial', () => {
    test('sucesso devolve o shape material', async () => {
      fetch.mockResolvedValueOnce(okResponse({ material: { type: 'worksheet' } }));

      const material = await ai.generateMaterial({ type: 'worksheet' });

      expect(material).toEqual({ type: 'worksheet' });
      expect(fetch.mock.calls[0][0]).toBe('/api/ai/gemini/generate-material');
    });

    test('sucesso devolve o payload quando nao ha chave material', async () => {
      fetch.mockResolvedValueOnce(okResponse({ type: 'slides' }));

      const material = await ai.generateMaterial({ type: 'slides' });

      expect(material).toEqual({ type: 'slides' });
    });
  });

  describe('refineField', () => {
    test('sucesso devolve o payload integral', async () => {
      fetch.mockResolvedValueOnce(okResponse({ refined_value: 'Novo valor' }));

      const result = await ai.refineField({ current_value: 'antigo' });

      expect(result).toEqual({ refined_value: 'Novo valor' });
      expect(fetch.mock.calls[0][0]).toBe('/api/ai/gemini/refine-field');
    });
  });

  describe('uploadContext', () => {
    test('sucesso normaliza o shape do documento', async () => {
      fetch.mockResolvedValueOnce(
        okResponse({
          doc_id: 'doc-1',
          filename: 'plano.pdf',
          text: 'conteudo',
          pages: 3,
          tables_count: 2,
          markdown: '# plano',
        })
      );

      const result = await ai.uploadContext({});

      expect(result).toEqual({
        doc_id: 'doc-1',
        filename: 'plano.pdf',
        text: 'conteudo',
        pages: 3,
        tables_count: 2,
        markdown: '# plano',
      });
      expect(fetch.mock.calls[0][0]).toBe('/api/ai/upload-context');
      expect(fetch.mock.calls[0][1].method).toBe('POST');
    });

    test('sucesso aplica padroes quando o backend omite campos', async () => {
      fetch.mockResolvedValueOnce(okResponse({ doc_id: 'doc-2' }));

      const result = await ai.uploadContext({});

      expect(result).toEqual({
        doc_id: 'doc-2',
        filename: 'upload',
        text: '',
        pages: 1,
        tables_count: 0,
        markdown: '',
      });
    });

    test('erro de rede e propagado', async () => {
      fetch.mockRejectedValueOnce(new Error('offline: rede indisponível no teste'));

      await expect(ai.uploadContext({})).rejects.toThrow('offline: rede indisponível no teste');
    });
  });

  describe('tratamento de erro do servidor', () => {
    test('detail do servidor e propagado em todos os endpoints', async () => {
      fetch.mockResolvedValue(errorResponse(502, 'Bad Gateway', { detail: 'upstream indisponível' }));

      await expect(ai.generateObjectives({})).rejects.toThrow('upstream indisponível');
      await expect(ai.generateLessonPlan({})).rejects.toThrow('upstream indisponível');
      await expect(ai.generateMaterial({})).rejects.toThrow('upstream indisponível');
      await expect(ai.refineField({})).rejects.toThrow('upstream indisponível');
      await expect(ai.uploadContext({})).rejects.toThrow('upstream indisponível');
    });

    test('sem detail usa status e statusText em todos os endpoints', async () => {
      fetch.mockResolvedValue(errorResponse(500, 'Internal Server Error', {}));
      const expected = 'Falha 500: Internal Server Error';

      await expect(ai.generateObjectives({})).rejects.toThrow(expected);
      await expect(ai.generateLessonPlan({})).rejects.toThrow(expected);
      await expect(ai.generateMaterial({})).rejects.toThrow(expected);
      await expect(ai.refineField({})).rejects.toThrow(expected);
      await expect(ai.uploadContext({})).rejects.toThrow(expected);
    });

    test('corpo de erro invalido cai para status e statusText em todos os endpoints', async () => {
      fetch.mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        json: async () => {
          throw new Error('sem corpo');
        },
      });
      const expected = 'Falha 503: Service Unavailable';

      await expect(ai.generateObjectives({})).rejects.toThrow(expected);
      await expect(ai.generateLessonPlan({})).rejects.toThrow(expected);
      await expect(ai.generateMaterial({})).rejects.toThrow(expected);
      await expect(ai.refineField({})).rejects.toThrow(expected);
      await expect(ai.uploadContext({})).rejects.toThrow(expected);
    });
  });

  describe('selecao de provider', () => {
    test('padrao auto usa o endpoint gemini', async () => {
      fetch.mockResolvedValueOnce(okResponse({ objectives: [] }));

      await ai.generateObjectives({});

      expect(fetch.mock.calls[0][0]).toBe('/api/ai/gemini/generate-objectives');
    });

    test('preferredProvider groq usa o endpoint groq', async () => {
      const groqAi = new CloudAI({ preferredProvider: 'groq' });
      fetch.mockResolvedValueOnce(okResponse({ objectives: [] }));

      await groqAi.generateObjectives({});

      expect(fetch.mock.calls[0][0]).toBe('/api/ai/groq/generate-objectives');
    });

    test('preferredProvider ollama usa o endpoint ollama', async () => {
      const ollamaAi = new CloudAI({ preferredProvider: 'ollama' });
      fetch.mockResolvedValueOnce(okResponse({ material: {} }));

      await ollamaAi.generateMaterial({});

      expect(fetch.mock.calls[0][0]).toBe('/api/ai/ollama/generate-material');
    });
  });

  describe('setAuth', () => {
    test('com token envia Authorization bearer', async () => {
      ai.setAuth('jwt-token');
      fetch.mockResolvedValueOnce(okResponse({ objectives: [] }));

      await ai.generateObjectives({});

      expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer jwt-token');
    });

    test('sem token omite Authorization', async () => {
      ai.setAuth();
      fetch.mockResolvedValueOnce(okResponse({ objectives: [] }));

      await ai.generateObjectives({});

      expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
      expect(fetch.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
    });
  });
});
