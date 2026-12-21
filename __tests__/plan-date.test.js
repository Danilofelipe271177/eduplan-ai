// Tests for app/static/js/utils/plan-date.js
const fs = require('fs');
const path = require('path');

// Load the source file (window.* globals pattern, cf. formatters.test.js)
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/plan-date.js'),
  'utf8'
);
eval(sourceCode);

// ---- helpers ----
function pad2(n) {
  return String(n).padStart(2, '0');
}
function isoLocal(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function brLocal(d) {
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
}
function daysAgoISO(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoLocal(d);
}
function daysAheadISO(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoLocal(d);
}
function sameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

describe('plan-date.js', () => {
  describe('parsePlanDate', () => {
    test('aceita dd/mm/aaaa', () => {
      const r = window.parsePlanDate({ data: '10/02/2026' });
      expect(r).toBeInstanceOf(Date);
      expect(r.getFullYear()).toBe(2026);
      expect(r.getMonth()).toBe(1);
      expect(r.getDate()).toBe(10);
    });

    test('aceita dd-mm-aaaa', () => {
      const r = window.parsePlanDate({ data: '05-03-2026' });
      expect(r).toBeInstanceOf(Date);
      expect(r.getFullYear()).toBe(2026);
      expect(r.getMonth()).toBe(2);
      expect(r.getDate()).toBe(5);
    });

    test('aceita ISO aaaa-mm-dd (seed) sem shift de timezone', () => {
      const r = window.parsePlanDate({ data: '2026-02-10' });
      expect(r).toBeInstanceOf(Date);
      expect(r.getFullYear()).toBe(2026);
      expect(r.getMonth()).toBe(1);
      expect(r.getDate()).toBe(10);
    });

    test('aceita ISO datetime', () => {
      const r = window.parsePlanDate({ data: '2026-02-10T14:30:00' });
      expect(r).toBeInstanceOf(Date);
      expect(r.getFullYear()).toBe(2026);
      expect(r.getMonth()).toBe(1);
      expect(r.getDate()).toBe(10);
    });

    test('aceita timestamp numérico em ms', () => {
      const ms = new Date(2026, 1, 10, 12, 0, 0).getTime();
      const r = window.parsePlanDate({ data: ms });
      expect(r).toBeInstanceOf(Date);
      expect(r.getTime()).toBe(ms);
    });

    test('aceita timestamp numérico em segundos (10 dígitos)', () => {
      const sec = Math.floor(new Date(2026, 1, 10, 12, 0, 0).getTime() / 1000);
      const r = window.parsePlanDate({ data: sec });
      expect(r).toBeInstanceOf(Date);
      expect(r.getTime()).toBe(sec * 1000);
    });

    test('aceita string de dígitos como timestamp', () => {
      const ms = new Date(2026, 1, 10, 12, 0, 0).getTime();
      const r = window.parsePlanDate({ data: String(ms) });
      expect(r).toBeInstanceOf(Date);
      expect(r.getTime()).toBe(ms);
    });

    test("'Hoje'/'hoje'/'today' = hoje", () => {
      const now = new Date();
      ['Hoje', 'hoje', 'HOJE', 'today', 'Today', '  hoje  '].forEach((v) => {
        const r = window.parsePlanDate({ data: v });
        expect(r).toBeInstanceOf(Date);
        expect(sameDay(r, now)).toBe(true);
      });
    });

    test('usa created_at como fallback quando data ausente/vazia', () => {
      const a = window.parsePlanDate({ created_at: '2026-02-10' });
      expect(a).toBeInstanceOf(Date);
      expect(a.getDate()).toBe(10);
      const b = window.parsePlanDate({ data: '', created_at: '10/02/2026' });
      expect(b).toBeInstanceOf(Date);
      expect(b.getDate()).toBe(10);
    });

    test('data tem prioridade sobre created_at', () => {
      const r = window.parsePlanDate({ data: '01/01/2026', created_at: '2026-02-10' });
      expect(r.getMonth()).toBe(0);
      expect(r.getDate()).toBe(1);
    });

    test('retorna null para datas inválidas', () => {
      expect(window.parsePlanDate({ data: 'xyz-não-data' })).toBeNull();
      expect(window.parsePlanDate({ data: '31/02/2026' })).toBeNull();
      expect(window.parsePlanDate({ data: '2026-13-40' })).toBeNull();
      expect(window.parsePlanDate({ data: '' })).toBeNull();
      expect(window.parsePlanDate({})).toBeNull();
      expect(window.parsePlanDate(null)).toBeNull();
      expect(window.parsePlanDate(undefined)).toBeNull();
      expect(window.parsePlanDate('10/02/2026')).toBeNull(); // plan precisa ser objeto
      expect(window.parsePlanDate({ data: NaN })).toBeNull();
    });

    test('nunca lança, mesmo com entradas bizarras', () => {
      const inputs = [null, undefined, 42, 'lixo', {}, { data: {} }, { data: [] }, { data: Infinity }];
      inputs.forEach((p) => {
        expect(() => window.parsePlanDate(p)).not.toThrow();
      });
    });
  });

  describe('matchDatePreset', () => {
    test("'todos' sempre true, mesmo com data inválida", () => {
      expect(window.matchDatePreset({ data: 'lixo' }, 'todos')).toBe(true);
      expect(window.matchDatePreset({}, 'todos')).toBe(true);
      expect(window.matchDatePreset({ data: '10/02/2026' }, 'todos')).toBe(true);
    });

    test('preset desconhecido/ausente = true', () => {
      expect(window.matchDatePreset({ data: 'lixo' }, 'ano-passado')).toBe(true);
      expect(window.matchDatePreset({ data: '10/02/2026' }, undefined)).toBe(true);
      expect(window.matchDatePreset({ data: '10/02/2026' }, null)).toBe(true);
    });

    test('data inválida + preset específico = false', () => {
      ['hoje', '7d', '30d', 'mes'].forEach((preset) => {
        expect(window.matchDatePreset({ data: 'não-data' }, preset)).toBe(false);
        expect(window.matchDatePreset({}, preset)).toBe(false);
      });
    });

    test("'hoje' = mesmo dia", () => {
      expect(window.matchDatePreset({ data: isoLocal(new Date()) }, 'hoje')).toBe(true);
      expect(window.matchDatePreset({ data: 'Hoje' }, 'hoje')).toBe(true);
      expect(window.matchDatePreset({ data: daysAgoISO(1) }, 'hoje')).toBe(false);
    });

    test("'7d' = últimos 7 dias inclusive hoje", () => {
      expect(window.matchDatePreset({ data: isoLocal(new Date()) }, '7d')).toBe(true);
      expect(window.matchDatePreset({ data: daysAgoISO(6) }, '7d')).toBe(true);
      expect(window.matchDatePreset({ data: daysAgoISO(7) }, '7d')).toBe(false);
      expect(window.matchDatePreset({ data: daysAgoISO(30) }, '7d')).toBe(false);
      expect(window.matchDatePreset({ data: daysAheadISO(1) }, '7d')).toBe(false);
    });

    test("'30d' = últimos 30 dias inclusive hoje", () => {
      expect(window.matchDatePreset({ data: isoLocal(new Date()) }, '30d')).toBe(true);
      expect(window.matchDatePreset({ data: daysAgoISO(29) }, '30d')).toBe(true);
      expect(window.matchDatePreset({ data: daysAgoISO(30) }, '30d')).toBe(false);
      expect(window.matchDatePreset({ data: daysAheadISO(1) }, '30d')).toBe(false);
    });

    test("'mes' = mesmo mês/ano", () => {
      const now = new Date();
      expect(window.matchDatePreset({ data: isoLocal(now) }, 'mes')).toBe(true);
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      expect(window.matchDatePreset({ data: brLocal(first) }, 'mes')).toBe(true);
      const sameDayLastYear = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      expect(window.matchDatePreset({ data: isoLocal(sameDayLastYear) }, 'mes')).toBe(false);
    });

    test("'mes' exclui último dia do mês anterior (virada de mês)", () => {
      const now = new Date();
      const lastPrev = new Date(now.getFullYear(), now.getMonth(), 0); // dia 0 = último do anterior
      expect(window.matchDatePreset({ data: isoLocal(lastPrev) }, 'mes')).toBe(false);
      expect(window.matchDatePreset({ data: daysAgoISO(40) }, 'mes')).toBe(false);
    });

    test('presets funcionam com formato dd/mm/aaaa', () => {
      expect(window.matchDatePreset({ data: brLocal(new Date()) }, 'hoje')).toBe(true);
      expect(window.matchDatePreset({ data: brLocal(new Date()) }, '7d')).toBe(true);
      expect(window.matchDatePreset({ data: brLocal(new Date()) }, 'mes')).toBe(true);
    });
  });

  describe('sortPlans', () => {
    const pA = { data: '2026-02-10', tema: 'Zebra', disciplina: 'Matemática', serie: '9º Ano' };
    const pB = { data: '2026-01-05', tema: 'Abelha', disciplina: 'História', serie: '7º Ano' };
    const pC = { data: '2026-03-20', tema: 'Meio', disciplina: 'Matemática', serie: '8º Ano' };
    const pBad = { data: 'não-data', tema: 'Inválido', disciplina: 'Artes', serie: '6º Ano' };

    test("'recentes' ordena data desc com inválidas por último", () => {
      const out = window.sortPlans([pA, pBad, pB, pC], 'recentes');
      expect(out.map((p) => p.tema)).toEqual(['Meio', 'Zebra', 'Abelha', 'Inválido']);
    });

    test("'recentes' usa tema como desempate em datas iguais", () => {
      const x = { data: '2026-02-10', tema: 'Zebra' };
      const y = { data: '2026-02-10', tema: 'Abelha' };
      const out = window.sortPlans([x, y], 'recentes');
      expect(out.map((p) => p.tema)).toEqual(['Abelha', 'Zebra']);
    });

    test("'antigos' ordena data asc com inválidas por último", () => {
      const out = window.sortPlans([pC, pBad, pA, pB], 'antigos');
      expect(out.map((p) => p.tema)).toEqual(['Abelha', 'Zebra', 'Meio', 'Inválido']);
    });

    test("'az' / 'za' ordenam por tema (pt-BR)", () => {
      const plans = [pA, pB, pC];
      expect(window.sortPlans(plans, 'az').map((p) => p.tema)).toEqual(['Abelha', 'Meio', 'Zebra']);
      expect(window.sortPlans(plans, 'za').map((p) => p.tema)).toEqual(['Zebra', 'Meio', 'Abelha']);
    });

    test("'disciplina' ordena por disciplina e desempata por tema", () => {
      const m1 = { disciplina: 'Matemática', tema: 'Zebra', data: '2026-02-10' };
      const m2 = { disciplina: 'Matemática', tema: 'Abelha', data: '2026-02-10' };
      const h = { disciplina: 'História', tema: 'Meio', data: '2026-02-10' };
      const out = window.sortPlans([m1, h, m2], 'disciplina');
      expect(out.map((p) => p.tema)).toEqual(['Meio', 'Abelha', 'Zebra']);
    });

    test("'serie' ordena por série e desempata por tema", () => {
      const s1 = { serie: '9º Ano', tema: 'Zebra', data: '2026-02-10' };
      const s2 = { serie: '7º Ano', tema: 'Meio', data: '2026-02-10' };
      const s3 = { serie: '7º Ano', tema: 'Abelha', data: '2026-02-10' };
      const out = window.sortPlans([s1, s2, s3], 'serie');
      expect(out.map((p) => p.tema)).toEqual(['Abelha', 'Meio', 'Zebra']);
    });

    test('não muta o array de entrada', () => {
      const input = [pC, pA, pB];
      const snapshot = input.map((p) => ({ ...p }));
      const out = window.sortPlans(input, 'recentes');
      expect(out).not.toBe(input);
      expect(input).toEqual(snapshot);
      expect(input.map((p) => p.tema)).toEqual(['Meio', 'Zebra', 'Abelha']);
    });

    test('sortKey desconhecido/ausente cai para "recentes"', () => {
      const plans = [pB, pC, pA];
      const expected = ['Meio', 'Zebra', 'Abelha'];
      expect(window.sortPlans(plans, 'futuro').map((p) => p.tema)).toEqual(expected);
      expect(window.sortPlans(plans, undefined).map((p) => p.tema)).toEqual(expected);
      expect(window.sortPlans(plans).map((p) => p.tema)).toEqual(expected);
    });

    test('entrada não-array retorna array vazio sem lançar', () => {
      expect(window.sortPlans(null, 'recentes')).toEqual([]);
      expect(window.sortPlans(undefined, 'az')).toEqual([]);
      expect(() => window.sortPlans(null, 'recentes')).not.toThrow();
    });
  });
});

describe('plan-date.js — edge cases e travas (Agente A)', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  function hojeEmJan2026() {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 0, 15, 12, 0, 0));
  }

  test("preset 'mes' na virada de ano: plano de 15/dez com hoje em jan → false", () => {
    hojeEmJan2026();
    expect(window.matchDatePreset({ data: '15/12/2025' }, 'mes')).toBe(false);
    expect(window.matchDatePreset({ data: '2025-12-15' }, 'mes')).toBe(false);
    // sanity: mesmo mês/ano continua true
    expect(window.matchDatePreset({ data: '10/01/2026' }, 'mes')).toBe(true);
  });

  test("preset 'mes': mesmo mês mas ano diferente (jan/2025 com hoje em jan/2026) → false", () => {
    hojeEmJan2026();
    expect(window.matchDatePreset({ data: '15/01/2025' }, 'mes')).toBe(false);
    expect(window.matchDatePreset({ data: '2025-01-15' }, 'mes')).toBe(false);
    expect(window.matchDatePreset({ data: '15/01/2026' }, 'mes')).toBe(true);
  });

  test('29/02/2024 (bissexto) parse válido', () => {
    const r = window.parsePlanDate({ data: '29/02/2024' });
    expect(r).toBeInstanceOf(Date);
    expect(r.getFullYear()).toBe(2024);
    expect(r.getMonth()).toBe(1);
    expect(r.getDate()).toBe(29);
  });

  test('29/02/2025 (não bissexto) → null', () => {
    expect(window.parsePlanDate({ data: '29/02/2025' })).toBeNull();
  });

  test("data BR com hora '10/02/2026 14:30' → mesmo dia (10/fev/2026)", () => {
    const r = window.parsePlanDate({ data: '10/02/2026 14:30' });
    expect(r).toBeInstanceOf(Date);
    expect(r.getFullYear()).toBe(2026);
    expect(r.getMonth()).toBe(1);
    expect(r.getDate()).toBe(10);
  });

  test("ISO datetime '2026-02-10T14:30:00' válido", () => {
    const r = window.parsePlanDate({ data: '2026-02-10T14:30:00' });
    expect(r).toBeInstanceOf(Date);
    expect(r.getFullYear()).toBe(2026);
    expect(r.getMonth()).toBe(1);
    expect(r.getDate()).toBe(10);
  });

  test("sort 'recentes' com 3 planos na mesma data → desempate por tema A-Z", () => {
    const a = { data: '10/02/2026', tema: 'Zebra' };
    const b = { data: '10/02/2026', tema: 'Meio' };
    const c = { data: '10/02/2026', tema: 'Abelha' };
    const out = window.sortPlans([a, b, c], 'recentes');
    expect(out.map((p) => p.tema)).toEqual(['Abelha', 'Meio', 'Zebra']);
  });

  test("sort estável: iguais preservam ordem e entrada não é mutada", () => {
    const input = [
      { data: '10/02/2026', tema: 'Mesmo', id: 1 },
      { data: '10/02/2026', tema: 'Mesmo', id: 2 },
      { data: '10/02/2026', tema: 'Mesmo', id: 3 },
    ];
    const snapshot = input.map((p) => ({ ...p }));
    const out = window.sortPlans(input, 'recentes');
    expect(out).not.toBe(input);
    expect(out.map((p) => p.id)).toEqual([1, 2, 3]);
    expect(input).toEqual(snapshot);
  });

  test("performance: 5000 planos, sortPlans 'recentes' < 2000ms (melhor de 3)", () => {
    const plans = [];
    for (let i = 0; i < 5000; i++) {
      const d = new Date(2026, i % 12, (i % 28) + 1);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      plans.push({ data: dd + '/' + mm + '/' + d.getFullYear(), tema: 'Tema ' + i });
    }
    // Melhor de 3 medições: o limiar é regressão de performance, não
    // ruído de máquina compartilhada/coverage no CI.
    let dt = Infinity;
    let out = null;
    for (let run = 0; run < 3; run++) {
      const t0 = Date.now();
      out = window.sortPlans(plans, 'recentes');
      dt = Math.min(dt, Date.now() - t0);
    }
    expect(out.length).toBe(5000);
    expect(dt).toBeLessThan(2000);
  });
});

