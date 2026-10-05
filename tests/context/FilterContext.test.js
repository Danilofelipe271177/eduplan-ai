const fs = require('fs');
const path = require('path');
const React = require('react');
const ReactDOMServer = require('react-dom/server');

const planDateSrc = fs.readFileSync(
  path.join(__dirname, '../../app/static/js/utils/plan-date.js'),
  'utf8'
);
eval(planDateSrc);

window.PageHero = function PageHeroStub(p) {
  return React.createElement('div', null, p.title);
};
window.FilterContext = { Provider: ({ children }) => children };
window.FilterProvider = function FilterProviderStub({ children, initialState = {}, classesList = [] }) {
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
global.React = React;

require('../../app/static/js/views/SavedPlans.jsx');

// Datas relativas a hoje (fixture imune a date-drift; janela '7d' = hoje-6..hoje)
function isoDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + dd;
}

const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: isoDaysAgo(2), duracao: '50 min', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: isoDaysAgo(3), duracao: '50 min', habilidades: [] },
  { id: 'p3', tema: 'Cacto', disciplina: 'História', serie: '2º Ano', class_name: 'Turma A', data: isoDaysAgo(6), duracao: '50 min', habilidades: [] },
  { id: 'p4', tema: 'Duna', disciplina: 'Matemática', serie: '1º Ano', class_name: 'Turma B', data: isoDaysAgo(22), duracao: '50 min', habilidades: [] },
  { id: 'p5', tema: 'Estrela', disciplina: 'Ciências', serie: '2º Ano', class_name: 'Turma A', data: isoDaysAgo(42), duracao: '50 min', habilidades: [] },
  { id: 'p6', tema: 'Foguete', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma B', data: 'Hoje', duracao: '50 min', habilidades: [] },
  { id: 'p7', tema: 'Girassol', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma A', data: 'lixo', duracao: '50 min', habilidades: [] },
  { id: 'p8', tema: 'Hipopotamo', disciplina: 'História', serie: '3º Ano', class_name: 'Turma B', data: isoDaysAgo(12), duracao: '50 min', habilidades: [] },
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

function expectOrder(html, temas) {
  let prev = -1;
  temas.forEach((t) => {
    const i = idx(html, t);
    expect(i > -1).toBe(true);
    expect(i > prev).toBe(true);
    prev = i;
  });
}

describe('SavedPlans — legacy mode (NEW_FILTERS_ENABLED=false)', () => {
  test('renders without new filter context', () => {
    const html = renderHtml({});
    expectPresent(html, ['Abelha', 'Baleia', 'Cacto', 'Duna', 'Estrela', 'Foguete', 'Girassol', 'Hipopotamo']);
  });

  test('legacy search prop works', () => {
    const html = renderHtml({ savedPlansSearch: 'abelha' });
    expectPresent(html, ['Abelha']);
    expectAbsent(html, ['Baleia', 'Cacto', 'Duna', 'Estrela', 'Foguete', 'Girassol', 'Hipopotamo']);
  });

  test('legacy disciplina filter works', () => {
    const html = renderHtml({ savedPlansFilterDisc: 'Matemática' });
    expectPresent(html, ['Abelha', 'Duna', 'Foguete']);
    expectAbsent(html, ['Baleia', 'Cacto', 'Estrela', 'Girassol', 'Hipopotamo']);
  });

  test('legacy turma filter works', () => {
    const html = renderHtml({ savedPlansFilterClass: 'a' });
    expectPresent(html, ['Abelha', 'Cacto', 'Estrela', 'Girassol']);
    expectAbsent(html, ['Baleia', 'Duna', 'Foguete', 'Hipopotamo']);
  });

  test('legacy sort works', () => {
    const html = renderHtml({ savedPlansSort: 'az', savedPlansDateFilter: 'todos' });
    expectOrder(html, ['Abelha', 'Baleia', 'Cacto', 'Duna', 'Estrela', 'Foguete', 'Girassol', 'Hipopotamo']);
  });

  test('legacy date filter works', () => {
    const html = renderHtml({ savedPlansDateFilter: '7d' });
    expectPresent(html, ['Abelha', 'Baleia', 'Cacto', 'Foguete']);
    expectAbsent(html, ['Duna', 'Estrela', 'Girassol', 'Hipopotamo']);
  });
});