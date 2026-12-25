/**
 * Agente B — teste de integração SSR de SavedPlans.jsx (filtros + ordenação).
 *
 * Técnica: RENDER REAL do componente via ReactDOMServer.renderToString.
 * Transpile: @babel/core + @babel/preset-react (runtime classic) — ambos já
 * presentes em node_modules. @babel/standalone NÃO existe localmente
 * (require.resolve falha) e NÃO foi instalado; index.html usa unpkg, mas o
 * teste usa o Babel local para não depender de rede.
 * Ordem de setup: React + react-dom/server via require; plan-date.js via
 * fs+eval (pattern de plan-date.test.js); stub window.PageHero; eval do
 * SavedPlans.jsx (raiz) transpilado.
 */
const fs = require('fs');
const path = require('path');

// Polyfill de ambiente (só neste teste): o bundle browser do
// react-dom/server exige TextEncoder global, que o jsdom do Jest 29
// não expõe por padrão.
if (typeof global.TextEncoder === 'undefined') {
  const util = require('util');
  global.TextEncoder = util.TextEncoder;
  global.TextDecoder = util.TextDecoder;
}

const React = require('react');
const ReactDOMServer = require('react-dom/server');

// ---- 1. plan-date.js via fs+eval (pattern de plan-date.test.js) ----
const planDateSrc = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/plan-date.js'),
  'utf8'
);
eval(planDateSrc);

// ---- 2. stubs de window para novos hooks/context ----
window.FilterProvider = function FilterProviderStub({ children }) {
  return React.createElement(React.Fragment, null, children);
};
window.useFilters = function useFiltersStub() {
  return {
    state: {
      search: '',
      disciplines: [],
      classes: [],
      sort: 'recentes',
      period: 'todos',
      customPeriod: null,
      sidebarCollapsed: false,
      collapsedSections: new Set(),
      recentSearches: [],
      presets: [],
    },
    actions: {
      setSearch: (v) => {},
      toggleDiscipline: (d) => {},
      toggleClass: (c) => {},
      setSort: (s) => {},
      setPeriod: (p) => {},
      setCustomPeriod: (p) => {},
      clearAll: () => {},
      toggleSidebar: () => {},
      toggleSection: (s) => {},
      addRecentSearch: (s) => {},
      clearRecentSearches: () => {},
      savePreset: (name, filters, shortcut) => {},
      loadPreset: (id) => {},
      deletePreset: (id) => {},
    },
  };
};
window.useRecentSearches = function useRecentSearchesStub() {
  return { recentSearches: [], add: () => {}, getAll: () => [], clear: () => {} };
};
window.useURLSync = function useURLSyncStub() {
  return { serializeFilters: () => new URLSearchParams(), parseFilters: () => ({}) };
};
window.FilterContext = { Provider: ({ children }) => children };

// ---- 3. stub mínimo de PageHero ----
// Lista é o padrão desde 2026-12-25; esta suíte testa ordenação nos cards.
window.localStorage.setItem('eduplan:meus-planos-view', 'cards');
window.PageHero = function PageHeroStub(p) {
  return React.createElement('div', null, p.title);
};
global.React = React;

// ---- 4. SavedPlans.jsx (canônico: app/static/js/views/) via require direto ----
// O babel-jest transforma o .jsx com o babel.config.js do repo
// (@babel/preset-env + @babel/preset-react). Tentativa anterior com
// babel.transformSync em tempo de teste foi descartada: o
// @babel/preset-react local é v8 ESM-only e o jest-runtime (CJS)
// não consegue carregá-lo — mas o babel-jest roda em Node nativo
// e resolve o preset sem problema. Nenhuma dependência nova instalada.
require('../app/static/js/views/SavedPlans.jsx');

// ---- helpers de data ----
function pad2(n) {
  return String(n).padStart(2, '0');
}
function isoLocal(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function isoDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoLocal(d);
}

