/**
 * Task 2 — Período custom: SavedPlans aplica periodStart/periodEnd de fato.
 *
 * - range filtra a lista (plan-date 'custom' compara com o range);
 * - onFilterChange devolve as strings YYYY-MM-DD para setCustomPeriod
 *   (sem new Date(), sem descartar os limites vindos do Aplicar);
 * - chip de preset (periodStart/periodEnd undefined) NÃO toca setCustomPeriod;
 * - recentSearches + onRemoveRecentSearch chegam na UnifiedSearchBar.
 *
 * Técnica: render real via ReactDOMServer.renderToString com stubs de
 * window.* (mesmo setup de savedplans-filters.test.js), flag ON.
 */
const fs = require('fs');
const path = require('path');

const React = require('react');
const ReactDOMServer = require('react-dom/server');

// ---- 1. plan-date.js via fs+eval ----
const planDateSrc = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/plan-date.js'),
  'utf8'
);
eval(planDateSrc);

// ---- 2. stubs da pilha moderna ----
window.NEW_FILTERS_ENABLED = true;

// Mock useMediaQuery para desktop (>=1024px)
window.useMediaQuery = function useMediaQueryStub(query) {
  if (query === '(min-width: 1024px)') return true; // isDesktop
  if (query === '(max-width: 767px)') return false; // isMobile
  if (query === '(min-width: 768px) and (max-width: 1023px)') return false; // isTablet
  return false;
};

window.PageHero = function PageHeroStub(p) {
  return React.createElement('div', null, p.title);
};

window.FilterProvider = function FilterProviderStub({ children }) {
  return React.createElement(React.Fragment, null, children);
};

const setCustomPeriod = jest.fn();
const ctxActions = {
  setSearch: jest.fn(),
  toggleDiscipline: jest.fn(),
  toggleClass: jest.fn(),
  setSort: jest.fn(),
  setPeriod: jest.fn(),
  setCustomPeriod,
  clearAll: jest.fn(),
  toggleSidebar: jest.fn(),
  toggleSection: jest.fn(),
  addRecentSearch: jest.fn(),
  clearRecentSearches: jest.fn(),
  savePreset: jest.fn(),
  loadPreset: jest.fn(),
  deletePreset: jest.fn(),
  renamePreset: jest.fn(),
};

const ctxState = {
  search: '',
  disciplines: [],
  classes: [],
  sort: 'recentes',
  period: 'custom',
  customPeriod: { start: '2026-02-10', end: '2026-02-20' },
  sidebarCollapsed: false,
  collapsedSections: new Set(),
  recentSearches: ['geografia'],
  presets: [],
};

window.useFilters = function useFiltersStub() {
  return { state: ctxState, actions: ctxActions };
};

let sidebarProps = null;
let searchBarProps = null;
window.FilterSidebar = function FilterSidebarStub(props) {
  sidebarProps = props;
  return null;
};
// Filtros vivem dentro do popover ancorado na busca (tela limpa):
// o popover repassa tudo ao FilterSidebar interno.
window.FilterPopover = function FilterPopoverStub(props) {
  const { isOpen, onClose, children, ...sidebarPropsInner } = props;
  if (!isOpen) {
    // Mesmo fechado, expõe as props para os testes de wiring do adaptador.
    sidebarProps = sidebarPropsInner;
    return null;
  }
  return React.createElement(window.FilterSidebar, sidebarPropsInner);
};
window.UnifiedSearchBar = function UnifiedSearchBarStub(props) {
  searchBarProps = props;
  return null;
};

// ---- 3. SavedPlans (canônico: app/static/js/views/) ----
require('../app/static/js/views/SavedPlans.jsx');

// ---- fixture: range 10/02/2026 – 20/02/2026 ----
const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: '2026-02-15', duracao: '50 min', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: '2026-02-10', duracao: '50 min', habilidades: [] },
  { id: 'p3', tema: 'Cacto', disciplina: 'História', serie: '2º Ano', class_name: 'Turma A', data: '2026-02-21', duracao: '50 min', habilidades: [] },
  { id: 'p4', tema: 'Duna', disciplina: 'Matemática', serie: '1º Ano', class_name: 'Turma B', data: 'lixo', duracao: '50 min', habilidades: [] },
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

function renderHtml() {
  sidebarProps = null;
  searchBarProps = null;
  return ReactDOMServer.renderToString(React.createElement(window.SavedPlans, baseProps({})));
}

function idx(html, tema) {
  return html.indexOf('>' + tema + '<');
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('SavedPlans — período custom (Task 2)', () => {
  test('range filtra: só planos dentro do range ficam visíveis (sem data parseável continua visível)', () => {
    const html = renderHtml();
    // dentro do range 10–20/02/2026
    expect(idx(html, 'Abelha') > -1).toBe(true);
    expect(idx(html, 'Baleia') > -1).toBe(true);
    // fora do range
    expect(idx(html, 'Cacto')).toBe(-1);
    // data inválida: visível em 'custom' (brief: manter visíveis)
    expect(idx(html, 'Duna') > -1).toBe(true);
  });

  test('input devolve o range atual: activeFilters.periodStart/periodEnd são as strings YYYY-MM-DD', () => {
    renderHtml();
    expect(sidebarProps).not.toBeNull();
    expect(sidebarProps.activeFilters.period).toBe('custom');
    expect(sidebarProps.activeFilters.periodStart).toBe('2026-02-10');
    expect(sidebarProps.activeFilters.periodEnd).toBe('2026-02-20');
    expect(typeof sidebarProps.activeFilters.periodStart).toBe('string');
    expect(typeof sidebarProps.activeFilters.periodEnd).toBe('string');
  });

  test('onFilterChange com periodStart/periodEnd aplica as strings recebidas em setCustomPeriod', () => {
    renderHtml();
    sidebarProps.onFilterChange({
      period: 'custom',
      periodStart: '2026-03-01',
      periodEnd: '2026-03-31',
    });
    expect(setCustomPeriod).toHaveBeenCalledTimes(1);
    const arg = setCustomPeriod.mock.calls[0][0];
    expect(arg).toEqual({ start: '2026-03-01', end: '2026-03-31' });
    expect(typeof arg.start).toBe('string');
    expect(typeof arg.end).toBe('string');
  });

  test('chip de preset (periodStart/periodEnd undefined) NÃO toca setCustomPeriod', () => {
    renderHtml();
    sidebarProps.onFilterChange({ period: '7d', periodStart: undefined, periodEnd: undefined });
    expect(setCustomPeriod).not.toHaveBeenCalled();

    sidebarProps.onFilterChange({ period: 'hoje' });
    expect(setCustomPeriod).not.toHaveBeenCalled();
  });

  test('UnifiedSearchBar com dropdown desligado (só filtros): recentSearches=[]', () => {
    renderHtml();
    expect(searchBarProps).not.toBeNull();
    // Sem botão e sem dropdown de sugestões: o clique na busca abre só o
    // painel de filtros — recentSearches vai vazio no caminho moderno.
    expect(searchBarProps.recentSearches).toEqual([]);
    expect(searchBarProps.suggestions).toEqual({ disciplines: [], classes: [], skills: [] });
    expect(typeof searchBarProps.onRemoveRecentSearch).toBe('function');
  });
});
