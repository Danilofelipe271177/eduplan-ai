/**
 * Busca semântica local do Explorador (app/static/js/utils/semantic-search.js).
 *
 * Regressão do diagnóstico em produção de 2026-12-22: código exato em 2º
 * com 125 resultados a 99%, totais conceituais de centenas/milhares e
 * "receita de bolo de chocolate" retornando Ensino Religioso a 85%.
 * Roda contra o catálogo real (bncc_all_skills.json, 3.632 itens).
 */
const fs = require('fs');
const path = require('path');

global.window = global;
for (const f of [
  '../app/static/js/constants/concepts.js',
  '../app/static/js/utils/formatters.js',
  '../app/static/js/utils/semantic-search.js',
]) {
  // eslint-disable-next-line no-eval
  eval(fs.readFileSync(path.join(__dirname, f), 'utf8'));
}

const skills = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../app/static/bncc_all_skills.json'), 'utf8')
);

function search(query) {
  const scored = [];
  for (const item of skills) {
    const r = window.calculateSemanticSimilarity(query, item);
    if (r.isMatch) scored.push({ codigo: item.codigo, score: r.score, percent: r.percent });
  }
  scored.sort((a, b) => b.score - a.score || (a.codigo || '').localeCompare(b.codigo || ''));
  return scored.slice(0, window.SEMANTIC_RESULT_LIMIT);
}

describe('busca por código', () => {
  test('código exato em 1º, total restrito a variantes diretas', () => {
    const res = search('EF01CI02');
    expect(res[0].codigo).toBe('EF01CI02');
    expect(res[0].percent).toBe(100);
    expect(res.length).toBeLessThanOrEqual(5);
    expect(res.map(r => r.codigo)).not.toContain('EF01CI01');
  });

  test('código EM exato retorna só ele', () => {
    const res = search('EM13CNT206');
    expect(res.map(r => r.codigo)).toEqual(['EM13CNT206']);
  });

  test('prefixo de código retorna a família, sem vizinhos de outra área', () => {
    const res = search('EF01CI');
    expect(res.length).toBeGreaterThan(0);
    expect(res.length).toBeLessThanOrEqual(30);
    expect(res.every(r => r.codigo.startsWith('EF01CI'))).toBe(true);
  });
});

describe('busca conceitual', () => {
  test.each([
    'sustentabilidade',
    'fake news',
    'frações',
    'pensamento computacional',
    'mudanças climáticas',
    'Inteligência Artificial',
  ])('%s: total em dezenas, abaixo do teto', (query) => {
    const res = search(query);
    expect(res.length).toBeGreaterThan(0);
    expect(res.length).toBeLessThanOrEqual(120);
  });

  test('mudanças climáticas: sem falso positivo lexical no topo', () => {
    const res = search('mudanças climáticas');
    const top = res.slice(0, 3).map(r => r.codigo);
    expect(top).not.toContain('EF02GE05'); // "Mudanças e permanências"
    expect(top).not.toContain('EF02MA12'); // "mudanças de direção"
    expect(res[0].codigo).toBe('RNCNBIO005');
  });

  test('score discrimina: topo forte, cauda fraca, sem tudo a 99%', () => {
    const res = search('sustentabilidade');
    expect(res[0].percent).toBeGreaterThanOrEqual(80);
    expect(res[res.length - 1].percent).toBeLessThan(res[0].percent);
    expect(res.filter(r => r.percent >= 99)).toHaveLength(0);
    const distinct = new Set(res.map(r => r.percent));
    expect(distinct.size).toBeGreaterThan(2);
  });
});

describe('fora do domínio', () => {
  test('receita de bolo de chocolate retorna zero', () => {
    expect(search('receita de bolo de chocolate')).toHaveLength(0);
  });

  test('termo inexistente retorna zero', () => {
    expect(search('xyzabc')).toHaveLength(0);
  });
});
