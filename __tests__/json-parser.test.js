// Tests for utils/json-parser.js
const fs = require('fs');
const path = require('path');

// Load the source file
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/json-parser.js'),
  'utf8'
);
eval(sourceCode);

describe('json-parser.js', () => {
  describe('parseJsonFromAi', () => {
    test('should parse valid JSON string', () => {
      const validJson = '{"title": "Test", "items": [1, 2, 3]}';
      const result = window.parseJsonFromAi(validJson);
      expect(result).toEqual({ title: 'Test', items: [1, 2, 3] });
    });

    test('should parse JSON wrapped in markdown code block', () => {
      const wrappedJson = '```json\n{"title": "Test"}\n```';
      const result = window.parseJsonFromAi(wrappedJson);
      expect(result).toEqual({ title: 'Test' });
    });

    test('should parse JSON wrapped in plain code block', () => {
      const wrappedJson = '```\n{"title": "Test"}\n```';
      const result = window.parseJsonFromAi(wrappedJson);
      expect(result).toEqual({ title: 'Test' });
    });

    test('should extract JSON from text with surrounding content', () => {
      const text = 'Here is the result:\n{"title": "Test"}\nEnd of response';
      const result = window.parseJsonFromAi(text);
      expect(result).toEqual({ title: 'Test' });
    });

    test('should throw error for empty input', () => {
      expect(() => window.parseJsonFromAi('')).toThrow();
    });

    test('should throw error for null input', () => {
      expect(() => window.parseJsonFromAi(null)).toThrow();
    });

    test('should throw error for invalid JSON', () => {
      expect(() => window.parseJsonFromAi('not json at all')).toThrow();
    });

    test('should handle nested JSON objects', () => {
      const nested = '{"level1": {"level2": {"level3": "value"}}}';
      const result = window.parseJsonFromAi(nested);
      expect(result).toEqual({ level1: { level2: { level3: 'value' } } });
    });

    test('should handle JSON with special characters', () => {
      const special = '{"text": "Acentos: áéíóú çãõ"}';
      const result = window.parseJsonFromAi(special);
      expect(result).toEqual({ text: 'Acentos: áéíóú çãõ' });
    });

    test('should handle JSON with escaped quotes', () => {
      const escaped = '{"text": "He said \\"hello\\""}';
      const result = window.parseJsonFromAi(escaped);
      expect(result).toEqual({ text: 'He said "hello"' });
    });
  });
});
