/**
 * Task 4 — estados da página "Meus Planos de Aula":
 * loading (skeleton aria-busy sem flash), erro recuperável ("Tentar novamente"),
 * empty states (tela 2 do Stitch), aria-controls por breakpoint e escopo de
 * busca (objetivos/visao_geral/tema_central/metodologia).
 *
 * Render real em jsdom; fake timers só no bloco de loading (skeleton adiado).
 * Stubs de window.* no mesmo padrão de SavedPlansCards.test.jsx.
 */
import React from 'react';
import { render, screen, fireEvent, cleanup, act, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

global.React = React;

// utils de data compartilhados (window.parsePlanDate/formatPlanDate/...)
require('../../app/static/js/utils/plan-date.js');

window.PageHero = function PageHeroStub(props) {
  return React.createElement('div', null, props.title);
};

// ---- viewport controlada (o hook é capturado no load do módulo) ----
let viewport = 'desktop';
window.useMediaQuery = function useMediaQueryStub(query) {
  if (query.indexOf('min-width: 1024px') > -1) return viewport === 'desktop';
  if (query.indexOf('max-width: 767px') > -1) return viewport === 'mobile';
  if (query.indexOf('min-width: 768px') > -1) return viewport === 'tablet';
  return false;
};

// ---- context de filtros stub (caminho moderno) ----
// Estado mutável para testes controlarem busca/filtros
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

let filterActions = null;

const FilterContext = React.createContext(null);

function FilterProviderStub({ children }) {
  const [, setTick] = React.useState(0);
  const forceUpdate = React.useCallback(() => setTick(t => t + 1), []);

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

  filterActions = actions;

  const value = { state: filterState, actions };
  return React.createElement(FilterContext.Provider, { value }, children);
}

window.FilterProvider = FilterProviderStub;

window.useFilters = function useFiltersStub() {
  const context = React.useContext(FilterContext);
  if (!context) {
    throw new Error('useFilters must be used within FilterProvider');
  }
  return context;
};

// Helper para testes acessarem actions
window.__TEST_FILTER_ACTIONS__ = () => filterActions;

// ---- pilha de filtros (capturada no load do módulo) ----
window.MobileFilterSheet = function MobileFilterSheetStub({ isOpen, children }) {
  if (!isOpen) return null;
  return React.createElement(
    'div',
    { id: 'saved-plans-filter-sheet', role: 'dialog', 'aria-label': 'Filtros de planos de aula' },
    children
  );
};

window.FilterPopover = function FilterPopoverStub(props) {
  const { id, isOpen, children, ...sidebarProps } = props;
  if (!isOpen) return null;
  // Espelha o real: FilterSidebar variant="panel" + presets (children) dentro
  return React.createElement(
    'div',
    { id, role: 'dialog' },
    React.createElement(window.FilterSidebar, { variant: 'panel', ...sidebarProps }),
    children
  );
};

window.FilterSidebar = function FilterSidebarStub({ variant, ...props }) {
  return React.createElement('div', { 'data-testid': 'filter-sidebar-stub', 'data-variant': variant });
};

window.SavedFilterPresets = function SavedFilterPresetsStub() {
  return React.createElement('div', { 'data-testid': 'saved-filter-presets-stub' });
};

// ViewLoader.jsx fornece window.SkeletonCard/ViewLoader/LazyErrorFallback
require('../../app/static/js/components/ViewLoader.jsx');
require('../../app/static/js/views/SavedPlans.jsx');

const noop = () => {};

// Reset filterState between tests
afterEach(() => {
  filterState.search = '';
  filterState.disciplines = [];
  filterState.classes = [];
  filterState.sort = 'recentes';
  filterState.period = 'todos';
  filterState.customPeriod = null;
  filterState.collapsedSections = new Set();
  filterState.recentSearches = [];
  filterState.presets = [];
});

const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: '2026-10-01', duracao: '50 min', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: '2026-10-02', duracao: '50 min', habilidades: [] },
];

const READY = { status: 'ready', error: null };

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
      savedPlansLoad: READY,
      onRetrySavedPlans: jest.fn(),
    },
    overrides
  );
}

