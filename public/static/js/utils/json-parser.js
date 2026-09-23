window.parseJsonFromAi = function parseJsonFromAi(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Texto vazio retornado pela IA.');
  }

  let text = rawText.trim();

  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    text = codeBlockMatch[1].trim();
  }

  try {
    return JSON.parse(text);
  } catch (e1) {
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const jsonCandidate = text.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(jsonCandidate);
      } catch (e2) {
        const sanitized = jsonCandidate
          .replace(/,\s*([\}\]])/g, '$1')
          .replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
        try {
          return JSON.parse(sanitized);
        } catch (e3) {
          // continuar
        }
      }
    }

    const firstBracket = text.indexOf('[');
    const lastBracket = text.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const jsonCandidate = text.slice(firstBracket, lastBracket + 1);
      try {
        return JSON.parse(jsonCandidate);
      } catch (e4) {
        const sanitized = jsonCandidate
          .replace(/,\s*([\}\]])/g, '$1')
          .replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
        try {
          return JSON.parse(sanitized);
        } catch (e5) {
          // continuar
        }
      }
    }

    throw new Error(`Não foi possível interpretar o JSON gerado pela IA: ${e1.message}`);
  }
};
