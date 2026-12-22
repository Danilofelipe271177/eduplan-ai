/**
 * Cobertura BNCC por turma — função pura, sem DOM.
 *
 * Denominadores derivados do catálogo (componente + ano + fonte/tag,
 * códigos-base únicos, variantes "-NANO" fora) e numerador validado
 * contra o catálogo: código inexistente, de outro ano/componente ou
 * duplicado (variante) não infla o medidor. Dimensão sem habilidade
 * no catálogo para a disciplina/ano retorna pct=null ("Não se aplica"),
 * nunca um total forçado.
 *
 * Regressão do diagnóstico de 2026-12-22: tabela fixa errada
 * (Matemática 8º 27 vs 43 reais), RN forçado "0 de 1" em Ciências 7º
 * (real: nenhuma) e classificação por prefixo de texto que contava
 * habilidade RN real (EF08GE21RN) como BNCC Geral.
 */
(function () {
  'use strict';

  function norm(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  var SUBJECT_ALIASES = {
    'portugues': 'lingua portuguesa',
    'lingua portuguesa': 'lingua portuguesa',
    'ingles': 'lingua inglesa',
    'espanhol': 'lingua espanhola',
    'ciencias': 'ciencias',
    'matematica': 'matematica',
    'geografia': 'geografia',
    'historia': 'historia',
    'arte': 'arte',
    'artes': 'arte',
    'educacao fisica': 'educacao fisica',
    'ensino religioso': 'ensino religioso',
    'computacao': 'computacao',
    'biologia': 'biologia',
    'fisica': 'fisica',
    'quimica': 'quimica',
    'filosofia': 'filosofia',
    'sociologia': 'sociologia'
  };

  function subjectKey(subject) {
    var n = norm(subject);
    return SUBJECT_ALIASES[n] || n;
  }

  function baseCode(skill) {
    if (!skill) return '';
    return String(skill.codigo_base || skill.codigo || '').split('-')[0].toUpperCase();
  }

  function dimensionOf(skill) {
    var tag = String((skill && skill.tag) || '');
    if (tag === 'BNCC') return 'bncc';
    if (tag === 'BNCC Computação') return 'comp';
    if (tag.indexOf('RN') === 0 || tag === 'Diretrizes do RN') return 'rn';
    return null;
  }

  function yearOf(cls) {
    var text = String((cls && (cls.grade || cls.name)) || '');
    var m = text.match(/([1-9])\s*º/);
    if (!m) m = text.match(/\b([1-9])\s*(?:ano|serie|série)\b/i);
    return m ? '0' + m[1] : null;
  }

  function isHighSchool(cls) {
    return norm((cls && (cls.grade || cls.name)) || '').indexOf('medio') !== -1;
  }

  function matchesYear(skill, cls, year) {
    if (isHighSchool(cls)) return norm(skill.etapa) === 'ensino medio';
    if (!year) return false;
    return String(skill.ano_ou_faixa || '') === year;
  }

  /**
   * computeCoverage(cls, catalog)
   * cls: { name, grade, subject, taught_skills: [códigos] }
   * catalog: array de habilidades (bncc_all_skills.json)
   * Retorna { bncc, comp, rn, ignored } onde cada dimensão é
   * { total, taught, pct (null se total=0), codes: [códigos-base contados] }
   * e ignored lista os códigos que não contaram (inexistente ou fora
   * da disciplina/ano da turma).
   */
  function computeCoverage(cls, catalog) {
    var skills = Array.isArray(catalog) ? catalog : [];
    var year = yearOf(cls);
    var subject = subjectKey(cls && cls.subject);

    var totals = { bncc: new Set(), comp: new Set(), rn: new Set() };
    var byCode = new Map();

    skills.forEach(function (skill) {
      if (!skill || !skill.codigo) return;
      var code = String(skill.codigo).toUpperCase();
      if (!byCode.has(code)) byCode.set(code, skill);
      var base = baseCode(skill);
      if (base && !byCode.has(base)) byCode.set(base, skill);

      var dim = dimensionOf(skill);
      if (!dim || !matchesYear(skill, cls, year)) return;
      if (dim === 'comp') {
        if (norm(skill.componente) === 'computacao') totals.comp.add(base);
      } else if (norm(skill.componente) === subject) {
        totals[dim].add(base);
      }
    });

    var counted = { bncc: new Set(), comp: new Set(), rn: new Set() };
    var ignored = [];
    var taught = (cls && Array.isArray(cls.taught_skills)) ? cls.taught_skills : [];

    taught.forEach(function (raw) {
      var code = String(raw || '').trim().toUpperCase();
      if (!code) return;
      var skill = byCode.get(code) || byCode.get(code.split('-')[0]);
      if (!skill) { ignored.push(code); return; }
      var dim = dimensionOf(skill);
      var base = baseCode(skill);
      // Só conta se a habilidade pertence ao denominador da turma
      // (mesma disciplina/ano/fonte); duplicata de variante conta 1x.
      if (!dim || !totals[dim].has(base)) { ignored.push(code); return; }
      counted[dim].add(base);
    });

    function meter(dim) {
      var total = totals[dim].size;
      var n = counted[dim].size;
      return {
        total: total,
        taught: n,
        pct: total > 0 ? Math.min(100, (n / total) * 100) : null,
        codes: Array.from(counted[dim]).sort()
      };
    }

    return { bncc: meter('bncc'), comp: meter('comp'), rn: meter('rn'), ignored: ignored };
  }

  function formatPct(pct) {
    if (pct === null || pct === undefined) return 'Não se aplica';
    return pct.toFixed(1).replace('.', ',') + '%';
  }

  var api = { computeCoverage: computeCoverage, formatPct: formatPct };
  if (typeof window !== 'undefined') window.CoverageCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