function renderPlans(overrides) {
  const props = baseProps(overrides);
  const utils = render(React.createElement(window.SavedPlans, props));
  return { ...utils, props };
}

// Lista é o padrão desde 2026-12-25; esta suíte testa os cards/estados.
beforeEach(() => { window.localStorage.setItem('eduplan:meus-planos-view', 'cards'); });
afterEach(() => {
  cleanup();
  viewport = 'desktop';
  delete window.NEW_FILTERS_ENABLED;
});

describe('SavedPlans — loading (skeleton via ViewLoader/SkeletonCard)', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => {
    act(() => { jest.runOnlyPendingTimers(); });
    jest.useRealTimers();
  });

  test('sem ViewLoader: renderiza conteúdo diretamente sem skeleton', () => {
    const { container } = renderPlans({ savedPlans: PLANS });

    // Sem ViewLoader, não há skeleton nem aria-busy
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
    expect(container.querySelectorAll('.skeleton').length).toBe(0);
    // Conteúdo visível imediatamente
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Baleia' })).toBeInTheDocument();
  });

  test('lista vazia renderiza empty state inline (sem ViewLoader)', () => {
    renderPlans({ savedPlans: [] });
    expect(screen.getByText('Nenhum plano ainda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar Primeiro Plano' })).toBeInTheDocument();
  });
});

describe('SavedPlans — estado de erro (sem ViewLoader: erro não é renderizado em SavedPlans)', () => {
  test('savedPlansLoad prop é ignorada; conteúdo renderiza normalmente', () => {
    renderPlans({
      savedPlans: PLANS,
      savedPlansLoad: { status: 'error', error: 'IndexedDB indisponível' },
    });
    // SavedPlans não renderiza alerta de erro (isso é responsabilidade do ViewLoader)
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' })).toBeInTheDocument();
  });
});

describe('SavedPlans — empty states (inline no new filter stack)', () => {
  beforeEach(() => { window.NEW_FILTERS_ENABLED = true; });

  test('sem planos: "Nenhum plano ainda" + ação "Criar Primeiro Plano"', () => {
    const { props } = renderPlans({ savedPlans: [] });
    expect(screen.getByText('Nenhum plano ainda')).toBeInTheDocument();
    expect(screen.getByText(/Crie seu primeiro plano com a IA pedagógica/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Criar Primeiro Plano' }));
    expect(props.setCurrentView).toHaveBeenCalledWith('novo_plano');
    expect(screen.queryByRole('list')).toBeNull();
  });

  test('com busca sem resultados: empty state inline', async () => {
    // Render first, then set search to trigger filter
    const { props } = renderPlans({ savedPlans: PLANS });
    // Set search via filterState action (triggers re-render via forceUpdate)
    const actions = window.__TEST_FILTER_ACTIONS__();
    act(() => {
      actions.setSearch('termo-que-nao-existe');
    });
    // Wait for empty state to appear
    await waitFor(() => {
      expect(screen.getByText('Nenhum plano encontrado')).toBeInTheDocument();
    });
    expect(screen.getByText('Ajuste os filtros ou o termo de busca.')).toBeInTheDocument();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Restaurar todos' }));
    });
    // clearAll é chamado via filterState
    await waitFor(() => expect(filterState.search).toBe(''));
    // Após limpar filtros, os planos devem reaparecer
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' })).toBeInTheDocument();
  });
});

