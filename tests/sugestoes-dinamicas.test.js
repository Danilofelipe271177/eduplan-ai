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

  test('Educação Infantil: 10 chips só de EI, determinístico', () => {
    const a = window.selectQuickSuggestions({ etapa: 'Educação Infantil' }, semana);
    const b = window.selectQuickSuggestions({ etapa: 'Educação Infantil' }, semana);
    expect(a).toHaveLength(10);
    expect(a.map((t) => t.id)).toEqual(b.map((t) => t.id));
    expect(a.every((t) => t.id.indexOf('ei_') === 0)).toBe(true);
  });

  test('EI com faixa: só temas com retorno real na faixa', () => {
    const bebes = window.selectQuickSuggestions(
      { etapa: 'Educação Infantil', ano: 'Bebes (0 a 1a6m)' }, semana);
    expect(bebes).toHaveLength(10);
    expect(bebes.every((t) => t.faixas.indexOf('bebes') !== -1)).toBe(true);
    expect(bebes.map((t) => t.id)).not.toContain('ei_desenho');
    const pequenas = window.selectQuickSuggestions(
      { ano: 'Criancas pequenas' }, semana);
    expect(pequenas).toHaveLength(10);
    expect(pequenas.every((t) => t.faixas.indexOf('pequenas') !== -1)).toBe(true);
    expect(pequenas.map((t) => t.id)).not.toContain('ei_cuidado');
  });

  test('EI: componente não filtra a etapa', () => {
    const a = window.selectQuickSuggestions({ etapa: 'Educação Infantil' }, semana);
    const b = window.selectQuickSuggestions(
      { etapa: 'Educação Infantil', componente: 'Matemática' }, semana);
    expect(b.map((t) => t.id)).toEqual(a.map((t) => t.id));
  });

  test('rodízio sem filtro não inclui temas de EI', () => {
    const sel = window.selectQuickSuggestions({}, semana);
    expect(sel.every((t) => t.id.indexOf('ei_') !== 0)).toBe(true);
  });
});

describe('banco de sugestões da Educação Infantil', () => {
  const eiBank = window.QUICK_SUGGESTIONS_EI;
  const faixaLabel = {
    bebes: 'Bebês (0 a 1a6m)',
    bem_pequenas: 'Crianças bem pequenas (1a7m a 3a11m)',
    pequenas: 'Crianças pequenas (4a a 5a11m)'
  };
  const eiSkills = skills.filter((s) => String(s.etapa).indexOf('Infantil') !== -1);

  test('catálogo com 104 habilidades de EI e banco com 15 temas', () => {
    expect(eiSkills).toHaveLength(104);
    expect(eiBank).toHaveLength(15);
    expect(new Set(eiBank.map((t) => t.id)).size).toBe(15);
  });

  test.each(eiBank.map((t) => [t.label, t]))(
    '%s retorna habilidade real de EI em cada faixa declarada',
    (_label, tema) => {
      const hits = eiSkills.filter((s) =>
        window.calculateSemanticSimilarity(tema.query, s).isMatch);
      expect(hits.length).toBeGreaterThan(0);
      for (const faixa of tema.faixas) {
        const naFaixa = hits.filter((s) => s.ano_ou_faixa === faixaLabel[faixa]);
        expect(naFaixa.length).toBeGreaterThan(0);
      }
    }
  );

  test('cada faixa fecha a grade de 10 só com tema coerente', () => {
    for (const faixa of Object.keys(faixaLabel)) {
      const elegiveis = eiBank.filter((t) => t.faixas.indexOf(faixa) !== -1);
      expect(elegiveis.length).toBeGreaterThanOrEqual(10);
    }
  });
});
