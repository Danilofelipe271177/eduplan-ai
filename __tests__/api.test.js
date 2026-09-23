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
});