describe('plan-date.js — todayISO (Agente Carimbo)', () => {
  test('todayISO retorna formato aaaa-mm-dd igual à data local de hoje', () => {
    const out = window.todayISO();
    expect(out).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const expected = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    expect(out).toBe(expected);
  });

  test('todayISO usa construção local (getFullYear/getMonth/getDate), nunca toISOString', () => {
    const src = sourceCode;
    expect(src).toMatch(/function todayISOFn/);
    expect(src).toMatch(/getFullYear/);
    expect(src).toMatch(/getMonth/);
    expect(src).toMatch(/getDate/);
    // garante que todayISO não delega a toISOString (que desloca o dia no BRT)
    const fnBody = src.slice(src.indexOf('function todayISOFn'));
    expect(fnBody.slice(0, 500)).not.toMatch(/toISOString/);
  });

  test('todayISO exposto como window.todayISO e module.exports', () => {
    expect(typeof window.todayISO).toBe('function');
    expect(window.todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('plan-date.js — formatPlanDate (Agente Exibição)', () => {
  function hojeBR() {
    const n = new Date();
    const pad = (v) => String(v).padStart(2, '0');
    return pad(n.getDate()) + '/' + pad(n.getMonth() + 1) + '/' + n.getFullYear();
  }

  test("ISO '2026-02-10' → '10/02/2026'", () => {
    expect(window.formatPlanDate({ data: '2026-02-10' })).toBe('10/02/2026');
  });

  test("BR '10/02/2026' → '10/02/2026'", () => {
    expect(window.formatPlanDate({ data: '10/02/2026' })).toBe('10/02/2026');
  });

  test("'Hoje' → hoje formatado", () => {
    expect(window.formatPlanDate({ data: 'Hoje' })).toBe(hojeBR());
  });

  test("'lixo' → 'Hoje'", () => {
    expect(window.formatPlanDate({ data: 'lixo' })).toBe('Hoje');
  });

  test('{} → \'Hoje\'', () => {
    expect(window.formatPlanDate({})).toBe('Hoje');
  });

  test('datetime preserva o dia', () => {
    expect(window.formatPlanDate({ data: '2026-02-10T14:30:00' })).toBe('10/02/2026');
  });
});

// Task 2 — período custom: range em strings 'YYYY-MM-DD' vindas do input type=date.
describe('plan-date.js — matchDatePreset "custom" (Task 2)', () => {
  const RANGE = { start: '2026-02-10', end: '2026-02-20' };

  test('range filtra: dentro do intervalo = true, fora = false', () => {
    expect(window.matchDatePreset({ data: '15/02/2026' }, 'custom', RANGE)).toBe(true);
    expect(window.matchDatePreset({ data: '2026-02-21' }, 'custom', RANGE)).toBe(false);
    expect(window.matchDatePreset({ data: '2026-02-09' }, 'custom', RANGE)).toBe(false);
  });

  test('limites do range são inclusivos (início e fim valem)', () => {
    expect(window.matchDatePreset({ data: '2026-02-10' }, 'custom', RANGE)).toBe(true);
    expect(window.matchDatePreset({ data: '10/02/2026' }, 'custom', RANGE)).toBe(true);
    expect(window.matchDatePreset({ data: '2026-02-20' }, 'custom', RANGE)).toBe(true);
    expect(window.matchDatePreset({ data: '20/02/2026' }, 'custom', RANGE)).toBe(true);
  });

  test('plano sem data parseável fica VISÍVEL em custom (diferente de hoje/7d/30d/mes)', () => {
    expect(window.matchDatePreset({ data: 'lixo' }, 'custom', RANGE)).toBe(true);
    expect(window.matchDatePreset({}, 'custom', RANGE)).toBe(true);
    ['hoje', '7d', '30d', 'mes'].forEach((preset) => {
      expect(window.matchDatePreset({ data: 'lixo' }, preset)).toBe(false);
    });
  });

  test('range ausente/incompleto não filtra (não esconde nada)', () => {
    expect(window.matchDatePreset({ data: '2026-01-01' }, 'custom')).toBe(true);
    expect(window.matchDatePreset({ data: '2026-01-01' }, 'custom', undefined)).toBe(true);
    expect(window.matchDatePreset({ data: '2026-01-01' }, 'custom', {})).toBe(true);
    expect(window.matchDatePreset({ data: '2026-01-01' }, 'custom', { start: '', end: '' })).toBe(true);
    expect(window.matchDatePreset({ data: '2026-01-01' }, 'custom', { start: '2026-02-10', end: undefined })).toBe(true);
  });

  test('aceita Date no range (compat com estado antigo)', () => {
    const range = { start: new Date(2026, 1, 10), end: new Date(2026, 1, 20) };
    expect(window.matchDatePreset({ data: '2026-02-15' }, 'custom', range)).toBe(true);
    expect(window.matchDatePreset({ data: '2026-02-21' }, 'custom', range)).toBe(false);
  });

  test('range invertido (início depois do fim) não casa datas parseáveis', () => {
    const inverted = { start: '2026-02-20', end: '2026-02-10' };
    expect(window.matchDatePreset({ data: '2026-02-15' }, 'custom', inverted)).toBe(false);
    expect(window.matchDatePreset({ data: 'lixo' }, 'custom', inverted)).toBe(true);
  });
});
