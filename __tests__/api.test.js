// Tests for services/api.js
const fs = require('fs');
const path = require('path');

// Mock fetch
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ success: true })
  })
);

// Load the source file
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/services/api.js'),
  'utf8'
);

// Execute the source to define window globals
eval(sourceCode);

describe('api.js', () => {
  beforeEach(() => {
    fetch.mockClear();
  });

  describe('api object', () => {
    test('should be defined', () => {
      expect(window.api).toBeDefined();
      expect(typeof window.api).toBe('object');
    });

    test('should have generateObjectives method', () => {
      expect(typeof window.api.generateObjectives).toBe('function');
    });

    test('should have generateLessonPlan method', () => {
      expect(typeof window.api.generateLessonPlan).toBe('function');
    });

    test('should have generateMaterial method', () => {
      expect(typeof window.api.generateMaterial).toBe('function');
    });

    test('should have uploadContext method', () => {
      expect(typeof window.api.uploadContext).toBe('function');
    });

    test('should have refineField method', () => {
      expect(typeof window.api.refineField).toBe('function');
    });

    test('should have getOllamaDiagnostic method', () => {
      expect(typeof window.api.getOllamaDiagnostic).toBe('function');
    });
  });

  describe('api.generateObjectives', () => {
    test('should call fetch with correct endpoint', async () => {
      const params = {
        skill_codes: ['EF01CI01'],
        theme: 'Teste',
        target_grade: '1º ano',
        subject: 'Ciências'
      };

      await window.api.generateObjectives(params);

      expect(fetch).toHaveBeenCalledWith(
        '/api/ai/generate-objectives',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        })
      );
    });
  });

  describe('api.generateLessonPlan', () => {
    test('should call fetch with correct endpoint', async () => {
      const params = {
        skill_codes: ['EF01CI01'],
        target_grade: '1º ano',
        duration: '50 minutos',
        methodology: 'problem-based'
      };

      await window.api.generateLessonPlan(params);

      expect(fetch).toHaveBeenCalledWith(
        '/api/ai/generate-lesson-plan',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        })
      );
    });
  });

  describe('api.getOllamaDiagnostic', () => {
    test('should call fetch with correct endpoint', async () => {
      await window.api.getOllamaDiagnostic();

      expect(fetch).toHaveBeenCalledWith('/api/ai/ollama-diagnostic');
    });
  });

  describe('api.fetchSkillsFromAPI (normalizacao results/items)', () => {
    const payloadResults = {
      results: [
        { codigo: 'EF01CI01', semantic_score: 0.85 },
        { codigo: 'EF01CI02', semantic_score: 0.5, semanticMatch: 42 }
      ],
      total_results: 2,
      total_pages: 1
    };

    test('normaliza {results} em items com semanticMatch calculado', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(payloadResults)
      });

      const out = await window.api.fetchSkillsFromAPI(
        new URLSearchParams({ q: 'agua' })
      );

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/skills?')
      );
      expect(out.items).toHaveLength(2);
      expect(out.items[0].semanticMatch).toBe(85);
      expect(out.items[1].semanticMatch).toBe(42);
      expect(out.total).toBe(2);
      expect(out.total_pages).toBe(1);
    });

    test('normaliza {items} garantindo semanticMatch', async () => {
      const payload = {
        items: [{ codigo: 'EF02MA01', semantic_score: 0.7 }],
        total: 1,
        total_pages: 1
      };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(payload)
      });

      const out = await window.api.fetchSkillsFromAPI(
        new URLSearchParams({ componente: 'Matemática' })
      );

      expect(out.items[0].semanticMatch).toBe(70);
    });

    test('resposta !ok lanca erro (sem retry quando params e URLSearchParams)', async () => {
      fetch.mockResolvedValueOnce({ ok: false, status: 500 });
      await expect(
        window.api.fetchSkillsFromAPI(new URLSearchParams({ q: 'x' }))
      ).rejects.toThrow('Fetch skills failed: 500');
    });
  });

  describe('api.generateMaterial / api.refineField shape', () => {
    test('generateMaterial POST /api/ai/generate-material e retorna json', async () => {
      const body = { material: 'texto', plano: {} };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(body)
      });

      const out = await window.api.generateMaterial({ tema: 'Agua' });

      expect(fetch).toHaveBeenCalledWith(
        '/api/ai/generate-material',
        expect.objectContaining({ method: 'POST' })
      );
      expect(out).toEqual(body);
    });

    test('refineField POST /api/ai/refine-field e retorna json', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ refined: 'ok' })
      });

      const out = await window.api.refineField({ field: 'visao_geral', value: 'x' });

      expect(fetch).toHaveBeenCalledWith(
        '/api/ai/refine-field',
        expect.objectContaining({ method: 'POST' })
      );
      expect(out).toEqual({ refined: 'ok' });
    });

    test('generateMaterial !ok lanca erro com status', async () => {
      fetch.mockResolvedValueOnce({ ok: false, status: 422 });
      await expect(window.api.generateMaterial({})).rejects.toThrow(
        'Generate material failed: 422'
      );
    });
  });

  describe('api.exportDocx', () => {
    test('ok retorna blob (fallback .doc vive em exports.js, nao aqui)', async () => {
      const blob = new Blob(['docx']);
      fetch.mockResolvedValueOnce({ ok: true, blob: () => Promise.resolve(blob) });

      const out = await window.api.exportDocx({ tema: 'Agua' });

      expect(fetch).toHaveBeenCalledWith(
        '/api/export/docx',
        expect.objectContaining({ method: 'POST' })
      );
      expect(out).toBe(blob);
    });

    test('!ok lanca erro (sem fallback interno)', async () => {
      fetch.mockResolvedValueOnce({ ok: false, status: 500 });
      await expect(window.api.exportDocx({})).rejects.toThrow(
        'Export docx failed: 500'
      );
    });
  });

  describe('EduAuth / 401 dispara evento eduplan:unauthorized', () => {
    test('generateMaterial com 401 dispara evento', async () => {
      const handler = jest.fn();
      window.addEventListener('eduplan:unauthorized', handler);
      fetch.mockResolvedValueOnce({ ok: false, status: 401 });

      await expect(window.api.generateMaterial({})).rejects.toThrow();
      expect(handler).toHaveBeenCalledTimes(1);
      window.removeEventListener('eduplan:unauthorized', handler);
    });

    test('exportDocx com 401 dispara evento', async () => {
      const handler = jest.fn();
      window.addEventListener('eduplan:unauthorized', handler);
      fetch.mockResolvedValueOnce({ ok: false, status: 401 });

      await expect(window.api.exportDocx({})).rejects.toThrow();
      expect(handler).toHaveBeenCalledTimes(1);
      window.removeEventListener('eduplan:unauthorized', handler);
    });

    test('resposta 200 nao dispara evento', async () => {
      const handler = jest.fn();
      window.addEventListener('eduplan:unauthorized', handler);
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ok: true })
      });

      await window.api.generateObjectives({ theme: 'x' });
      expect(handler).not.toHaveBeenCalled();
      window.removeEventListener('eduplan:unauthorized', handler);
    });
  });
});
