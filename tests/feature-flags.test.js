/**
 * Task 10 — tests/feature-flags.test.js (task-10-brief.md)
 *
 * 1) Resolução da flag NEW_FILTERS_ENABLED:
 *    ?new_filters > localStorage 'new_filters' > default true;
 *    valor publicado em window.NEW_FILTERS_ENABLED (scripts text/babel e o
 *    bundle leem a flag do window, não importam o módulo ESM).
 * 2) Flag ON/OFF renderiza os componentes corretos via window.SavedPlans
 *    (wrapper em SavedPlans.jsx:1061 lê window.NEW_FILTERS_ENABLED e decide
 *    entre FilterProvider + pilha moderna ou DOM legado — zero breaking
 *    changes quando OFF).
 *
 * Técnica: parte A evala featureFlags.js transformado em CJS com um window
 * falso por caso; parte B faz render real (ReactDOMServer.renderToString) do
 * SavedPlans.jsx exatamente como tests/context/FilterContext.test.js.
 */
const fs = require('fs');
const path = require('path');
const React = require('react');
const ReactDOMServer = require('react-dom/server');

// ============================================================
// PARTE A — resolução da flag (featureFlags.js)
// ============================================================
const FLAG_APP = path.join(__dirname, '../app/static/js/config/featureFlags.js');
const FLAG_PUBLIC = path.join(__dirname, '../public/static/js/config/featureFlags.js');
const flagSrc = fs.readFileSync(FLAG_APP, 'utf8');

function resolveFlag({ search = '', storage = {} } = {}) {
  const fakeWindow = {
    location: { search },
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
      setItem: (k, v) => {
        storage[k] = String(v);
      },
    },
  };
  const code =
    flagSrc.replace('export const NEW_FILTERS_ENABLED =', 'const NEW_FILTERS_ENABLED =') +
    '\nmodule.exports = { NEW_FILTERS_ENABLED: NEW_FILTERS_ENABLED };';
  const mod = { exports: {} };
  new Function('window', 'module', 'exports', code)(fakeWindow, mod, mod.exports);
  return { enabled: mod.exports.NEW_FILTERS_ENABLED, windowValue: fakeWindow.NEW_FILTERS_ENABLED };
}

describe('featureFlags.js — resolução ?new_filters > localStorage > default', () => {
  test('módulo exporta NEW_FILTERS_ENABLED (fonte ESM preservada)', () => {
    expect(flagSrc).toContain('export const NEW_FILTERS_ENABLED =');
    expect(flagSrc).toContain('window.NEW_FILTERS_ENABLED = NEW_FILTERS_ENABLED');
  });

  test('default: sem query e sem localStorage -> true e publicado no window', () => {
    const { enabled, windowValue } = resolveFlag();
    expect(enabled).toBe(true);
    expect(windowValue).toBe(true);
  });

  test('?new_filters=0 -> false; ?new_filters=1 -> true; ?new_filters=false -> false', () => {
    expect(resolveFlag({ search: '?new_filters=0' }).enabled).toBe(false);
    expect(resolveFlag({ search: '?new_filters=1' }).enabled).toBe(true);
    expect(resolveFlag({ search: '?new_filters=false' }).enabled).toBe(false);
  });

  test("localStorage 'new_filters'=0 -> false; '1' -> true", () => {
    expect(resolveFlag({ storage: { new_filters: '0' } }).enabled).toBe(false);
    expect(resolveFlag({ storage: { new_filters: '1' } }).enabled).toBe(true);
  });

  test('query param tem precedência sobre localStorage (nos dois sentidos)', () => {
    expect(resolveFlag({ search: '?new_filters=0', storage: { new_filters: '1' } }).enabled).toBe(false);
    expect(resolveFlag({ search: '?new_filters=1', storage: { new_filters: '0' } } ).enabled).toBe(true);
  });

  test('flag OFF publicada no window quando resolvida como false', () => {
    const { enabled, windowValue } = resolveFlag({ search: '?new_filters=0' });
    expect(enabled).toBe(false);
    expect(windowValue).toBe(false);
  });
});

