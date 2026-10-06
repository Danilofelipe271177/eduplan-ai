/**
 * Task 3 — seed-data: data/created_at em ISO YYYY-MM-DD quando existe data
 * real; texto legado (não-data) permanece apenas como rótulo.
 *
 * Regra coberta aqui:
 *  - nenhuma data parcial do tipo "24 Out" (dia+mês sem ano) sobrevive no seed;
 *  - todo valor que É data real está em ISO e é parseável por plan-date.js;
 *  - app/ e public/ permanecem byte-idênticos (gate de sincronia).
 */
const fs = require('fs');
const path = require('path');

require('../public/static/js/constants/seed-data.js');
require('../app/static/js/utils/plan-date.js');

const ISO = /^\d{4}-\d{2}-\d{2}$/;
// "24 Out", "22/10", "05/10/2026" armazenados como label — proibido no seed.
const PARTIAL_DATE = /^\d{1,2}\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i;
const BR_DATE = /^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/;

const planDates = window.INITIAL_RECENT_PLANS.map((plan) => plan.data);
const classDates = window.INITIAL_CLASSES.map((cls) => cls.created_at);

describe('seed-data — datas ISO (Task 3)', () => {
  test('nenhum data/created_at é data parcial ou BR (dia+mês sem ano)', () => {
    [...planDates, ...classDates].forEach((value) => {
      expect(String(value)).not.toMatch(PARTIAL_DATE);
      expect(String(value)).not.toMatch(BR_DATE);
    });
  });

  test('valores que são data real estão em ISO YYYY-MM-DD e parseáveis', () => {
    const realDates = [...planDates, ...classDates].filter((value) => ISO.test(String(value)));
    expect(realDates.length).toBeGreaterThanOrEqual(2);
    window.INITIAL_RECENT_PLANS.filter((plan) => ISO.test(String(plan.data))).forEach((plan) => {
      expect(window.parsePlanDate(plan)).not.toBeNull();
    });
    window.INITIAL_CLASSES.filter((cls) => ISO.test(String(cls.created_at))).forEach((cls) => {
      expect(window.parsePlanDate({ data: cls.created_at })).not.toBeNull();
    });
  });

  test('rótulos legados sem data são preservados (parse → null, viram "Hoje" no card)', () => {
    const labels = planDates.filter((value) => !ISO.test(String(value)));
    expect(labels.length).toBeGreaterThan(0);
    labels.forEach((value) => {
      expect(window.parsePlanDate({ data: value })).toBeNull();
      expect(window.formatPlanDate({ data: value })).toBe('Hoje');
    });
  });

  test('datas do seed estão no passado e dentro da janela de 7 dias (E2E "período 7d")', () => {
    const iso = planDates.filter((value) => ISO.test(String(value)));
    expect(iso.length).toBeGreaterThanOrEqual(2);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const inicio7d = new Date(hoje);
    inicio7d.setDate(hoje.getDate() - 6);
    iso.forEach((value) => {
      const [ano, mes, dia] = value.split('-').map(Number);
      const dt = new Date(ano, mes - 1, dia);
      // nunca no futuro (bug anterior: '2026-10-24' com hoje em 06/10)
      expect(dt.getTime()).not.toBeGreaterThan(hoje.getTime());
      // e dentro do preset "7d" (senão a lista filtrada zera no E2E)
      expect(dt.getTime()).not.toBeLessThan(inicio7d.getTime());
    });
  });

  test('app/, public/ e a cópia da raiz são byte-idênticos', () => {
    const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
    const pub = read('public/static/js/constants/seed-data.js');
    expect(pub).toBe(read('app/static/js/constants/seed-data.js'));
    expect(read('seed-data.js')).toBe(pub);
  });
});
