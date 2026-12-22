// Busca semântica local do Explorador Curricular.
//
// Alinhada à API /api/semantic-search (app/routes/curriculum.py): score
// honesto sem piso artificial, expansão só quando a consulta é o conceito
// (frase) do grafo pedagógico e limiar de corte que mantém os totais em
// dezenas. A versão anterior dava 99% para vizinhos de código, 65-85% para
// qualquer acerto de sinônimo solto e casava por substring ("bolo" dentro
// de "símbolos"), o que inflava os resultados para centenas/milhares.

window.SEMANTIC_RESULT_LIMIT = 120;
window.SEMANTIC_MATCH_THRESHOLD = 0.45;

// Tokens de expansão genéricos demais para, sozinhos, trazerem um item.
const SEMANTIC_GENERIC_EXPANSION = new Set([
  'dados', 'etica', 'logica', 'codigo', 'modelos', 'modelo', 'consumo',
  'sociedade', 'reconhecimento', 'caracteristicas', 'organismos',
  'reproducao', 'dialogo', 'conclusao', 'opiniao', 'discurso', 'cultura',
  'digital', 'sociais', 'natural', 'naturais', 'global', 'critica',
  'critico', 'leitura', 'problemas', 'resolucao', 'espacial', 'area',
]);

function semanticStem(token) {
  let t = token;
  if (t.length > 4 && t.endsWith('oes')) t = t.slice(0, -3) + 'ao';
  else if (t.length > 4 && t.endsWith('aes')) t = t.slice(0, -3) + 'ao';
  if (t.length > 3 && t.endsWith('s')) t = t.slice(0, -1);
  return t;
}

function semanticTokens(text) {
  return window.normalizeSemanticText(text || '')
    .split(' ')
    .filter(t => t.length > 1 && !window.STOPWORDS_PT_SET.has(t))
    .map(semanticStem);
}

// Qualidade do casamento de um termo da consulta num campo: palavra
// inteira (após stemming leve) vale 1; prefixo longo compartilhado
// (sustentabilidade x sustentavel, climatica x clima) vale menos.
// Substring no meio da palavra nunca casa.
function semanticTermQuality(term, fieldTokens) {
  let best = 0;
  for (const ft of fieldTokens) {
    if (ft === term) return 1;
    const minLen = Math.min(ft.length, term.length);
    if (minLen >= 5 && (ft.startsWith(term) || term.startsWith(ft))) {
      best = Math.max(best, 0.8);
    }
  }
  return best;
}

