/**
 * Sugestões rápidas dinâmicas do Explorador.
 * Validação obrigatória: cada tema do banco retorna ≥1 habilidade real do
 * catálogo (2.330) no recorte declarado (componente + etapa). Tema sem
 * habilidade real no recorte faz este teste falhar e sai do banco.
 */
const fs = require('fs');
const path = require('path');

global.window = global;
require('../app/static/js/constants/concepts.js');
require('../app/static/js/utils/formatters.js');
require('../app/static/js/utils/semantic-search.js');

const skills = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../app/static/bncc_all_skills.json'), 'utf8')
);
const bank = window.QUICK_PEDAGOGICAL_SUGGESTIONS;

function bandsOf(skill) {
  const etapa = String(skill.etapa || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (etapa.indexOf('medio') !== -1) return ['EM'];
  if (etapa.indexOf('infantil') !== -1) return ['EI'];
  const anos = new Set();
  const cod = String(skill.codigo || '').match(/^EF(\d)(\d)/);
  if (cod) {
    const a = Number(cod[1]); const b = Number(cod[2]);
    if (a === 0) anos.add(b);
    else for (let n = a; n <= b; n++) anos.add(n);
  } else {
    const faixa = String(skill.ano_ou_faixa || '');
    const range = faixa.match(/(\d)\s*[-–]\s*(\d)/) || faixa.match(/(\d)º?\s*ao\s*(\d)/);
    if (range) for (let n = Number(range[1]); n <= Number(range[2]); n++) anos.add(n);
    else {
      const um = faixa.match(/(\d)º?\s*Ano/);
      if (um) anos.add(Number(um[1]));
    }
  }
  const bands = [];
  if ([...anos].some((n) => n >= 1 && n <= 5)) bands.push('AI');
  if ([...anos].some((n) => n >= 6 && n <= 9)) bands.push('AF');
  return bands.length ? bands : ['AI', 'AF'];
}

describe('banco de sugestões dinâmicas', () => {
  test('catálogo real com 2.330 habilidades e banco com 24 temas', () => {
    expect(skills).toHaveLength(2330);
    expect(bank).toHaveLength(24);
    expect(new Set(bank.map((t) => t.id)).size).toBe(24);
  });

  test.each(bank.map((t) => [t.label, t]))(
    '%s retorna habilidade real no recorte declarado',
    (_label, tema) => {
      const hits = skills.filter((s) => window.calculateSemanticSimilarity(tema.query, s).isMatch);
      expect(hits.length).toBeGreaterThan(0);
      for (const etapa of tema.etapas) {
        const noRecorte = hits.filter((s) =>
          (tema.componentes.length === 0 || tema.componentes.indexOf(s.componente) !== -1) &&
          bandsOf(s).indexOf(etapa) !== -1);
        expect({ tema: tema.id, etapa, total: noRecorte.length }).toEqual(
          expect.objectContaining({ total: expect.any(Number) }));
        expect(noRecorte.length).toBeGreaterThan(0);
      }
    }
  );
});

describe('seleção dinâmica', () => {
  const semana = new Date('2026-12-21T12:00:00-03:00');
  const seguinte = new Date(semana.getTime() + 7 * 24 * 60 * 60 * 1000);

  test('sem filtro: 10 chips, determinístico e sem repetir a semana seguinte', () => {
    const a = window.selectQuickSuggestions({}, semana);
    const b = window.selectQuickSuggestions({}, semana);
    const c = window.selectQuickSuggestions({}, seguinte);
    expect(a).toHaveLength(10);
    expect(a.map((t) => t.id)).toEqual(b.map((t) => t.id));
    expect(a.filter((t) => c.indexOf(t) !== -1)).toHaveLength(0);
  });

  test('Matemática + 7º ano: só coerentes e transversais, sem Genética/Poesia', () => {
    const sel = window.selectQuickSuggestions({ componente: 'Matemática', ano: '7 Ano' }, semana);
    expect(sel).toHaveLength(10);
    const ids = sel.map((t) => t.id);
    expect(ids).toContain('fracoes');
    expect(ids).toContain('probabilidade');
    expect(ids).not.toContain('genetica');
    expect(ids).not.toContain('poesia');
    expect(sel.every((t) => t.etapas.indexOf('AF') !== -1)).toBe(true);
  });

  test('Língua Portuguesa + 3º ano: leitura/poesia dentro, frações fora', () => {
    const sel = window.selectQuickSuggestions({ componente: 'Língua Portuguesa', ano: '3 Ano' }, semana);
    const ids = sel.map((t) => t.id);
    expect(ids).toContain('leitura');
    expect(ids).toContain('poesia');
    expect(ids).not.toContain('fracoes');
    expect(ids).not.toContain('genetica');
    expect(sel.every((t) => t.etapas.indexOf('AI') !== -1)).toBe(true);
  });

  test('recorte sem tema coerente: só transversais da etapa', () => {
    const sel = window.selectQuickSuggestions({ componente: 'Língua Inglesa', ano: '7 Ano' }, semana);
    expect(sel.length).toBeGreaterThan(0);
    expect(sel.every((t) => t.transversal)).toBe(true);
  });

  test('Educação Infantil: nenhum tema, seção some', () => {
    expect(window.selectQuickSuggestions({ etapa: 'Educação Infantil' }, semana)).toEqual([]);
  });
});