// ---- massa de 8 planos ----
// Disciplinas: Matemática ×3 (Abelha, Duna, Foguete), Ciências ×3
// (Baleia, Estrela, Girassol), História ×2 (Cacto, Hipopotamo).
// Turmas via class_name: Turma A ×4 (Abelha, Cacto, Estrela, Girassol),
// Turma B ×4 (Baleia, Duna, Foguete, Hipopotamo).
// Datas: hoje ISO, ontem, 5d, 20d, 40d, 'Hoje', inválida 'lixo', 10d.
const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: isoDaysAgo(0), duracao: '50 min', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: isoDaysAgo(1), duracao: '50 min', habilidades: [] },
  { id: 'p3', tema: 'Cacto', disciplina: 'História', serie: '2º Ano', class_name: 'Turma A', data: isoDaysAgo(5), duracao: '50 min', habilidades: [] },
  { id: 'p4', tema: 'Duna', disciplina: 'Matemática', serie: '1º Ano', class_name: 'Turma B', data: isoDaysAgo(20), duracao: '50 min', habilidades: [] },
  { id: 'p5', tema: 'Estrela', disciplina: 'Ciências', serie: '2º Ano', class_name: 'Turma A', data: isoDaysAgo(40), duracao: '50 min', habilidades: [] },
  { id: 'p6', tema: 'Foguete', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma B', data: 'Hoje', duracao: '50 min', habilidades: [] },
  { id: 'p7', tema: 'Girassol', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma A', data: 'lixo', duracao: '50 min', habilidades: [] },
  { id: 'p8', tema: 'Hipopotamo', disciplina: 'História', serie: '3º Ano', class_name: 'Turma B', data: isoDaysAgo(10), duracao: '50 min', habilidades: [] },
];

const CLASSES = [
  { id: 'a', name: 'Turma A' },
  { id: 'b', name: 'Turma B' },
];

const noop = () => {};

function baseProps(overrides) {
  return Object.assign(
    {
      currentView: 'planos',
      setCurrentView: noop,
      savedPlans: PLANS,
      setSavedPlans: noop,
      savedPlansSearch: '',
      setSavedPlansSearch: noop,
      savedPlansFilterDisc: 'todas',
      setSavedPlansFilterDisc: noop,
      savedPlansFilterClass: 'todas',
      setSavedPlansFilterClass: noop,
      savedPlansSort: 'recentes',
      setSavedPlansSort: noop,
      savedPlansDateFilter: 'todos',
      setSavedPlansDateFilter: noop,
      classesList: CLASSES,
      activeDropdownPlanId: null,
      setActiveDropdownPlanId: noop,
      viewPlanDetail: noop,
      setActivePlanView: noop,
      handleOpenEditPlan: noop,
      setSharePlanModal: noop,
      setDeleteConfirmPlan: noop,
      setIsBackupModalOpen: noop,
      exportPlanToA4PDF: noop,
      getSubjectColors: () => ({ border: '', bg: '', text: '', icon: 'school' }),
      NEW_FILTERS_ENABLED: false,
    },
    overrides
  );
}

function renderHtml(overrides) {
  const el = React.createElement(window.SavedPlans, baseProps(overrides));
  return ReactDOMServer.renderToString(el);
}

function idx(html, tema) {
  return html.indexOf('>' + tema + '<');
}

function expectPresent(html, temas) {
  temas.forEach((t) => {
    expect(idx(html, t) > -1).toBe(true);
  });
}

function expectAbsent(html, temas) {
  temas.forEach((t) => {
    expect(idx(html, t)).toBe(-1);
  });
}

// Ordem estrita: todos presentes e em sequência crescente de índice.
function expectOrder(html, temas) {
  let prev = -1;
  temas.forEach((t) => {
    const i = idx(html, t);
    expect(i > -1).toBe(true);
    expect(i > prev).toBe(true);
    prev = i;
  });
}

// Badge de contagem: <span class="... w-5 h-5 ...">N</span>
function badgeCount(html) {
  const m = html.match(/w-5 h-5[^>]*>(\d+)<\/span>/);
  return m ? Number(m[1]) : null;
}

describe('SavedPlans — integração SSR (filtros + ordenação)', () => {
  test('setup: window.SavedPlans carregado com utils de data', () => {
    expect(typeof window.SavedPlans).toBe('function');
    expect(typeof window.parsePlanDate).toBe('function');
    expect(typeof window.matchDatePreset).toBe('function');
    expect(typeof window.sortPlans).toBe('function');
  });

  // ---------- presets de data ----------
  test("preset 'todos' renderiza os 8 planos, inclusive data inválida", () => {
    const html = renderHtml({ savedPlansDateFilter: 'todos' });
    expectPresent(html, ['Abelha', 'Baleia', 'Cacto', 'Duna', 'Estrela', 'Foguete', 'Girassol', 'Hipopotamo']);
  });

  test("preset 'hoje' filtra só hoje (ISO de hoje + 'Hoje'); inválida excluída", () => {
    const html = renderHtml({ savedPlansDateFilter: 'hoje' });
    expectPresent(html, ['Abelha', 'Foguete']);
    expectAbsent(html, ['Baleia', 'Cacto', 'Duna', 'Estrela', 'Girassol', 'Hipopotamo']);
  });

  test("preset '7d' inclui hoje/ontem/5d/'Hoje'; exclui 10d/20d/40d/inválida", () => {
    const html = renderHtml({ savedPlansDateFilter: '7d' });
    expectPresent(html, ['Abelha', 'Baleia', 'Cacto', 'Foguete']);
    expectAbsent(html, ['Duna', 'Estrela', 'Girassol', 'Hipopotamo']);
  });

  test("preset '30d' inclui até 20d e 10d; exclui 40d e inválida", () => {
    const html = renderHtml({ savedPlansDateFilter: '30d' });
    expectPresent(html, ['Abelha', 'Baleia', 'Cacto', 'Duna', 'Foguete', 'Hipopotamo']);
    expectAbsent(html, ['Estrela', 'Girassol']);
  });

  test("preset 'mes' acompanha window.matchDatePreset (robusto à virada de mês)", () => {
    const html = renderHtml({ savedPlansDateFilter: 'mes' });
    const expected = PLANS.filter((p) => window.matchDatePreset(p, 'mes')).map((p) => p.tema);
    const unexpected = PLANS.filter((p) => !window.matchDatePreset(p, 'mes')).map((p) => p.tema);
    expect(expected.length).toBeGreaterThan(0);
    expectPresent(html, expected);
    expectAbsent(html, unexpected);
    // inválida nunca passa em preset específico
    expect(html.indexOf('>Girassol<')).toBe(-1);
  });

  test('data inválida aparece só sem filtro de data ativo', () => {
    const todos = renderHtml({ savedPlansDateFilter: 'todos' });
    expect(todos.indexOf('>Girassol<') > -1).toBe(true);
    ['hoje', '7d', '30d', 'mes'].forEach((preset) => {
      const html = renderHtml({ savedPlansDateFilter: preset });
      expect(html.indexOf('>Girassol<')).toBe(-1);
    });
  });

  // ---------- ordenação ----------
  test("sort 'recentes': mais novos primeiro, inválida por último", () => {
    const html = renderHtml({ savedPlansSort: 'recentes', savedPlansDateFilter: 'todos' });
    // 'Hoje' = agora (timestamp atual) > ISO de hoje = meia-noite local,
    // então Foguete vem antes de Abelha mesmo sendo o mesmo dia.
    // NÃO é bug: matchDatePreset('hoje') trata ambos como hoje; o sort
    // só desempata por tema quando os timestamps são iguais (diff === 0).
    expectOrder(html, ['Foguete', 'Abelha', 'Baleia', 'Cacto', 'Hipopotamo', 'Duna', 'Estrela', 'Girassol']);
  });

  test("sort 'antigos': mais velhos primeiro, inválida por último", () => {
    const html = renderHtml({ savedPlansSort: 'antigos', savedPlansDateFilter: 'todos' });
    expectOrder(html, ['Estrela', 'Duna', 'Hipopotamo', 'Cacto', 'Baleia', 'Abelha', 'Foguete', 'Girassol']);
  });

  test("sort 'az' ordena temas A-Z", () => {
    const html = renderHtml({ savedPlansSort: 'az', savedPlansDateFilter: 'todos' });
    expectOrder(html, ['Abelha', 'Baleia', 'Cacto', 'Duna', 'Estrela', 'Foguete', 'Girassol', 'Hipopotamo']);
  });

  test("sort 'za' ordena temas Z-A", () => {
    const html = renderHtml({ savedPlansSort: 'za', savedPlansDateFilter: 'todos' });
    expectOrder(html, ['Hipopotamo', 'Girassol', 'Foguete', 'Estrela', 'Duna', 'Cacto', 'Baleia', 'Abelha']);
  });

  test("sort 'disciplina' agrupa por disciplina com desempate por tema", () => {
    const html = renderHtml({ savedPlansSort: 'disciplina', savedPlansDateFilter: 'todos' });
    expectOrder(html, ['Baleia', 'Estrela', 'Girassol', 'Cacto', 'Hipopotamo', 'Abelha', 'Duna', 'Foguete']);
  });

  test("sort 'serie' agrupa por série com desempate por tema", () => {
    const html = renderHtml({ savedPlansSort: 'serie', savedPlansDateFilter: 'todos' });
    expectOrder(html, ['Baleia', 'Duna', 'Girassol', 'Cacto', 'Estrela', 'Abelha', 'Foguete', 'Hipopotamo']);
  });

  // ---------- combinações ----------
  test('combinação search (disciplina) + data 7d', () => {
    const html = renderHtml({ savedPlansSearch: 'matemática', savedPlansDateFilter: '7d' });
    expectPresent(html, ['Abelha', 'Foguete']);
    expectAbsent(html, ['Baleia', 'Cacto', 'Duna', 'Estrela', 'Girassol', 'Hipopotamo']);
  });

  test('combinação search por tema + filtro de turma', () => {
    const html = renderHtml({ savedPlansSearch: 'duna', savedPlansFilterClass: 'b' });
    expectPresent(html, ['Duna']);
    expectAbsent(html, ['Abelha', 'Baleia', 'Cacto', 'Estrela', 'Foguete', 'Girassol', 'Hipopotamo']);
  });

  test('combinação disciplina + turma + sort az', () => {
    const html = renderHtml({
      savedPlansFilterDisc: 'Ciências',
      savedPlansFilterClass: 'a',
      savedPlansSort: 'az',
      savedPlansDateFilter: 'todos',
    });
    expectOrder(html, ['Estrela', 'Girassol']);
    expectAbsent(html, ['Abelha', 'Baleia', 'Cacto', 'Duna', 'Foguete', 'Hipopotamo']);
  });

  test('filtro por turma via class_name (Turma A)', () => {
    const html = renderHtml({ savedPlansFilterClass: 'a', savedPlansDateFilter: 'todos' });
    expectPresent(html, ['Abelha', 'Cacto', 'Estrela', 'Girassol']);
    expectAbsent(html, ['Baleia', 'Duna', 'Foguete', 'Hipopotamo']);
  });

  // ---------- badge de contagem ----------
  test('sem filtros: badge ausente e sem botão Limpar Filtros', () => {
    const html = renderHtml({});
    expect(badgeCount(html)).toBeNull();
    expect(html.indexOf('Limpar Filtros')).toBe(-1);
  });

  test('1 filtro ativo (search): badge = 1', () => {
    const html = renderHtml({ savedPlansSearch: 'abelha' });
    expect(badgeCount(html)).toBe(1);
    expect(html.indexOf('Limpar Filtros') > -1).toBe(true);
  });

  test('3 filtros ativos (search + disciplina + data): badge = 3', () => {
    const html = renderHtml({
      savedPlansSearch: 'a',
      savedPlansFilterDisc: 'Matemática',
      savedPlansDateFilter: '30d',
    });
    expect(badgeCount(html)).toBe(3);
  });

  test('2 filtros ativos (turma + sort): badge = 2', () => {
    const html = renderHtml({ savedPlansFilterClass: 'a', savedPlansSort: 'az' });
    expect(badgeCount(html)).toBe(2);
  });

  test('5 filtros ativos: badge = 5 (contagem real, sem teto 9+)', () => {
    const html = renderHtml({
      savedPlansSearch: 'a',
      savedPlansFilterDisc: 'Matemática',
      savedPlansFilterClass: 'a',
      savedPlansSort: 'az',
      savedPlansDateFilter: '30d',
    });
    expect(badgeCount(html)).toBe(5);
    expect(html).not.toContain('9+');
  });

  // ---------- compatibilidade com props antigas ----------
  test('props antigas (sem sort/date) renderizam sem erro com fallback', () => {
    const props = baseProps({});
    delete props.savedPlansSort;
    delete props.setSavedPlansSort;
    delete props.savedPlansDateFilter;
    delete props.setSavedPlansDateFilter;
    let html = null;
    expect(() => {
      html = ReactDOMServer.renderToString(React.createElement(window.SavedPlans, props));
    }).not.toThrow();
    expectPresent(html, ['Abelha', 'Baleia', 'Cacto', 'Duna', 'Estrela', 'Foguete', 'Girassol', 'Hipopotamo']);
    expect(badgeCount(html)).toBeNull();
  });
});