describe('featureFlags.js — sincronização de cópias e wiring no bundle/entries', () => {
  test('public/static/js/config/featureFlags.js byte-idêntico ao app/static', () => {
    const a = fs.readFileSync(FLAG_APP, 'utf8');
    const b = fs.readFileSync(FLAG_PUBLIC, 'utf8');
    expect(b).toBe(a);
  });

  test('filters.bundle.js embute a resolução da flag (lida ?new_filters)', () => {
    const bundle = fs.readFileSync(path.join(__dirname, '../app/static/js/filters.bundle.js'), 'utf8');
    expect(bundle).toContain('new_filters');
    expect(bundle).toContain('NEW_FILTERS_ENABLED');
  });

  test('src/main.jsx carrega filters.bundle.js (publica a flag) antes de executar os text/babel', () => {
    const main = fs.readFileSync(path.join(__dirname, '../src/main.jsx'), 'utf8');
    const iBundle = main.indexOf('loadClassicScript(FILTERS_BUNDLE)');
    const iBabelExec = main.indexOf('transformBabel(code, src)');
    expect(iBundle).toBeGreaterThan(-1);
    expect(iBabelExec).toBeGreaterThan(-1);
    expect(iBundle).toBeLessThan(iBabelExec);
  });

  test('entries estáticos carregam filters.bundle.js', () => {
    for (const rel of ['app/static/index.html', 'public/index.html']) {
      const html = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
      expect(html).toContain('static/js/filters.bundle.js');
    }
  });
});

// ============================================================
// PARTE B — flag OFF/ON renderiza os componentes corretos
// ============================================================
if (typeof global.TextEncoder === 'undefined') {
  const util = require('util');
  global.TextEncoder = util.TextEncoder;
  global.TextDecoder = util.TextDecoder;
}

const planDateSrc = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/plan-date.js'),
  'utf8'
);
eval(planDateSrc);

window.PageHero = function PageHeroStub(p) {
  return React.createElement('div', null, p.title);
};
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
      setSearch: () => {},
      toggleDiscipline: () => {},
      toggleClass: () => {},
      setSort: () => {},
      setPeriod: () => {},
      setCustomPeriod: () => {},
      clearAll: () => {},
      toggleSidebar: () => {},
      toggleSection: () => {},
      addRecentSearch: () => {},
      clearRecentSearches: () => {},
      savePreset: () => {},
      loadPreset: () => {},
      deletePreset: () => {},
    },
  };
};
window.useRecentSearches = function useRecentSearchesStub() {
  return { recentSearches: [], add: () => {}, getAll: () => [], clear: () => {} };
};
window.getSubjectColors = () => ({ border: '', bg: '', text: '', icon: 'school' });
window.FilterSidebar = function FilterSidebarStub() {
  return React.createElement('div', { 'data-testid': 'filter-sidebar-stub' });
};
window.SavedFilterPresets = function SavedFilterPresetsStub() {
  return React.createElement('div', { 'data-testid': 'saved-filter-presets-stub' });
};
window.FilterPopover = function FilterPopoverStub({ id, children }) {
  return React.createElement('div', { 'data-testid': 'filter-popover-stub', id }, children);
};
global.React = React;

require('../app/static/js/views/SavedPlans.jsx');

const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: '2026-10-03', duracao: '50 min', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: '2026-10-02', duracao: '50 min', habilidades: [] },
  { id: 'p3', tema: 'Cacto', disciplina: 'História', serie: '2º Ano', class_name: 'Turma A', data: '2026-09-28', duracao: '50 min', habilidades: [] },
  { id: 'p4', tema: 'Duna', disciplina: 'Matemática', serie: '1º Ano', class_name: 'Turma B', data: '2026-09-13', duracao: '50 min', habilidades: [] },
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
    },
    overrides
  );
}

