// Tests for utils/formatters.js
const fs = require('fs');
const path = require('path');

// Load constants first (dependencies)
const presetsCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/constants/presets.js'),
  'utf8'
);
eval(presetsCode);

// Load the source file
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/formatters.js'),
  'utf8'
);
eval(sourceCode);

describe('formatters.js', () => {
  describe('formatGradeLabel', () => {
    test('should return a string for any skill', () => {
      const skill = { codigo: 'EF01CI01', habilidade: 'Descrever características' };
      const result = window.formatGradeLabel(skill);
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    test('should handle empty skill', () => {
      const skill = {};
      const result = window.formatGradeLabel(skill);
      expect(typeof result).toBe('string');
    });
  });

  describe('cleanAndFormatSkillText', () => {
    test('should return a value for text input', () => {
      const text = '  Texto com espaços  ';
      const result = window.cleanAndFormatSkillText(text);
      expect(result).toBeDefined();
    });

    test('should handle empty string', () => {
      const result = window.cleanAndFormatSkillText('');
      expect(result).toBeDefined();
    });

    test('should handle null/undefined', () => {
      const result = window.cleanAndFormatSkillText(null);
      expect(result).toBeDefined();
    });
  });

  describe('getDurationInfo', () => {
    test('should return duration info for valid minutes', () => {
      const result = window.getDurationInfo(50);
      expect(result).toBeDefined();
    });

    test('should handle unknown duration', () => {
      const result = window.getDurationInfo(999);
      expect(result).toBeDefined();
    });
  });

  describe('getMethodologyInfo', () => {
    test('should return methodology info for valid id', () => {
      const result = window.getMethodologyInfo('problem-based');
      expect(result).toBeDefined();
    });

    test('should handle unknown methodology', () => {
      const result = window.getMethodologyInfo('unknown-method');
      expect(result).toBeDefined();
    });
  });

  describe('getSubjectColors', () => {
    test('should return color object for a subject', () => {
      const result = window.getSubjectColors('Matemática');
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
    });

    test('should handle unknown subject', () => {
      const result = window.getSubjectColors('Disciplina Desconhecida');
      expect(result).toBeDefined();
    });
  });

  describe('normalizeSemanticText', () => {
    test('should normalize text to lowercase', () => {
      const result = window.normalizeSemanticText('Matemática Básica');
      expect(typeof result).toBe('string');
      expect(result).not.toMatch(/[A-Z]/);
    });

    test('should handle empty string', () => {
      const result = window.normalizeSemanticText('');
      expect(result).toBe('');
    });
  });
});
