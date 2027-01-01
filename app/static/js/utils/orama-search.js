// Busca híbrida do Explorador Curricular — Orama (BM25 + stemming PT)
// fundido com o grafo de conceitos pedagógicos e as regras honestas da
// busca anterior (semantic-search.js, PR #16):
//   - código exato/prefixo continua restrito e em 1º, sem vizinhos;
//   - piso de cobertura: termo fora do domínio retorna zero
//     ("receita de bolo de chocolate" → 0, sem fallback por substring);
//   - expansão só quando a consulta é o conceito do grafo, e acerto só
//     por expansão nunca passa na frente de acerto direto forte;
//   - teto de resultados em dezenas (SEMANTIC_RESULT_LIMIT).
//
// O Orama é vendorizado (js/vendor/orama.bundle.js, Apache-2.0, sem CDN)
// e carregado sob demanda na primeira busca: não pesa no carregamento
// inicial. Se o bundle não carregar, cai para o motor anterior
// (calculateSemanticSimilarity) — a busca nunca quebra por causa dele.
//
// API: window.searchSkillsHybrid(query, catalogo, permitidos)
//   catalogo   — array completo (índice é construído uma vez por array)
//   permitidos — subconjunto já filtrado (etapa/disciplina/origem);
//                omitido = catálogo inteiro
// Retorna Promise de [{ item, score, percent }] ordenado, já no teto.
(function () {
  'use strict';

  var VENDOR_SRC = './static/js/vendor/orama.bundle.js?v=1.0';
  var vendorPromise = null;
  var indexCache = new WeakMap(); // catalogo -> Promise<{db, byCode}>

  // Palavras de contexto escolar que não são tema: entram na consulta
  // longa de plano ("fotossíntese e cadeia alimentar 4º ano ciências")
  // e, se contarem na cobertura, derrubam o casamento. Componente vira
  // termo suave (ajuda o BM25, não conta na cobertura).
  var CONTEXT_TOKENS = new Set([
    'ano', 'anos', 'serie', 'turma', 'aula', 'plano', 'ensino',
    'fundamental', 'medio', 'infantil', 'educacao',
  ]);
  var COMPONENT_TOKENS = new Set([
    'ciencias', 'matematica', 'portugues', 'historia', 'geografia',
    'arte', 'artes', 'ingles', 'computacao', 'religiao',
  ]);

  function loadVendor() {
    if (window.__Orama) return Promise.resolve(window.__Orama);
    if (vendorPromise) return vendorPromise;
    vendorPromise = new Promise(function (resolve, reject) {
      if (typeof document === 'undefined') {
        reject(new Error('sem DOM para carregar o Orama'));
        return;
      }
      var script = document.createElement('script');
      script.src = VENDOR_SRC;
      script.onload = function () {
        if (window.__Orama) resolve(window.__Orama);
        else reject(new Error('bundle do Orama sem __Orama'));
      };
      script.onerror = function () { reject(new Error('falha ao carregar o Orama')); };
      document.head.appendChild(script);
    });
    // Falha não fica cacheada: próxima busca tenta de novo.
    vendorPromise.catch(function () { vendorPromise = null; });
    return vendorPromise;
  }

  function docFields(skill) {
    return {
      codigo: skill.codigo || '',
      habilidade: skill.habilidade || '',
      objeto: skill.objeto_conhecimento || '',
      unidade: skill.unidade_tematica || '',
      campo: skill.campo_experiencia || '',
      componente: skill.componente || '',
    };
  }

  function buildIndex(catalogo) {
    var cached = indexCache.get(catalogo);
    if (cached) return cached;
    var promise = loadVendor().then(function (Orama) {
      return Promise.resolve(Orama.create({
        schema: {
          codigo: 'string', habilidade: 'string', objeto: 'string',
          unidade: 'string', campo: 'string', componente: 'string',
        },
        components: {
          tokenizer: { language: 'portuguese', stemming: true, stemmer: Orama.stemmerPt },
        },
      })).then(function (db) {
        return Promise.resolve(Orama.insertMultiple(db, catalogo.map(docFields))).then(function () {
        var byCode = new Map();
        catalogo.forEach(function (item) { byCode.set(item.codigo, item); });
          return { Orama: Orama, db: db, byCode: byCode };
        });
      });
    });
    indexCache.set(catalogo, promise);
    promise.catch(function () { indexCache.delete(catalogo); });
    return promise;
  }

  // Termos da consulta: normalizados, sem stopwords/contexto; componente
  // separado como termo suave. Números soltos (4º) saem.
  function queryTerms(rawQuery) {
    var tokens = window.normalizeSemanticText(rawQuery || '').split(' ')
      .filter(function (t) { return t.length > 1 && !/^\d+$/.test(t); })
      .filter(function (t) { return !window.STOPWORDS_PT_SET.has(t); })
      .filter(function (t) { return !CONTEXT_TOKENS.has(t); });
    var soft = tokens.filter(function (t) { return COMPONENT_TOKENS.has(t); });
    var strong = tokens.filter(function (t) { return !COMPONENT_TOKENS.has(t); });
    return { strong: strong, soft: soft };
  }

  // Sinônimos do grafo só quando a consulta é o conceito (mesma regra da
  // busca anterior): frase inteira igual à chave.
  function conceptSynonyms(strongTokens) {
    var synonyms = [];
    var graph = window.PEDAGOGICAL_CONCEPT_GRAPH || {};
    Object.keys(graph).forEach(function (concept) {
      var conceptTokens = window.normalizeSemanticText(concept).split(' ')
        .filter(function (t) { return t.length > 1 && !window.STOPWORDS_PT_SET.has(t); });
      var isConcept = conceptTokens.length === strongTokens.length
        && conceptTokens.every(function (t, i) { return t === strongTokens[i]; });
      if (isConcept) graph[concept].forEach(function (s) { synonyms.push(s); });
    });
    return synonyms;
  }

  var stemCache = new Map();
  function stem(Orama, token) {
    var cached = stemCache.get(token);
    if (cached === undefined) {
      cached = Orama.stemmerPt(token);
      stemCache.set(token, cached);
    }
    return cached;
  }

  // Stems dos campos fortes do documento, cacheados por item.
  var docStemsCache = new WeakMap();
  var dfCache = new WeakMap(); // catalogo -> Map stem -> nº de documentos

  // Frequência documental dos stems do catálogo (para cobertura
  // ponderada por IDF em consultas longas): termo genérico ("texto",
  // "leitura") pesa pouco; termo raro ("fotossíntese") pesa muito.
  function documentFrequency(Orama, catalogo) {
    var cached = dfCache.get(catalogo);
    if (cached) return cached;
    var df = new Map();
    catalogo.forEach(function (item) {
      docStems(Orama, item).forEach(function (st) {
        df.set(st, (df.get(st) || 0) + 1);
      });
    });
    dfCache.set(catalogo, df);
    return df;
  }
  function docStems(Orama, item) {
    var cached = docStemsCache.get(item);
    if (cached) return cached;
    var text = [item.habilidade, item.objeto_conhecimento,
      item.unidade_tematica, item.campo_experiencia].join(' ');
    var stems = new Set();
    window.normalizeSemanticText(text).split(' ').forEach(function (t) {
      if (t.length > 1) stems.add(stem(Orama, t));
    });
    docStemsCache.set(item, stems);
    return stems;
  }

  // Cobertura: fração dos termos fortes cujo stem aparece no documento.
  // Prefixo longo compartilhado também conta (sustentabilidade ×
  // sustentável), como na busca anterior — substring no meio, nunca.
  function weightedCoverage(Orama, catalogo, strongTokens, item) {
    var df = documentFrequency(Orama, catalogo);
    var stems = docStems(Orama, item);
    var total = 0;
    var matched = 0;
    strongTokens.forEach(function (term) {
      var termStem = stem(Orama, term);
      var idf = Math.log(1 + catalogo.length / (1 + (df.get(termStem) || 0)));
      total += idf;
      if (stems.has(termStem)) matched += idf;
    });
    return total ? matched / total : 0;
  }

  function coverage(Orama, strongTokens, item) {
    if (!strongTokens.length) return 0;
    var stems = docStems(Orama, item);
    var hits = 0;
    strongTokens.forEach(function (term) {
      var termStem = stem(Orama, term);
      if (stems.has(termStem)) { hits += 1; return; }
      var prefixHit = false;
      stems.forEach(function (s) {
        if (prefixHit) return;
        var minLen = Math.min(s.length, termStem.length);
        if (minLen >= 5 && (s.startsWith(termStem) || termStem.startsWith(s))) {
          prefixHit = true;
        }
      });
      if (prefixHit) hits += 0.8;
    });
    return hits / strongTokens.length;
  }

  function fallbackSearch(query, permitidos) {
    var scored = [];
    permitidos.forEach(function (item) {
      var r = window.calculateSemanticSimilarity(query, item);
      if (r.isMatch) scored.push({ item: item, score: r.score, percent: r.percent });
    });
    scored.sort(function (a, b) {
      return b.score - a.score
        || String(a.item.codigo).localeCompare(String(b.item.codigo));
    });
    return scored.slice(0, window.SEMANTIC_RESULT_LIMIT || 120);
  }

  function codeSearch(query, permitidos) {
    // Código: mesma regra restrita da busca anterior (exato/sufixo/prefixo).
    var scored = [];
    permitidos.forEach(function (item) {
      var r = window.calculateSemanticSimilarity(query, item);
      if (r.isMatch) scored.push({ item: item, score: r.score, percent: r.percent });
    });
    scored.sort(function (a, b) {
      return b.score - a.score
        || String(a.item.codigo).localeCompare(String(b.item.codigo));
    });
    return scored.slice(0, window.SEMANTIC_RESULT_LIMIT || 120);
  }

  window.searchSkillsHybrid = function searchSkillsHybrid(query, catalogo, permitidos) {
    var allowed = permitidos || catalogo;
    if (!query || !String(query).trim() || !allowed.length) {
      return Promise.resolve([]);
    }
    if (window.isSemanticCodeQuery(query)) {
      return Promise.resolve(codeSearch(query, allowed));
    }
    var terms = queryTerms(query);
    if (!terms.strong.length) return Promise.resolve([]);

    // Termo oficial da matriz EDM (cidadania digital, letramento
    // midiático, nome de objeto de aprendizagem...): recorte exato
    // das habilidades daquele objeto, respeitando os filtros, sem
    // inflar o resultado com as 109.
    if (typeof window.loadMatrizEdm === 'function'
        && typeof window.codigosMatrizEdmPorTermo === 'function') {
      return window.loadMatrizEdm().then(function (dados) {
        var codigos = dados ? window.codigosMatrizEdmPorTermo(query, dados) : null;
        if (!codigos) return buscarHibrido(query, catalogo, allowed, terms);
        var porCodigo = new Map(allowed.map(function (i) { return [i.codigo, i]; }));
        return codigos
          .filter(function (c) { return porCodigo.has(c); })
          .map(function (c) {
            return { item: porCodigo.get(c), score: 0.9, percent: 90 };
          });
      });
    }
    return buscarHibrido(query, catalogo, allowed, terms);
  };

  function buscarHibrido(query, catalogo, allowed, terms) {
    return buildIndex(catalogo).then(function (index) {
      var Orama = index.Orama;
      var allowedCodes = new Set(allowed.map(function (i) { return i.codigo; }));
      var searchProps = ['habilidade', 'objeto', 'unidade', 'campo', 'componente'];
      var boost = { habilidade: 2, objeto: 1.5, unidade: 1.2, componente: 0.6 };

      var directTerm = terms.strong.join(' ');
      var synonyms = conceptSynonyms(terms.strong);

      var directP = Promise.resolve(Orama.search(index.db, {
        term: directTerm, properties: searchProps, boost: boost, limit: 400,
      }));
      var expansionP = synonyms.length
        ? Promise.resolve(Orama.search(index.db, {
            term: synonyms.join(' '), properties: searchProps, boost: boost, limit: 400,
          }))
        : Promise.resolve({ hits: [] });

      return Promise.all([directP, expansionP]).then(function (results) {
        var direct = results[0].hits;
        var expansion = results[1].hits;
        var topDirect = direct.length ? direct[0].score : 0;
        var topExpansion = expansion.length ? expansion[0].score : 0;

        var byCode = new Map();
        function consider(hit, isExpansion) {
          var code = hit.document.codigo;
          if (!allowedCodes.has(code)) return;
          var item = index.byCode.get(code);
          if (!item) return;
          var cov = coverage(Orama, terms.strong, item);
          var wcov = terms.strong.length >= 3
            ? weightedCoverage(Orama, catalogo, terms.strong, item) : cov;
          var entry = byCode.get(code);
          if (!entry) {
            entry = { item: item, cov: cov, wcov: wcov, direct: 0, expansion: 0 };
            byCode.set(code, entry);
          }
          if (isExpansion) {
            entry.expansion = Math.max(entry.expansion,
              topExpansion ? hit.score / topExpansion : 0);
          } else {
            entry.direct = Math.max(entry.direct,
              topDirect ? hit.score / topDirect : 0);
          }
        }
        direct.forEach(function (h) { consider(h, false); });
        expansion.forEach(function (h) { consider(h, true); });

        // Piso honesto: acerto direto exige cobertura mínima dos termos
        // fortes (consulta longa casa por parte dos termos, não por um
        // termo solto); acerto só por expansão exige conceito confirmado
        // e entra com teto abaixo do direto.
        var minCoverage = terms.strong.length >= 3 ? 0.66 : 0.8;
        var scored = [];
        var expansionOnly = [];
        byCode.forEach(function (entry) {
          var score = 0;
          var legacyScore = entry.direct > 0
            ? window.calculateSemanticSimilarity(query, entry.item).score : 0;
          if (entry.direct > 0 && entry.cov >= minCoverage
              && (terms.strong.length < 3 || entry.wcov >= 0.5)) {
            // Fusão híbrida: BM25 normalizado + score da busca anterior
            // (só nos candidatos, barato). O BM25 traz o recall novo
            // (consulta longa de plano); o score anterior preserva o
            // ranking aprovado nos temas conceituais.
            var legacy = legacyScore;
            var fused = 0.15 * entry.direct + 0.85 * legacy;
            score = 0.5 + 0.47 * Math.max(fused, 0.35 * entry.cov);
          } else if (entry.expansion >= 0.5 && synonyms.length) {
            expansionOnly.push(entry);
            return;
          }
          if (score > 0) {
            score = Math.min(0.97, Math.round(score * 10000) / 10000);
            scored.push({ item: entry.item, score: score, percent: Math.round(score * 100) });
          }
        });
        // Expansão sozinha: teto de quantidade e de score, sempre abaixo
        // do acerto direto — conceito ajuda, não inunda.
        expansionOnly.sort(function (a, b) { return b.expansion - a.expansion; });
        expansionOnly.slice(0, 15).forEach(function (entry) {
          var score = Math.round((0.45 + 0.1 * entry.expansion) * 10000) / 10000;
          scored.push({ item: entry.item, score: score, percent: Math.round(score * 100) });
        });
        scored.sort(function (a, b) {
          return b.score - a.score
            || String(a.item.codigo).localeCompare(String(b.item.codigo));
        });
        return scored.slice(0, window.SEMANTIC_RESULT_LIMIT || 120);
      });
    }).catch(function (err) {
      if (typeof console !== 'undefined') console.warn('Orama indisponível, busca anterior:', err);
      return fallbackSearch(query, allowed);
    });
  };
})();
