/**
 * Botão "Fechar filtros" — clicar no X fecha e o painel PERMANECE fechado.
 *
 * Regressão: fechar devolvia o foco ao campo de busca (cleanup do
 * FilterPopover/FocusTrap) e o onFocus do wrapper da busca
 * (handleSearchFocus) reabria o painel na mesma hora — loop
 * fecha → refoco programático → reabre. O usuário percebe como
 * "o botão fechar não funciona".
 *
 * Pilha REAL (sem stubs de popover/sheet): é nela que mora o loop.
 *
 * Nota de ambiente: usa react-dom puro (createRoot + act + eventos
 * nativos) em vez de @testing-library/react, que não está instalado
 * neste workspace.
 */
const React = require('react');
const ReactDOMClient = require('react-dom/client');
const { act } = require('react');

global.React = React;
global.IS_REACT_ACT_ENVIRONMENT = true;

// utils de data compartilhados (window.parsePlanDate/formatPlanDate/...)
require('../app/static/js/utils/plan-date.js');

// ---- viewport controlada (o hook é capturado no load do módulo) ----
let viewport = 'desktop';
window.useMediaQuery = function useMediaQueryStub(query) {
  if (query.indexOf('min-width: 1024px') > -1) return viewport === 'desktop';
  if (query.indexOf('max-width: 767px') > -1) return viewport === 'mobile';
  if (query.indexOf('min-width: 768px') > -1) return viewport === 'tablet';
  return false;
};

// ---- context de filtros stub (caminho moderno), espelha SavedPlansStates ----
const filterState = {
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
};

const FilterContext = React.createContext(null);

function FilterProviderStub({ children }) {
  const [, setTick] = React.useState(0);
  const forceUpdate = React.useCallback(() => setTick((t) => t + 1), []);
  const actions = {
    setSearch: (v) => { filterState.search = v; forceUpdate(); },
    toggleDiscipline: (d) => { const i = filterState.disciplines.indexOf(d); if (i >= 0) filterState.disciplines.splice(i, 1); else filterState.disciplines.push(d); forceUpdate(); },
    toggleClass: (c) => { const i = filterState.classes.indexOf(c); if (i >= 0) filterState.classes.splice(i, 1); else filterState.classes.push(c); forceUpdate(); },
    setSort: (s) => { filterState.sort = s; forceUpdate(); },
    setPeriod: (p) => { filterState.period = p; forceUpdate(); },
    setCustomPeriod: (cp) => { filterState.customPeriod = cp; forceUpdate(); },
    clearAll: () => { filterState.search = ''; filterState.disciplines = []; filterState.classes = []; filterState.sort = 'recentes'; filterState.period = 'todos'; filterState.customPeriod = null; forceUpdate(); },
    toggleSidebar: () => {},
    toggleSection: () => {},
    addRecentSearch: () => {},
    clearRecentSearches: () => { filterState.recentSearches = []; forceUpdate(); },
    savePreset: () => {},
    loadPreset: () => {},
    deletePreset: () => {},
    renamePreset: () => {},
  };
  return React.createElement(FilterContext.Provider, { value: { state: filterState, actions } }, children);
}

window.FilterProvider = FilterProviderStub;
window.useFilters = function useFiltersStub() {
  const context = React.useContext(FilterContext);
  if (!context) throw new Error('useFilters must be used within FilterProvider');
  return context;
};

// ---- pilha de filtros REAL (popover + sheet + sidebar) ----
require('../app/static/js/components/filters/FilterSection.jsx');
require('../app/static/js/components/filters/FilterChip.jsx');
require('../app/static/js/components/filters/FilterSidebar.jsx');
require('../app/static/js/components/filters/ActiveFiltersBar.jsx');
require('../app/static/js/components/filters/MobileFilterSheet.jsx');
require('../app/static/js/components/filters/FilterPopover.jsx');

// ---- view sob teste (captura window.* acima no load) ----
require('../app/static/js/views/SavedPlans.jsx');

const noop = () => {};

const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: '2026-10-01', duracao: '50 min', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: '2026-10-02', duracao: '50 min', habilidades: [] },
];

