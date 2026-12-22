// Utils para sugerir habilidades de Computacao/RN a partir da cesta de habilidades.
// A consulta do Conector Transversal agrega TODAS as habilidades da cesta: o unico
// limite e o orcamento de MAX_QUERY_CHARS caracteres (nao a contagem de habilidades).
// Modulo classico (window.*) + CommonJS (Jest) seguindo o padrao de plan-date.js.

(function (global) {
  'use strict';

  const CONNECTOR_WINDOW = 6;
  const MAX_QUERY_CHARS = 280;

  function getSkillMatch() {
    try {
      if (typeof window !== 'undefined' && window.skillMatch) return window.skillMatch;
    } catch (e) {}
    try {
      if (typeof global !== 'undefined' && global.skillMatch) return global.skillMatch;
    } catch (e) {}
    try {
      if (typeof window !== 'undefined' && window.skillSelection) return window.skillSelection;
    } catch (e) {}
    try {
      if (typeof global !== 'undefined' && global.skillSelection) return global.skillSelection;
    } catch (e) {}
    return null;
  }

  function fallbackEtapa(serie) {
    const s = String(serie || '').toLowerCase();
    if (s.indexOf('fundamental') !== -1) return 'Ensino Fundamental';
    if (s.indexOf('medio') !== -1 || s.indexOf('médio') !== -1 || s.indexOf('serie') !== -1) return 'Ensino Médio';
    if (s.indexOf('infantil') !== -1) return 'Educação Infantil';
    return '';
  }

  function normalize(v) {
    return String(v == null ? '' : v)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function collectText(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    const parts = [
      obj.nome, obj.descricao, obj.habilidade, obj.objeto_conhecimento,
      obj.unidade_tematica, obj.componente, obj.area, obj.tema, obj.titulo
    ];
    return parts.filter(Boolean).join(' ');
  }

  function tokenize(text) {
    return normalize(text)
      .split(/[^a-z0-9]+/)
      .filter(function (t) { return t.length > 2; });
  }

  function tryMatchAno(sm, result, firstSkill) {
    if (!sm || typeof sm.matchAno !== 'function') return null;
    // Preferir candidatos string de serie/ano, nunca objeto
    const candidates = [];
    if (firstSkill && firstSkill.serie != null) candidates.push(firstSkill.serie);
    if (firstSkill && firstSkill.ano != null) candidates.push(firstSkill.ano);
    if (firstSkill && firstSkill.serieAtual != null) candidates.push(firstSkill.serieAtual);
    if (firstSkill && firstSkill.ano_ou_faixa != null) candidates.push(firstSkill.ano_ou_faixa);
    // Somente candidates que trazem etapa (ex: '6º Ano - Ensino Fundamental') podem ser
    // usados com matchAno, pois matchAno deriva a etapa da string da serie.
    // O bncc_all_skills.json so tem ano_ou_faixa (ex: '06') sem etapa; passar apenas o
    // numero faria matchAno retornar false (etapaDeSerie('06') e' '') e filtrar tudo.
    let anyEtapaCandidate = false;
    for (let i = 0; i < candidates.length; i++) {
      const c = String(candidates[i] || '').toLowerCase();
      const temEtapa = c.indexOf('fundamental') !== -1 ||
                       c.indexOf('ensino medio') !== -1 || c.indexOf('ensino médio') !== -1 ||
                       c.indexOf('infantil') !== -1;
      if (!temEtapa) continue;
      anyEtapaCandidate = true;
      try {
        const r = sm.matchAno(result, candidates[i]);
        if (typeof r === 'boolean') return r;
        if (r != null) return !!r;
      } catch (e) {}
    }
    // Nenhum candidate com etapa: usar fallback por comparacao de etapas direta.
    // Isso e seguro porque nao descarta por ano quando o primeiro skill so tem ano_ou_faixa.
    if (firstSkill && firstSkill.etapa && result && result.etapa) {
      return normalize(firstSkill.etapa) === normalize(result.etapa);
    }
    // Se houve candidates com etapa mas nenhum match, descartar.
    if (anyEtapaCandidate) return false;
    return null;
  }

  function buildSuggestQuery(firstSkill, form) {
    firstSkill = firstSkill || {};
    form = form || {};
    const sm = getSkillMatch();
    const etapa = (sm && typeof sm.etapaDeSerie === 'function')
      ? sm.etapaDeSerie(form.serie)
      : fallbackEtapa(form.serie);
    const nome = firstSkill.nome || '';
    const descricao = firstSkill.descricao || '';
    const tema = form.tema || '';
    const q = [nome, descricao, tema].filter(Boolean).join(' ').trim();
    // Sugerir habilidades de Computacao vinculadas à primeira skill da cesta.
    // apenas_computacao filtra ao componente Computacao; nao envie
    // apenas_rn_comp junto: habilidades de Computacao nunca sao RN, entao
    // o filtro AND entre os dois (bug anterior) deixava o modal vazio.
    return {
      q: q,
      params: {
        q: q,
        apenas_computacao: true,
        etapa: etapa,
        limit: 12
      }
    };
  }

  function rankAndFilter(results, firstSkill, basket) {
    firstSkill = firstSkill || {};
    basket = Array.isArray(basket) ? basket : [];
    const sm = getSkillMatch();

    let arr = results;
    if (arr && !Array.isArray(arr) && Array.isArray(arr.results)) arr = arr.results;
    if (!Array.isArray(arr)) arr = [];

    const basketSet = new Set(basket.map(function (b) {
      if (b && typeof b === 'object') return String(b.codigo || b.code || b.id || '');
      return String(b == null ? '' : b);
    }));

    const firstEtapa = normalize(firstSkill.etapa);
    const firstUnidade = normalize(firstSkill.unidade_tematica);
    const firstTokens = tokenize(collectText(firstSkill));

    const filtered = arr.filter(function (item) {
      if (!item) return false;
      const code = item.codigo || item.code || item.id;
      if (code != null && basketSet.has(String(code))) return false;

      // etapa/ano compativel
      if (sm && typeof sm.matchAno === 'function') {
        const r = tryMatchAno(sm, item, firstSkill);
        if (r !== null && !r) return false;
      } else if (firstEtapa) {
        if (normalize(item.etapa) !== firstEtapa) return false;
      }
      return true;
    });

    const scored = filtered.map(function (item, idx) {
      let score = 0;
      const itemUnidade = normalize(item.unidade_tematica);
      if (firstUnidade && itemUnidade &&
          (itemUnidade === firstUnidade ||
           itemUnidade.indexOf(firstUnidade) !== -1 ||
           firstUnidade.indexOf(itemUnidade) !== -1)) {
        score += 2;
      }
      const itemTokens = new Set(tokenize(collectText(item)));
      if (firstTokens.some(function (t) { return itemTokens.has(t); })) {
        score += 1;
      }
      if (firstEtapa && normalize(item.etapa) === firstEtapa) {
        score += 1;
      }
      return { item: item, score: score, idx: idx };
    });

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.idx - b.idx;
    });

    return scored.slice(0, 6).map(function (x) { return x.item; });
  }

  function skillCode(entry) {
    if (entry && typeof entry === 'object') return String(entry.codigo || entry.code || entry.id || '');
    return String(entry == null ? '' : entry);
  }

  function buildConnectorQuery(basketSkills, form) {
    basketSkills = Array.isArray(basketSkills) ? basketSkills.filter(Boolean) : [];
    form = form || {};
    const sm = getSkillMatch();
    const etapa = (sm && typeof sm.etapaDeSerie === 'function')
      ? sm.etapaDeSerie(form.serie)
      : fallbackEtapa(form.serie);
    const partes = basketSkills.map(collectText).filter(Boolean);
    if (form.tema) partes.push(String(form.tema));
    const q = partes.join(' ').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_CHARS);
    return {
      q: q,
      // page_size e' o nome real do parametro de /api/semantic-search. `limit`
      // nao existe na rota: o FastAPI descarta a chave e o pool cai no default (12).
      params: { q: q, apenas_computacao: true, etapa: etapa, page_size: 40 }
    };
  }

  function affinity(skill, item) {
    const skillUnidade = normalize(skill && skill.unidade_tematica);
    const itemUnidade = normalize(item && item.unidade_tematica);
    let text = 0;
    if (skillUnidade && itemUnidade && (itemUnidade === skillUnidade ||
        itemUnidade.indexOf(skillUnidade) !== -1 || skillUnidade.indexOf(itemUnidade) !== -1)) {
      text += 2;
    }
    const skillTokens = tokenize(collectText(skill));
    const itemTokens = new Set(tokenize(collectText(item)));
    const overlap = skillTokens.filter(function (t) { return itemTokens.has(t); }).length;
    text += Math.min(3, overlap);
    // Etapa igual soma no score de ordenacao, mas NAO conta como afinidade
    // para `conectaCom`: se contasse, toda habilidade da mesma etapa viraria
    // "conexao" e o fallback (primeira habilidade da cesta) nunca apareceria.
    const etapaIgual = !!(skill && item && normalize(skill.etapa) &&
      normalize(skill.etapa) === normalize(item.etapa));
    return { text: text, total: text + (etapaIgual ? 1 : 0) };
  }

  function rankConnectorCandidates(results, basketSkills, basketCodes) {
    basketSkills = Array.isArray(basketSkills) ? basketSkills.filter(Boolean) : [];
    // Dedupe pelos DOIS insumos: o chamador pode passar basketCodes vazio (ou
    // incompleto) e a habilidade que esta' na cesta ainda precisa sair do pool.
    const basketSet = new Set(
      (Array.isArray(basketCodes) ? basketCodes : [])
        .concat(basketSkills.map(skillCode))
        .map(skillCode)
    );
    let arr = results;
    if (arr && !Array.isArray(arr) && Array.isArray(arr.results)) arr = arr.results;
    if (!Array.isArray(arr)) arr = [];
    const sm = getSkillMatch();
    // Fallback: primeira habilidade da cesta QUE TENHA codigo.
    const fallbackCode = basketSkills.map(skillCode).filter(Boolean)[0] || '';
    const pontuados = [];
    arr.forEach(function (item, idx) {
      if (!item) return;
      const codigo = skillCode(item);
      if (codigo && basketSet.has(codigo)) return;
      // Cesta vazia nao filtra por ano: sem habilidade de referencia, `some`
      // retornaria false e TODO candidato seria descartado.
      const anoOk = !basketSkills.length || basketSkills.some(function (skill) {
        if (!sm || typeof sm.matchAno !== 'function') return true;
        const r = tryMatchAno(sm, item, skill);
        return r === null || !!r;
      });
      if (!anoOk) return;
      const porSkill = basketSkills
        .map(function (skill) {
          const a = affinity(skill, item);
          return { codigo: skillCode(skill), afinidade: a.text, score: a.total };
        })
        .filter(function (x) { return x.codigo; });
      const conectaCom = porSkill
        .filter(function (x) { return x.afinidade > 0; })
        .sort(function (a, b) {
          if (b.score !== a.score) return b.score - a.score;
          return b.afinidade - a.afinidade;
        })
        .map(function (x) { return x.codigo; })
        .slice(0, 3);
      const total = porSkill.reduce(function (acc, x) { return acc + x.score; }, 0);
      pontuados.push({
        skill: item,
        conectaCom: conectaCom.length ? conectaCom : (fallbackCode ? [fallbackCode] : []),
        score: total,
        idx: idx
      });
    });
    pontuados.sort(function (a, b) { return b.score !== a.score ? b.score - a.score : a.idx - b.idx; });
    return pontuados.map(function (x) { return { skill: x.skill, conectaCom: x.conectaCom, score: x.score }; });
  }

  function windowSuggestions(pool, offset, size) {
    const items = Array.isArray(pool) ? pool : [];
    const win = size == null ? CONNECTOR_WINDOW : Math.max(1, size);
    if (items.length <= win) return { items: items.slice(), nextOffset: 0 };
    let start = Number(offset) || 0;
    start = ((start % items.length) + items.length) % items.length;
    const items_ = items.slice(start).concat(items.slice(0, start)).slice(0, win);
    return { items: items_, nextOffset: (start + win) % items.length };
  }

  // Exposicao global (runtime no navegador)
  if (typeof window !== 'undefined') {
    window.buildSuggestQuery = buildSuggestQuery;
    window.rankAndFilter = rankAndFilter;
    window.buildConnectorQuery = buildConnectorQuery;
    window.rankConnectorCandidates = rankConnectorCandidates;
    window.windowSuggestions = windowSuggestions;
    window.CONNECTOR_WINDOW = CONNECTOR_WINDOW;
  }

  if (typeof global !== 'undefined') {
    global.buildSuggestQuery = buildSuggestQuery;
    global.rankAndFilter = rankAndFilter;
    global.buildConnectorQuery = buildConnectorQuery;
    global.rankConnectorCandidates = rankConnectorCandidates;
    global.windowSuggestions = windowSuggestions;
    global.CONNECTOR_WINDOW = CONNECTOR_WINDOW;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      buildSuggestQuery: buildSuggestQuery,
      rankAndFilter: rankAndFilter,
      buildConnectorQuery: buildConnectorQuery,
      rankConnectorCandidates: rankConnectorCandidates,
      windowSuggestions: windowSuggestions,
      CONNECTOR_WINDOW: CONNECTOR_WINDOW
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);