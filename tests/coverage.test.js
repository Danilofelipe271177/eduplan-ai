/**
 * Cobertura BNCC por turma (app/static/js/utils/coverage.js).
 *
 * Regressão do diagnóstico em produção de 2026-12-22: denominadores de
 * tabela fixa errados, RN forçado "0 de 1", classificação por prefixo
 * contando RN real como BNCC Geral e seed com códigos inventados.
 * Roda contra o catálogo real (bncc_all_skills.json, 2.330 itens,
 * após a exclusão dos 1.302 sintéticos em 2026-12-23).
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
  test('Ciências 7º do print: 2 de 16 BNCC, Computação 23 (11 do ano + 12 do bloco EF69CO), RN não se aplica', () => {
    const r = computeCoverage(
      turma('Ciências', '7º Ano - Ensino Fundamental', ['EF07CI07', 'EF07CI08']),
      catalog
    );
    expect(r.bncc).toMatchObject({ total: 16, taught: 2 });
    expect(r.bncc.pct).toBeCloseTo(12.5);
    expect(r.comp.total).toBe(23);
    expect(r.rn.total).toBe(0);
    expect(r.rn.pct).toBeNull();
    expect(formatPct(r.rn.pct)).toBe('Não se aplica');
  });

  test('Matemática 8º denominador 27 oficiais (43 incluía sintéticos)', () => {
    const r = computeCoverage(turma('Matemática', '8º Ano', []), catalog);
    expect(r.bncc.total).toBe(27);
  });

  test('Língua Portuguesa 7º denominador 108: ano + blocos EF67LP/EF69LP', () => {
    // 14 do 7º ano + habilidades de bloco que valem para o 7º. Os 42
    // antigos misturavam sintéticos por ano e ignoravam os blocos.
    const r = computeCoverage(turma('Língua Portuguesa', '7º Ano', []), catalog);
    expect(r.bncc.total).toBe(108);
  });

  test('Arte 7º: denominador é o bloco EF69AR (35), não zero', () => {
    // Arte nos anos finais não tem código por ano; sem expandir o
    // bloco, o medidor dizia "Não se aplica" (sintéticos mascaravam).
    const r = computeCoverage(turma('Arte', '7º Ano', ['EF69AR01']), catalog);
    expect(r.bncc.total).toBe(35);
    expect(r.bncc.taught).toBe(1);
  });
});

describe('numerador validado contra o catálogo', () => {
  test('código RN real classifica em RN, não em BNCC Geral', () => {
    const r = computeCoverage(
      turma('Geografia', '8º Ano', ['EF08GE15', 'EF08GE20', 'EF08GE21RN']),
      catalog
    );
    expect(r.bncc).toMatchObject({ total: 24, taught: 2 });
    expect(r.rn).toMatchObject({ total: 2, taught: 1 });
    expect(r.rn.pct).toBe(50);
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

  test('duplicata e código sintético antigo (-NANO) contam 1x, sem quebrar', () => {
    // Plano/turma salvos citando variante excluída em 2026-12-23:
    // resolve para o código-base oficial e conta uma vez só.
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
    expect(r.comp).toMatchObject({ total: 23, taught: 1 });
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