function baseProps(overrides) {
  return Object.assign(
    {
      currentView: 'planos',
      setCurrentView: jest.fn(),
      savedPlans: PLANS,
      setSavedPlans: noop,
      savedPlansSearch: '',
      setSavedPlansSearch: jest.fn(),
      savedPlansFilterDisc: 'todas',
      setSavedPlansFilterDisc: noop,
      savedPlansFilterClass: 'todas',
      setSavedPlansFilterClass: noop,
      savedPlansSort: 'recentes',
      setSavedPlansSort: noop,
      savedPlansDateFilter: 'todos',
      setSavedPlansDateFilter: noop,
      classesList: [{ id: 'a', name: 'Turma A' }, { id: 'b', name: 'Turma B' }],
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
      NEW_FILTERS_ENABLED: true,
    },
    overrides
  );
}

const SEARCH_PLACEHOLDER = 'Buscar por tema, disciplina, série ou habilidade...';

let container = null;
let root = null;

function renderPlans(overrides) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = ReactDOMClient.createRoot(container);
  act(() => {
    root.render(React.createElement(window.SavedPlans, baseProps(overrides)));
  });
}

function focusSearchbox() {
  const searchbox = container.querySelector(`input[placeholder="${SEARCH_PLACEHOLDER}"]`);
  expect(searchbox).not.toBeNull();
  act(() => {
    // React onFocus escuta focusin na raiz: dispara o handleSearchFocus real
    searchbox.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }));
  });
  return searchbox;
}

function clickCloseIn(panel) {
  const closeBtn = Array.from(panel.querySelectorAll('button')).find(
    (b) => b.getAttribute('aria-label') === 'Fechar filtros'
  );
  expect(closeBtn).toBeTruthy();
  act(() => {
    closeBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  });
}

function resetFilterState() {
  filterState.search = '';
  filterState.disciplines = [];
  filterState.classes = [];
  filterState.sort = 'recentes';
  filterState.period = 'todos';
  filterState.customPeriod = null;
  filterState.collapsedSections = new Set();
  filterState.recentSearches = [];
  filterState.presets = [];
}

afterEach(() => {
  if (root) act(() => { root.unmount(); });
  if (container && container.parentNode) container.parentNode.removeChild(container);
  root = null;
  container = null;
  viewport = 'desktop';
  delete window.NEW_FILTERS_ENABLED;
  resetFilterState();
});

describe('Fechar filtros — X fecha e o painel permanece fechado', () => {
  test('desktop: X fecha o popover e o refoco pós-fechamento não reabre', () => {
    viewport = 'desktop';
    window.NEW_FILTERS_ENABLED = true;
    renderPlans();

    // Referência: desktop abre pelo botão Filtros; foco na busca não abre
    const searchbox = focusSearchbox();
    expect(document.getElementById('saved-plans-filter-popover')).toBeNull();
    const trigger = document.getElementById('saved-plans-filter-trigger');
    expect(trigger).not.toBeNull();
    act(() => {
      trigger.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(document.getElementById('saved-plans-filter-popover')).not.toBeNull();

    // Clica no X dentro do popover
    clickCloseIn(document.getElementById('saved-plans-filter-popover'));

    // Fecha...
    expect(document.getElementById('saved-plans-filter-popover')).toBeNull();

    // ...e permanece fechado mesmo quando a busca recebe foco logo em
    // seguida (é o que o cleanup de foco do popover faz em produção)
    act(() => {
      searchbox.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }));
    });
    expect(document.getElementById('saved-plans-filter-popover')).toBeNull();
  });

  test('mobile: X fecha a sheet e o refoco pós-fechamento não reabre', () => {
    viewport = 'mobile';
    window.NEW_FILTERS_ENABLED = true;
    renderPlans();

    const searchbox = focusSearchbox();
    expect(document.getElementById('saved-plans-filter-sheet')).not.toBeNull();

    clickCloseIn(document.getElementById('saved-plans-filter-sheet'));

    expect(document.getElementById('saved-plans-filter-sheet')).toBeNull();

    act(() => {
      searchbox.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }));
    });
    expect(document.getElementById('saved-plans-filter-sheet')).toBeNull();
  });

  test('caminho normal intacto: botão Filtros abre; foco na busca não (desktop)', () => {
    viewport = 'desktop';
    window.NEW_FILTERS_ENABLED = true;
    renderPlans();

    expect(document.getElementById('saved-plans-filter-popover')).toBeNull();
    focusSearchbox();
    expect(document.getElementById('saved-plans-filter-popover')).toBeNull();
    const trigger = document.getElementById('saved-plans-filter-trigger');
    act(() => {
      trigger.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(document.getElementById('saved-plans-filter-popover')).not.toBeNull();
  });
});
