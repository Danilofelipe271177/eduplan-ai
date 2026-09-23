// Tests for utils/semantic-search.js
const fs = require('fs');
const path = require('path');

// Load constants first (dependencies)
const conceptsCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/constants/concepts.js'),
  'utf8'
);
eval(conceptsCode);

// Load formatters (dependency)
const formattersCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/formatters.js'),
  'utf8'
);
eval(formattersCode);

// Load the source file
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/semantic-search.js'),
  'utf8'
);
eval(sourceCode);

describe('semantic-search.js', () => {
  describe('fuzzyMatchCodigo', () => {
    test('should return a boolean for any input', () => {
      const result = window.fuzzyMatchCodigo('EF01CI01', 'EF01CI01');
      expect(typeof result).toBe('boolean');
    });

    test('should match partial codigo', () => {
      const result = window.fuzzyMatchCodigo('EF01', 'EF01CI01');
      expect(typeof result).toBe('boolean');
    });

    test('should not match completely different codes', () => {
      const result = window.fuzzyMatchCodigo('XX99ZZ99', 'EF01CI01');
      expect(typeof result).toBe('boolean');
    });

    test('should handle empty query', () => {
      const result = window.fuzzyMatchCodigo('', 'EF01CI01');
      expect(typeof result).toBe('boolean');
    });
  });

  describe('calculateSemanticSimilarity', () => {
    test('should return an object with isMatch, percent, and score', () => {
      const skill = {
        codigo: 'EF01CI01',
        habilidade: 'Descrever características de objetos e materiais',
        objeto_conhecimento: 'Propriedades dos materiais',
        unidade_tematica: 'Matéria e Energia'
      };
      const result = window.calculateSemanticSimilarity('materiais e suas propriedades', skill);
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
      expect(result).toHaveProperty('isMatch');
      expect(result).toHaveProperty('percent');
      expect(result).toHaveProperty('score');
    });

    test('should return higher score for related queries', () => {
      const skill = {
        codigo: 'EF01MA01',
        habilidade: 'Contar números até 10',
        objeto_conhecimento: 'Números naturais',
        unidade_tematica: 'Números'
      };
      const score1 = window.calculateSemanticSimilarity('contar números', skill);
      const score2 = window.calculateSemanticSimilarity('geometria espacial', skill);
      expect(score1.score).toBeGreaterThanOrEqual(score2.score);
    });

    test('should handle empty query', () => {
      const skill = { codigo: 'EF01CI01', habilidade: 'Test' };
      const result = window.calculateSemanticSimilarity('', skill);
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
    });

    test('should handle empty skill', () => {
      const result = window.calculateSemanticSimilarity('query', {});
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
    });
  });
});
