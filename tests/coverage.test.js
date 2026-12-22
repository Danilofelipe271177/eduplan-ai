/**
 * Cobertura BNCC por turma (app/static/js/utils/coverage.js).
 *
 * Regressão do diagnóstico em produção de 2026-12-22: denominadores de
 * tabela fixa errados, RN forçado "0 de 1", classificação por prefixo
 * contando RN real como BNCC Geral e seed com códigos inventados.
 * Roda contra o catálogo real (bncc_all_skills.json, 3.632 itens).
 */
const fs = require('fs');
const path = require('path');

global.window = global;
// require (não eval) para o Jest instrumentar a cobertura do arquivo real.
require('../app/static/js/utils/coverage.js');

const catalog = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../app/static/bncc_all_skills.json'), 'utf8')
);
const { computeCoverage, formatPct } = window.CoverageCalc;

const turma = (subject, grade, taught_skills) => ({
  name: grade, grade, subject, taught_skills,
});

describe('denominadores derivados do catálogo', () => {
  test('Ciências 7º do print: 2 de 16 BNCC, Computação 11, RN não se aplica', () => {
    const r = computeCoverage(
      turma('Ciências', '7º Ano - Ensino Fundamental', ['EF07CI07', 'EF07CI08']),
      catalog
    );
    expect(r.bncc).toMatchObject({ total: 16, taught: 2 });
    expect(r.bncc.pct).toBeCloseTo(12.5);
    expect(r.comp.total).toBe(11);
    expect(r.rn.total).toBe(0);
    expect(r.rn.pct).toBeNull();
    expect(formatPct(r.rn.pct)).toBe('Não se aplica');
  });

  test('Matemática 8º denominador 43 (tabela antiga dizia 27)', () => {
    const r = computeCoverage(turma('Matemática', '8º Ano', []), catalog);
    expect(r.bncc.total).toBe(43);
  });

  test('Língua Portuguesa 7º denominador 42 (tabela antiga dizia 14)', () => {
    const r = computeCoverage(turma('Língua Portuguesa', '7º Ano', []), catalog);
    expect(r.bncc.total).toBe(42);
  });

  test('disciplina fora da antiga tabela usa o catálogo (Arte 7º)', () => {
    const r = computeCoverage(turma('Arte', '7º Ano', []), catalog);
    const esperado = new Set(
      catalog
        .filter((s) => s.tag === 'BNCC' && s.componente === 'Arte' && s.ano_ou_faixa === '07')
        .map((s) => s.codigo_base || s.codigo)
    ).size;
    expect(r.bncc.total).toBe(esperado);
    expect(r.bncc.total).toBeGreaterThan(0);
  });
});

describe('numerador validado contra o catálogo', () => {
  test('código RN real classifica em RN, não em BNCC Geral', () => {
    const r = computeCoverage(
      turma('Geografia', '8º Ano', ['EF08GE15', 'EF08GE20', 'EF08GE21RN']),
      catalog
    );
    expect(r.bncc).toMatchObject({ total: 24, taught: 2 });
    expect(r.rn).toMatchObject({ total: 1, taught: 1 });
    expect(r.rn.pct).toBe(100);
  });

  test('História 9º: RN real tem denominador 2', () => {
    const r = computeCoverage(
      turma('História', '9º Ano', ['EF09HI01', 'EF09HI02', 'EF09HI21RN']),
      catalog
    );
    expect(r.bncc).toMatchObject({ total: 36, taught: 2 });
    expect(r.rn).toMatchObject({ total: 2, taught: 1 });
  });

  test('código inexistente e de outro ano/componente não contam', () => {
    const r = computeCoverage(
      turma('Ciências', '7º Ano', ['EF07CI07', 'RN-GEO-08', 'XYZ', 'EF08CI01', 'EF07GE01']),
      catalog
    );
    expect(r.bncc.taught).toBe(1);
    expect(r.ignored).toEqual(expect.arrayContaining(['RN-GEO-08', 'XYZ', 'EF08CI01']));
  });

  test('duplicata e variante -NANO contam 1x', () => {
    const r = computeCoverage(
      turma('Ciências', '1º Ano', ['EF01CI02', 'EF01CI02-1ANO', 'EF01CI02']),
      catalog
    );
    expect(r.bncc.taught).toBe(1);
  });

  test('Computação da turma conta no medidor de Computação', () => {
    const r = computeCoverage(
      turma('Ciências', '7º Ano', ['EF07CO01']),
      catalog
    );
    expect(r.comp).toMatchObject({ total: 11, taught: 1 });
    expect(r.bncc.taught).toBe(0);
  });
});

describe('formatação pt-BR', () => {
  test('vírgula decimal', () => {
    expect(formatPct(12.5)).toBe('12,5%');
    expect(formatPct(0)).toBe('0,0%');
    expect(formatPct(null)).toBe('Não se aplica');
  });
});