function semanticPhraseIn(phraseTokens, fieldTokens) {
  if (phraseTokens.length < 2 || fieldTokens.length < phraseTokens.length) return false;
  for (let i = 0; i <= fieldTokens.length - phraseTokens.length; i++) {
    let ok = true;
    for (let j = 0; j < phraseTokens.length; j++) {
      if (semanticTermQuality(phraseTokens[j], [fieldTokens[i + j]]) === 0) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

// Consulta em formato de código: token único alfanumérico com letras e
// dígitos (EF01CI02, EM13CNT206, RNCNBIO005, EF03CO10RN...).
window.isSemanticCodeQuery = function isSemanticCodeQuery(rawQuery) {
  const q = String(rawQuery || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return q.length >= 5 && /[A-Z]/.test(q) && /[0-9]/.test(q) && !/\s/.test(String(rawQuery || '').trim());
};

function semanticCodeKey(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// Código exato, variante direta (EF01CI02-1ANO) ou prefixo digitado.
// Sem fuzzy para vizinhos: EF01CI02 não traz EF01CI01.
window.fuzzyMatchCodigo = function fuzzyMatchCodigo(query, code) {
  if (!window.isSemanticCodeQuery(query) || !code) return false;
  const q = semanticCodeKey(query);
  const c = semanticCodeKey(code);
  if (!q || !c) return false;
  const variants = window.charVariations(q.toLowerCase()).map(v => v.toUpperCase());
  return variants.some(v => c === v || c.startsWith(v));
};

// Tokens normalizados por habilidade, cacheados: a busca roda a cada
// tecla sobre o catálogo inteiro e renormalizar tudo custava ~300ms.
const semanticFieldsCache = new WeakMap();
function semanticSkillFields(skill) {
  let fields = semanticFieldsCache.get(skill);
  if (!fields) {
    fields = [
      { tokens: semanticTokens(skill.habilidade), weight: 1 },
      { tokens: semanticTokens(skill.objeto_conhecimento), weight: 0.9 },
      { tokens: semanticTokens(skill.unidade_tematica), weight: 0.75 },
      { tokens: semanticTokens(skill.eixo), weight: 0.75 },
      { tokens: semanticTokens(skill.campo_experiencia), weight: 0.6 },
      { tokens: semanticTokens(skill.componente), weight: 0.45 },
      { tokens: semanticTokens(skill.area), weight: 0.45 },
    ];
    semanticFieldsCache.set(skill, fields);
  }
  return fields;
}

window.calculateSemanticSimilarity = function calculateSemanticSimilarity(rawQuery, skill) {
  if (!rawQuery || !skill) return { score: 0, percent: 0, isMatch: false };
  const query = window.normalizeSemanticText(rawQuery);
  if (!query) return { score: 0, percent: 0, isMatch: false };

  // 1) Busca por código: restrita ao exato/variantes/prefixo.
  if (window.isSemanticCodeQuery(rawQuery)) {
    const q = semanticCodeKey(rawQuery);
    const c = semanticCodeKey(skill.codigo || '');
    const variants = window.charVariations(q.toLowerCase()).map(v => v.toUpperCase());
    for (const v of variants) {
      if (c === v) return { score: 1, percent: 100, isMatch: true, matchType: 'exact_code' };
    }
    for (const v of variants) {
      // Variante direta: mesmo código-base com sufixo (-1ANO, RN...).
      if (c.startsWith(v) && c.length > v.length) {
        const extra = c.length - v.length;
        const score = extra <= 4 ? 0.96 : 0.9;
        return { score, percent: Math.round(score * 100), isMatch: true, matchType: 'partial_code' };
      }
    }
    return { score: 0, percent: 0, isMatch: false };
  }

  const queryTerms = semanticTokens(rawQuery);
  if (queryTerms.length === 0) return { score: 0, percent: 0, isMatch: false };

  const fields = semanticSkillFields(skill);
  const allTokens = fields.filter(f => f.weight >= 0.6).flatMap(f => f.tokens);

  // 2) Expansão só quando a consulta é o conceito (frase inteira ou
  //    termo único igual à chave), nunca por palavra solta do conceito.
  const synonyms = [];
  for (const [concept, syns] of Object.entries(window.PEDAGOGICAL_CONCEPT_GRAPH || {})) {
    const conceptTokens = semanticTokens(concept);
    const isConcept = conceptTokens.length === queryTerms.length
      && conceptTokens.every((t, i) => t === queryTerms[i]);
    if (isConcept) syns.forEach(s => synonyms.push(semanticTokens(s)));
  }

  // 3) Casamento direto dos termos da consulta.
  let matchedWeight = 0;
  let bestFieldWeight = 0;
  for (const term of queryTerms) {
    let quality = 0;
    for (const field of fields) {
      const q = semanticTermQuality(term, field.tokens);
      if (q > 0) {
        quality = Math.max(quality, q);
        bestFieldWeight = Math.max(bestFieldWeight, field.weight * q);
      }
    }
    matchedWeight += quality;
  }
  const coverage = matchedWeight / queryTerms.length;
  const phraseHit = queryTerms.length > 1
    && fields.some(f => f.weight >= 0.75 && semanticPhraseIn(queryTerms, f.tokens));

  // 4) Sinônimos: frase sinônima inteira ou tokens fortes distintos.
  let synonymPhraseHit = false;
  const synonymTokenHits = new Set();
  for (const synTokens of synonyms) {
    if (synTokens.length > 1 && fields.some(f => semanticPhraseIn(synTokens, f.tokens))) {
      synonymPhraseHit = true;
    }
    // Token solto só conta vindo de sinônimo de palavra única: quebrar
    // "meio ambiente"/"energia limpa" em tokens traria centenas de itens
    // por "ambiente"/"energia" isolados.
    if (synTokens.length === 1) {
      const st = synTokens[0];
      if (st.length >= 5 && !SEMANTIC_GENERIC_EXPANSION.has(st)
        && semanticTermQuality(st, allTokens) > 0) {
        synonymTokenHits.add(st);
      }
    }
  }
  const expansionBonus = Math.min(0.1,
    (synonymPhraseHit ? 0.06 : 0) + synonymTokenHits.size * 0.02);

  let score = 0;
  if (phraseHit) {
    score = 0.86 + expansionBonus;
  } else if (coverage >= 0.99) {
    // Todos os termos presentes (frase quebrada ou termo único forte).
    score = 0.62 + bestFieldWeight * 0.18 + expansionBonus;
  } else if (coverage >= 0.5 && queryTerms.length > 1) {
    // Parte dos termos: só entra se a expansão confirmar o conceito.
    // É o que barra "mudanças de direção" em "mudanças climáticas".
    score = synonymPhraseHit || synonymTokenHits.size >= 2
      ? 0.46 + expansionBonus
      : coverage * 0.5;
  } else if (synonymPhraseHit) {
    score = 0.6;
  } else if (synonymTokenHits.size >= 3) {
    score = 0.56;
  } else if (synonymTokenHits.size === 2) {
    score = 0.5;
  }
  // Um único sinônimo solto não basta: era a maior fonte de inflação.

  score = Math.min(0.97, Math.round(score * 10000) / 10000);
  return {
    score,
    percent: Math.round(score * 100),
    isMatch: score >= window.SEMANTIC_MATCH_THRESHOLD,
    matchType: 'semantic',
  };
};
