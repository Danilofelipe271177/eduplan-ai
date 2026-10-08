/**
 * Task 2 (F2) — FilterProvider resiliente a localStorage corrompido.
 *
 * RED: storage corrompido nunca pode derrubar o Provider (tela branca).
 * - `eduplan:recent-searches` = '{bad json' (JSON.parse lança SyntaxError)
 * - presets: chave do plano `eduplan:filter-presets` = 'undefined' + chave
 *   real `eduplan:saved-presets` = '{corrompido'
 * Monta <FilterProvider>, espera render sem throw e fallbacks [].
 *
 * Cobertura extra do mesmo fix:
 * - `loadFilterPresets()` exportado de useFilterPresets retorna [] com
 *   storage corrompido (nunca lança).
 * - presets válidos no storage hidratam `state.presets` no mount.
 */
const React = require('react');
const { render, act } = require('@testing-library/react');

const RECENT_KEY = 'eduplan:recent-searches';
// Chave citada no plano (legada/inexistente) + chave real do hook.
const PRESETS_KEY_PLAN = 'eduplan:filter-presets';
const PRESETS_KEY_REAL = 'eduplan:saved-presets';

const { FilterProvider, useFilters } = require('../../app/static/js/context/FilterContext');
const presetsModule = require('../../app/static/js/hooks/useFilterPresets');

function Probe() {
  const { state } = useFilters();
  return React.createElement(
    'div',
    null,
    React.createElement('span', { 'data-testid': 'recent' }, state.recentSearches.join('|')),
    React.createElement('span', { 'data-testid': 'presets' }, String(state.presets.length)),
    React.createElement(
      'span',
      { 'data-testid': 'preset-names' },
      state.presets.map((p) => p.name).join('|')
    )
  );
}

function mountProvider() {
  return render(React.createElement(FilterProvider, null, React.createElement(Probe)));
}

beforeEach(() => {
  localStorage.removeItem(RECENT_KEY);
  localStorage.removeItem(PRESETS_KEY_PLAN);
  localStorage.removeItem(PRESETS_KEY_REAL);
});

describe('FilterContext — storage corrompido (Task 2)', () => {
  test('localStorage corrompido: Provider monta sem throw, recentSearches==[] e presets==[]', () => {
    localStorage.setItem(RECENT_KEY, '{bad json');
    localStorage.setItem(PRESETS_KEY_PLAN, 'undefined');
    localStorage.setItem(PRESETS_KEY_REAL, '{corrompido');

    let view;
    expect(() => {
      view = mountProvider();
    }).not.toThrow();
    expect(view.getByTestId('recent').textContent).toBe('');
    expect(view.getByTestId('presets').textContent).toBe('0');
    view.unmount();
  });

  test('loadFilterPresets() nunca lança: storage corrompido retorna []', () => {
    localStorage.setItem(PRESETS_KEY_REAL, '{corrompido');
    expect(typeof presetsModule.loadFilterPresets).toBe('function');
    let result;
    expect(() => {
      result = presetsModule.loadFilterPresets();
    }).not.toThrow();
    expect(result).toEqual([]);
  });

  test('presets válidos no storage hidratam state.presets no mount', () => {
    const stored = [
      {
        id: 'preset-1',
        name: 'Preset Existente',
        filters: { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' },
        createdAt: new Date().toISOString(),
        shortcut: 1,
      },
    ];
    localStorage.setItem(PRESETS_KEY_REAL, JSON.stringify(stored));

    const view = mountProvider();
    expect(view.getByTestId('presets').textContent).toBe('1');
    expect(view.getByTestId('preset-names').textContent).toBe('Preset Existente');
    view.unmount();
  });
});
