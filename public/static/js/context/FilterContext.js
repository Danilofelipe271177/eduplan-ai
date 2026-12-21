"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.FilterContext = void 0;
exports.FilterProvider = FilterProvider;
exports.SORT_KEYS = exports.PERIOD_KEYS = exports.INITIAL_STATE = void 0;
exports.filterReducer = filterReducer;
exports.useFilters = useFilters;
var _useRecentSearches = require("../hooks/useRecentSearches");
var _useFilterPresets = require("../hooks/useFilterPresets");
const {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useMemo,
  useCallback,
  useRef
} = React;

// Task 2 — histórico recente: mesmos helpers do useRecentSearches (mesma
// chave 'eduplan:recent-searches', mesmo formato {value, timestamp}) para
// addRecentSearch persistir e o estado hidratar em cada mount ("reload").

const FilterContext = exports.FilterContext = createContext(null);

// Task 10 — Bug 2: useURLSync (hooks/useURLSync.js) nunca era chamado, então
// disc=/q= da URL não restauravam estado nem atualizavam a URL (E2E 2/6).
// Capturado no eval do módulo (ordem do bundle: hooks antes do context) para
// que a identidade do hook seja estável — ordem de hooks nunca muda depois.
const useURLSyncHook = typeof window !== 'undefined' && typeof window.useURLSync === 'function' ? window.useURLSync : function useURLSyncUnavailable() {
  return {
    serializeFilters: () => new URLSearchParams(),
    parseFilters: () => ({})
  };
};
const SORT_KEYS = exports.SORT_KEYS = ['recentes', 'antigos', 'az', 'za', 'disciplina', 'serie'];
const PERIOD_KEYS = exports.PERIOD_KEYS = ['todos', 'hoje', '7d', '30d', 'mes', 'custom'];
const INITIAL_STATE = exports.INITIAL_STATE = {
  search: '',
  disciplines: [],
  classes: [],
  sort: 'recentes',
  period: 'todos',
  customPeriod: null,
  sidebarCollapsed: false,
  collapsedSections: new Set(),
  recentSearches: [],
  presets: []
};
function filterReducer(state, action) {
  switch (action.type) {
    case 'SET_SEARCH':
      return {
        ...state,
        search: action.payload
      };
    case 'TOGGLE_DISCIPLINE':
      {
        const discipline = action.payload;
        const disciplines = state.disciplines.includes(discipline) ? state.disciplines.filter(d => d !== discipline) : [...state.disciplines, discipline];
        return {
          ...state,
          disciplines
        };
      }
    case 'TOGGLE_CLASS':
      {
        const cls = action.payload;
        const classes = state.classes.includes(cls) ? state.classes.filter(c => c !== cls) : [...state.classes, cls];
        return {
          ...state,
          classes
        };
      }
    case 'SET_SORT':
      return SORT_KEYS.includes(action.payload) ? {
        ...state,
        sort: action.payload
      } : state;
    case 'SET_PERIOD':
      return PERIOD_KEYS.includes(action.payload) ? {
        ...state,
        period: action.payload
      } : state;
    case 'SET_CUSTOM_PERIOD':
      return {
        ...state,
        customPeriod: action.payload,
        period: 'custom'
      };
    case 'CLEAR_ALL':
      return {
        ...state,
        search: '',
        disciplines: [],
        classes: [],
        sort: 'recentes',
        period: 'todos',
        customPeriod: null
      };
    case 'TOGGLE_SIDEBAR':
      return {
        ...state,
        sidebarCollapsed: !state.sidebarCollapsed
      };
    case 'TOGGLE_SECTION':
      {
        const section = action.payload;
        const collapsedSections = new Set(state.collapsedSections);
        if (collapsedSections.has(section)) {
          collapsedSections.delete(section);
        } else {
          collapsedSections.add(section);
        }
        return {
          ...state,
          collapsedSections
        };
      }
    case 'SET_RECENT_SEARCHES':
      return {
        ...state,
        recentSearches: action.payload
      };
    case 'ADD_RECENT_SEARCH':
      {
        const search = action.payload.trim();
        if (!search) return state;
        const recentSearches = [search, ...state.recentSearches.filter(s => s !== search)].slice(0, 10);
        return {
          ...state,
          recentSearches
        };
      }
    case 'CLEAR_RECENT_SEARCHES':
      return {
        ...state,
        recentSearches: []
      };
    case 'SET_PRESETS':
      return {
        ...state,
        presets: action.payload
      };
    case 'SAVE_PRESET':
      {
        const {
          name,
          filters,
          shortcut
        } = action.payload;
        const newPreset = {
          id: `preset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name,
          filters,
          createdAt: Date.now(),
          shortcut
        };
        return {
          ...state,
          presets: [...state.presets, newPreset]
        };
      }
    case 'RENAME_PRESET':
      {
        // Task 2 — renomear altera nome/atalho da MESMA preset (não cria outra).
        const {
          id,
          name,
          shortcut
        } = action.payload;
        if (!name || !name.trim()) return state;
        const presets = state.presets.map(p => p.id === id ? {
          ...p,
          name: name.trim(),
          shortcut
        } : p);
        return {
          ...state,
          presets
        };
      }
    case 'DELETE_PRESET':
      {
        const presets = state.presets.filter(p => p.id !== action.payload);
        return {
          ...state,
          presets
        };
      }
    case 'LOAD_PRESET':
      {
        const preset = state.presets.find(p => p.id === action.payload);
        if (!preset) return state;
        return {
          ...state,
          search: preset.filters.search || '',
          disciplines: preset.filters.disciplines || [],
          classes: preset.filters.classes || [],
          sort: preset.filters.sort || 'recentes',
          period: preset.filters.period || 'todos',
          customPeriod: preset.filters.customPeriod || null
        };
      }
    default:
      return state;
  }
}

// Task 2 (F2) — initializer resiliente: cada loader tem try/catch próprio e
// cai em [] se o storage estiver corrompido (JSON.parse de '{bad json' ou
// 'undefined' lança SyntaxError). Shape do state inalterado.
function initFilterState(preloaded) {
  let recentSearches = [];
  let presets = [];
  try {
    recentSearches = (0, _useRecentSearches.loadRecentSearches)();
  } catch (e) {
    console.warn('[FilterProvider] Failed to hydrate recentSearches:', e);
    recentSearches = [];
  }
  try {
    presets = (0, _useFilterPresets.loadFilterPresets)();
  } catch (e) {
    console.warn('[FilterProvider] Failed to hydrate presets:', e);
    presets = [];
  }
  return {
    ...preloaded,
    recentSearches,
    presets
  };
}
function FilterProvider({
  children,
  initialState = {},
  classesList = []
}) {
  const [state, dispatch] = useReducer(filterReducer,
  // Hidratação: lê o histórico e os presets do localStorage em TODO mount
  // (recarregar a página = "reload" e os dados continuam lá).
  {
    ...INITIAL_STATE,
    ...initialState
  }, initFilterState);

  // Persistência: grava a lista a cada mudança real. A primeira passagem é a
  // hidratação acima — não regrava o storage que acabou de ser lido.
  const recentHydratedRef = useRef(state.recentSearches);
  useEffect(() => {
    if (recentHydratedRef.current === state.recentSearches) return;
    recentHydratedRef.current = state.recentSearches;
    if (state.recentSearches.length === 0) (0, _useRecentSearches.clearRecentSearches)();else (0, _useRecentSearches.saveRecentSearches)(state.recentSearches);
  }, [state.recentSearches]);
  const debounceRef = useRef(null);
  useEffect(() => {
    const handleKeyDown = e => {
      if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
      if (e.altKey && e.key >= '1' && e.key <= '9') {
        const shortcutNum = parseInt(e.key, 10);
        const preset = state.presets.find(p => p.shortcut === shortcutNum);
        if (preset) {
          e.preventDefault();
          dispatch({
            type: 'LOAD_PRESET',
            payload: preset.id
          });
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [state.presets]);
  const actions = useMemo(() => ({
    setSearch: value => dispatch({
      type: 'SET_SEARCH',
      payload: value
    }),
    toggleDiscipline: discipline => dispatch({
      type: 'TOGGLE_DISCIPLINE',
      payload: discipline
    }),
    toggleClass: cls => dispatch({
      type: 'TOGGLE_CLASS',
      payload: cls
    }),
    setSort: sort => dispatch({
      type: 'SET_SORT',
      payload: sort
    }),
    setPeriod: period => dispatch({
      type: 'SET_PERIOD',
      payload: period
    }),
    setCustomPeriod: period => dispatch({
      type: 'SET_CUSTOM_PERIOD',
      payload: period
    }),
    clearAll: () => dispatch({
      type: 'CLEAR_ALL'
    }),
    toggleSidebar: () => dispatch({
      type: 'TOGGLE_SIDEBAR'
    }),
    toggleSection: section => dispatch({
      type: 'TOGGLE_SECTION',
      payload: section
    }),
    addRecentSearch: search => dispatch({
      type: 'ADD_RECENT_SEARCH',
      payload: search
    }),
    clearRecentSearches: () => dispatch({
      type: 'CLEAR_RECENT_SEARCHES'
    }),
    savePreset: (name, filters, shortcut) => dispatch({
      type: 'SAVE_PRESET',
      payload: {
        name,
        filters,
        shortcut
      }
    }),
    loadPreset: payload => {
      // Task 10 — Bug 1: chamadores passam o OBJETO preset
      // (FilterSidebar.jsx:458, SavedFilterPresets.jsx:39) mas o reducer
      // comparava p.id === payload. Normaliza para id aceitando os dois.
      const id = typeof payload === 'object' && payload !== null ? payload.id : payload;
      dispatch({
        type: 'LOAD_PRESET',
        payload: id
      });
    },
    deletePreset: id => dispatch({
      type: 'DELETE_PRESET',
      payload: id
    }),
    renamePreset: (id, name, shortcut) => dispatch({
      type: 'RENAME_PRESET',
      payload: {
        id,
        name,
        shortcut
      }
    })
  }), []);

  // Task 10 — Bug 2: sincroniza estado <-> URL (q=, disc=, turma=, sort=,
  // period=). useURLSyncHook é constante no escopo do módulo (ver topo), então
  // chamá-lo incondicionalmente preserva a ordem de hooks do FilterProvider.
  useURLSyncHook(state, actions);
  const value = useMemo(() => ({
    state,
    actions
  }), [state, actions]);
  return /*#__PURE__*/React.createElement(FilterContext.Provider, {
    value: value
  }, children);
}
function useFilters() {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error('useFilters must be used within a FilterProvider');
  }
  return context;
}
if (typeof window !== 'undefined') {
  window.FilterContext = FilterContext;
  window.FilterProvider = FilterProvider;
  window.useFilters = useFilters;
}