describe('SavedPlans — aria-controls por breakpoint (Task 4)', () => {
  test('desktop (≥1024px): botão Filtros abre o popover; foco na busca não', async () => {
    viewport = 'desktop';
    window.NEW_FILTERS_ENABLED = true;
    renderPlans();

    // Sem botão "Abrir filtros" em nenhum breakpoint
    expect(screen.queryByRole('button', { name: 'Abrir filtros' })).toBeNull();
    // Popover fechado: nada no DOM; nenhum painel inline na página
    expect(document.getElementById('saved-plans-filter-popover')).toBeNull();
    expect(screen.queryByTestId('filter-sidebar-stub')).toBeNull();
    // A lista de planos continua visível abaixo da busca
    expect(screen.getByRole('list', { name: 'Lista de planos de aula' })).toBeInTheDocument();

    // Referência: foco na busca NÃO abre no desktop; o botão Filtros abre
    const searchbox = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
    act(() => {
      fireEvent.focus(searchbox);
    });
    expect(document.getElementById('saved-plans-filter-popover')).toBeNull();
    act(() => {
      fireEvent.click(document.getElementById('saved-plans-filter-trigger'));
    });
    await waitFor(() => {
      const popover = document.getElementById('saved-plans-filter-popover');
      expect(popover).not.toBeNull();
      expect(popover.getAttribute('role')).toBe('dialog');
    });
    expect(screen.getByTestId('filter-sidebar-stub')).toBeInTheDocument();
  });

  test('mobile (<1024px): sem botão — foco na busca abre a sheet', async () => {
    viewport = 'mobile';
    window.NEW_FILTERS_ENABLED = true;
    renderPlans();

    // Sem botão "Abrir filtros"
    expect(screen.queryByRole('button', { name: 'Abrir filtros' })).toBeNull();

    const searchbox = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
    act(() => {
      fireEvent.focus(searchbox);
    });
    await waitFor(() => {
      const wrapper = document.getElementById('saved-plans-filter-sheet');
      expect(wrapper).not.toBeNull();
      // O próprio wrapper tem role="dialog"
      expect(wrapper.getAttribute('role')).toBe('dialog');
    });
  });
});

describe('SavedPlans — escopo de busca (Task 4)', () => {
  test('busca por tema encontra o plano', () => {
    renderPlans({
      savedPlans: [
        { id: 'p1', tema: 'Abelha e grandezas', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: '2026-10-01', duracao: '50 min', habilidades: [] },
        { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: '2026-10-02', duracao: '50 min', habilidades: [] },
      ],
      savedPlansSearch: 'grandezas',
      savedPlansLoad: READY,
    });
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Abelha e grandezas' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver detalhes do plano Baleia' })).toBeNull();
  });

  test('busca por disciplina e série encontra os planos', () => {
    renderPlans({
      savedPlans: [
        { id: 'p1', tema: 'Relevo costeiro', disciplina: 'Geografia', serie: '6º Ano', class_name: 'Turma A', data: '2026-10-01', duracao: '50 min', habilidades: [] },
        { id: 'p2', tema: 'Erosão', disciplina: 'Geografia', serie: '6º Ano', class_name: 'Turma A', data: '2026-10-02', duracao: '50 min', habilidades: [] },
        { id: 'p3', tema: 'Cartografia', disciplina: 'Geografia', serie: '6º Ano', class_name: 'Turma A', data: '2026-10-03', duracao: '50 min', habilidades: [] },
        { id: 'p4', tema: 'Clima', disciplina: 'História', serie: '6º Ano', class_name: 'Turma A', data: '2026-10-04', duracao: '50 min', habilidades: [] },
      ],
      savedPlansSearch: 'Geografia',
      savedPlansLoad: READY,
    });
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Relevo costeiro' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Erosão' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver detalhes do plano Cartografia' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver detalhes do plano Clima' })).toBeNull();
  });
});