function renderWithFlag(flagOn, overrides) {
  window.NEW_FILTERS_ENABLED = flagOn;
  return ReactDOMServer.renderToString(
    React.createElement(window.SavedPlans, baseProps(overrides))
  );
}

describe('SavedPlans — flag OFF (NEW_FILTERS_ENABLED=false): DOM legado, zero breaking changes', () => {
  const html = () => renderWithFlag(false, { savedPlansSearch: 'Abelha' });

  test('renderiza o DOM legado (chips aria-pressed), sem a pilha moderna', () => {
    const out = html();
    expect(out).toContain('aria-pressed');
    expect(out.includes('aria-label="Filtros de planos de aula"')).toBe(false);
    expect(out.includes('filter-sidebar-stub')).toBe(false);
    expect(out.includes('saved-filter-presets-stub')).toBe(false);
  });

  test('legacy: header "Filtros" + badge w-5 h-5 + botão "Limpar Filtros" quando filtrando', () => {
    const out = html();
    expect(out).toContain('Filtros');
    expect(out).toContain('w-5 h-5');
    expect(out).toContain('Limpar Filtros');
  });

  test('legacy: busca legada filtra os planos (savedPlansSearch prop)', () => {
    const out = html();
    expect(out.indexOf('Abelha') > -1).toBe(true);
    expect(out.indexOf('Baleia') > -1).toBe(false);
    expect(out.indexOf('Cacto') > -1).toBe(false);
    expect(out.indexOf('Duna') > -1).toBe(false);
  });
});

describe('SavedPlans — flag ON (NEW_FILTERS_ENABLED=true): pilha moderna', () => {
  const html = () => renderWithFlag(true);

  test('sem FilterPopover; gatilho renderiza para sheet (test env: isDesktop=false)', () => {
    const out = html();
    // No ambiente de teste (sem window.matchMedia), useMediaQuery retorna false:
    // isDesktop=false, isMobile=false, isTablet=false
    // → bloco desktop (!isMobile && !isTablet) renderiza
    // → filtersTrigger condição !isDesktop = true → gatilho renderiza (para sheet)
    // → inline panel guardado por isDesktop=false → NÃO renderiza
    // → FilterPopover removido
    expect(out).toContain('aria-label="Abrir filtros"');
    expect(out).toContain('aria-controls="saved-plans-filter-sheet"');
    expect(out).toContain('data-filter-trigger');
    expect(out.includes('filter-popover-stub')).toBe(false);
    expect(out.includes('filter-sidebar-stub')).toBe(false);
    expect(out.includes('saved-filter-presets-stub')).toBe(false);
    // Caminho legado ausente no flag-ON:
    expect(out.includes('aria-pressed')).toBe(false);
    expect(out.includes('Limpar Filtros')).toBe(false);
    // Listagem sem regressão:
    expect(out.indexOf('Abelha') > -1).toBe(true);
    expect(out.indexOf('Baleia') > -1).toBe(true);
  });
});

describe('SavedPlans — guardas do wrapper (janela.SavedPlans)', () => {
  test('flag ON mas sem window.FilterProvider (bundle ausente — Bug 5) cai no legado', () => {
    const saved = window.FilterProvider;
    try {
      delete window.FilterProvider;
      const out = renderWithFlag(true);
      expect(out.includes('aria-label="Filtros de planos de aula"')).toBe(false);
      expect(out).toContain('aria-pressed');
    } finally {
      window.FilterProvider = saved;
    }
  });

  test('window.NEW_FILTERS_ENABLED undefined (flag nunca publicada) -> legado', () => {
    delete window.NEW_FILTERS_ENABLED;
    const out = ReactDOMServer.renderToString(
      React.createElement(window.SavedPlans, baseProps())
    );
    expect(out.includes('aria-label="Filtros de planos de aula"')).toBe(false);
    expect(out).toContain('aria-pressed');
  });
});
