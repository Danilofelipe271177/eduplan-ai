window.fuzzyMatchCodigo = function fuzzyMatchCodigo(query, code) {
  if (!query || !code) return false;
  const q = window.normalizeSemanticText(query);
  const c = window.normalizeSemanticText(code);
  if (!q || !c) return false;

  if (q === c) return true;
  if (c.includes(q) || q.includes(c)) return true;
  if (q.length >= 4 && c.startsWith(q)) return true;

  for (const qv of window.charVariations(q)) {
    if (c.includes(qv) || qv.includes(c)) return true;
  }

  const qNums = q.replace(/[a-z]/g, '');
  const cNums = c.replace(/[a-z]/g, '');
  if (qNums && cNums && qNums === cNums) {
    const qPrefix = q.replace(/[0-9]/g, '');
    const cPrefix = c.replace(/[0-9]/g, '');
    if (cPrefix.startsWith(qPrefix) || qPrefix.startsWith(cPrefix)) return true;
  }

  const lenDiff = Math.abs(q.length - c.length);
  if (lenDiff <= 3 && q.length >= 4) {
    const minLen = Math.min(q.length, c.length);
    if (minLen >= 4) {
      const prefixLen = Math.min(3, minLen);
      let prefixOk = true;
      for (let i = 0; i < prefixLen; i++) {
        if (q[i] !== c[i]) { prefixOk = false; break; }
      }
      if (prefixOk) {
        let mismatches = lenDiff;
        const maxCheck = Math.max(q.length, c.length);
        for (let i = prefixLen; i < maxCheck; i++) {
          if (q[i % q.length] !== c[i % c.length]) {
            mismatches++;
            if (mismatches > 2) break;
          }
        }
        if (mismatches <= 2) return true;
      }
    }
  }

  return false;
};

window.calculateSemanticSimilarity = function calculateSemanticSimilarity(rawQuery, skill) {
  if (!rawQuery || !skill) return { score: 0, percent: 0, isMatch: false };
  const query = window.normalizeSemanticText(rawQuery);
  if (!query) return { score: 0, percent: 0, isMatch: false };

  const codigo = window.normalizeSemanticText(skill.codigo || '');
  if (codigo && window.fuzzyMatchCodigo(query, skill.codigo || '')) {
    return { score: 0.99, percent: 99, isMatch: true };
  }

  const queryTerms = query.split(' ').filter(t => t.length > 1 && !window.STOPWORDS_PT_SET.has(t));
  if (queryTerms.length === 0) {
    const isCodePartial = codigo.includes(query);
    return { score: isCodePartial ? 0.95 : 0, percent: isCodePartial ? 95 : 0, isMatch: isCodePartial };
  }

  const expandedConcepts = new Set(queryTerms);
  for (const [concept, syns] of Object.entries(window.PEDAGOGICAL_CONCEPT_GRAPH)) {
    const normConcept = window.normalizeSemanticText(concept);
    const conceptTerms = normConcept.split(' ');
    const isConceptMatch = conceptTerms.some(t => queryTerms.includes(t)) || query.includes(normConcept);
    if (isConceptMatch) {
      syns.forEach(s => {
        const normSyn = window.normalizeSemanticText(s);
        normSyn.split(' ').forEach(st => {
          if (st.length > 2 && !window.STOPWORDS_PT_SET.has(st)) expandedConcepts.add(st);
        });
      });
    }
  }

  const habText = window.normalizeSemanticText(skill.habilidade || '');
  const objText = window.normalizeSemanticText(skill.objeto_conhecimento || '');
  const undText = window.normalizeSemanticText(skill.unidade_tematica || '');
  const cmpText = window.normalizeSemanticText(skill.componente || '');
  const eixText = window.normalizeSemanticText(skill.eixo || '');
  const camText = window.normalizeSemanticText(skill.campo_experiencia || '');

  const fullText = `${codigo} ${habText} ${objText} ${undText} ${cmpText} ${eixText} ${camText}`;

  let rawHits = 0;
  let exactPhraseBonus = 0;
  if (query.length > 3 && fullText.includes(query)) {
    exactPhraseBonus = 0.25;
  }

  for (const term of queryTerms) {
    if (fullText.includes(term)) {
      rawHits++;
    }
  }
  const rawRatio = rawHits / queryTerms.length;

  if (rawHits === 0 && exactPhraseBonus === 0) {
    let expHits = 0;
    const expList = Array.from(expandedConcepts);
    for (const exp of expList) {
      if (fullText.includes(exp)) expHits++;
    }
    if (expHits === 0) {
      return { score: 0, percent: 0, isMatch: false };
    }
    const expRatio = expHits / Math.max(expList.length, 1);
    const softScore = Math.min(0.85, 0.65 + expRatio * 0.25);
    return { score: softScore, percent: Math.round(softScore * 100), isMatch: true };
  }

  let fieldBonus = 0;
  if (queryTerms.some(t => habText.includes(t))) fieldBonus += 0.15;
  if (queryTerms.some(t => objText.includes(t))) fieldBonus += 0.12;
  if (queryTerms.some(t => undText.includes(t))) fieldBonus += 0.08;
  if (queryTerms.some(t => cmpText.includes(t))) fieldBonus += 0.05;

  let expHits = 0;
  const expList = Array.from(expandedConcepts);
  for (const exp of expList) {
    if (fullText.includes(exp)) expHits++;
  }
  const expRatio = expHits / Math.max(expList.length, 1);

  const rawScore = (rawRatio * 0.50) + exactPhraseBonus + fieldBonus + (expRatio * 0.15);
  let finalPercent = Math.round(Math.min(0.98, Math.max(0.68, 0.68 + (rawScore * 0.30))) * 100);
  if (rawRatio === 1.0 && (exactPhraseBonus > 0 || fieldBonus > 0.20)) {
    finalPercent = Math.min(99, Math.max(92, finalPercent + 4));
  }

  return {
    score: finalPercent / 100,
    percent: finalPercent,
    isMatch: true
  };
};