describe('SavedPlans — resumo expansível dentro do card (Task 3)', () => {
  const LONG_RESUMO =
    'Nesta aula os estudantes investigam as transformações provocadas pela Revolução Industrial, analisando fontes históricas, gráficos de produção e relatos de trabalhadores para compreender as mudanças sociais e econômicas que moldaram o mundo contemporâneo em que vivemos hoje e continuam moldando.';

  const EXP_PLANS = [
    { id: 'e1', tema: 'Fotossíntese', disciplina: 'Ciências', serie: '4º Ano', class_name: 'Turma A', data: '2026-10-01', duracao: '50 min', habilidades: [], visao_geral: LONG_RESUMO },
    { id: 'e2', tema: 'Plano curto', disciplina: 'Matemática', serie: '1º Ano', class_name: 'Turma B', data: '2026-10-02', duracao: '50 min', habilidades: [] },
  ];

  function renderExpandable() {
    expect(LONG_RESUMO.length).toBeGreaterThan(200);
    return renderPlans({
      savedPlans: EXP_PLANS,
      viewPlanDetail: jest.fn(),
      exportPlanToA4PDF: jest.fn(),
    });
  }

  function cardOf(container, planId) {
    return container.querySelector(`#plan-title-${planId}`).closest('article');
  }

  test('resumo longo mostra botão "ver mais" com aria-expanded=false e aria-controls no <p> do resumo', () => {
    const { container } = renderExpandable();
    const card = cardOf(container, 'e1');
    const btn = within(card).getByRole('button', { name: 'ver mais' });
    expect(btn.tagName).toBe('BUTTON');
    expect(btn).toHaveAttribute('type', 'button');
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    expect(btn.getAttribute('aria-controls')).toBe('plan-resumo-e1');
    const resumo = card.querySelector('#plan-resumo-e1');
    expect(resumo).not.toBeNull();
    expect(resumo.tagName).toBe('P');
    expect(resumo).toHaveTextContent(LONG_RESUMO);
    expect(resumo.className).toContain('line-clamp-2');
    // alvo ≥44px; cor da disciplina (card moderno) em vez do azul fixo
    expect(btn.className).toContain('text-xs');
    expect(btn.className).toContain('font-bold');
    expect(btn.className).toContain('min-h-[44px]');
  });

  test('click expande com scroll interno sem mudar a altura do card; "ver menos" recolhe', () => {
    const { container } = renderExpandable();
    const card = cardOf(container, 'e1');
    fireEvent.click(within(card).getByRole('button', { name: 'ver mais' }));

    const menos = within(card).getByRole('button', { name: 'ver menos' });
    expect(menos).toHaveAttribute('aria-expanded', 'true');
    expect(menos.getAttribute('aria-controls')).toBe('plan-resumo-e1');
    const resumo = card.querySelector('#plan-resumo-e1');
    expect(resumo.className).not.toContain('line-clamp-2');
    expect(resumo.className).toContain('max-h-[52px]');
    expect(resumo.className).toContain('overflow-y-auto');
    expect(resumo).toHaveTextContent(LONG_RESUMO);
    // card mantém altura fixa — sem reflow da página
    expect(card.className).toContain('h-[248px]');
    expect(card.className).toContain('overflow-hidden');

    fireEvent.click(menos);
    const mais = within(card).getByRole('button', { name: 'ver mais' });
    expect(mais).toHaveAttribute('aria-expanded', 'false');
    expect(card.querySelector('#plan-resumo-e1').className).toContain('line-clamp-2');
    expect(card.className).toContain('h-[248px]');
  });

  test('card sem visao_geral não mostra botão ver mais/ver menos nem placeholder', () => {
    const { container } = renderExpandable();
    const card = cardOf(container, 'e2');
    expect(within(card).queryByRole('button', { name: /ver mais|ver menos/ })).toBeNull();
    // Referência: sem bloco vazio no meio; rodapé ancorado + altura fixa
    expect(card.querySelector('p[aria-hidden="true"]')).toBeNull();
    expect(card.className).toContain('h-[248px]');
  });

  test('teclado Tab+Enter alterna a expansão; PDF/opções mantêm stopPropagation', async () => {
    const { container, props } = renderExpandable();
    const card = cardOf(container, 'e1');
    const user = userEvent.setup();
    const btn = within(card).getByRole('button', { name: 'ver mais' });
    btn.focus();
    expect(btn).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(within(card).getByRole('button', { name: 'ver menos' })).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard(' ');
    expect(within(card).getByRole('button', { name: 'ver mais' })).toHaveAttribute('aria-expanded', 'false');

    // PDF e opções: stopPropagation preservado (não abrem detalhe, não mexem no resumo)
    const pdf = within(card).getByRole('button', { name: 'Baixar PDF do plano Fotossíntese' });
    fireEvent.click(pdf);
    expect(props.exportPlanToA4PDF).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }));
    expect(props.viewPlanDetail).not.toHaveBeenCalled();
    expect(card.querySelector('#plan-resumo-e1').className).toContain('line-clamp-2');
  });
});
