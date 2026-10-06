/**
 * Task 2 — Histórico recente: addRecentSearch persiste em
 * localStorage['eduplan:recent-searches'] (mesma chave/formato do
 * useRecentSearches) e sobrevive a "reload" (novo mount do FilterProvider).
 *
 * Sem mocks de módulo: usa o localStorage real do jsdom para provar
 * escrita + leitura entre mounts.
 */
const React = require('react');
const { render, act } = require('@testing-library/react');

const STORAGE_KEY = 'eduplan:recent-searches';

const { FilterProvider, useFilters } = require('../../app/static/js/context/FilterContext');
const { useRecentSearches } = require('../../app/static/js/hooks/useRecentSearches');

function Probe() {
  const { state, actions } = useFilters();
  return React.createElement(
    'div',
    null,
    React.createElement('span', { 'data-testid': 'recent' }, state.recentSearches.join('|')),
    React.createElement('button', { onClick: () => actions.addRecentSearch('geografia') }, 'add'),
    React.createElement('button', { onClick: () => actions.addRecentSearch('frações') }, 'add2'),
    React.createElement('button', { onClick: () => actions.clearRecentSearches() }, 'clear')
  );
}

function mountProvider() {
  return render(React.createElement(FilterProvider, null, React.createElement(Probe)));
}

function click(view, label) {
  act(() => {
    view.getByText(label).click();
  });
}

beforeEach(() => {
  localStorage.removeItem(STORAGE_KEY);
});

describe('FilterContext — recentSearches persistido (Task 2)', () => {
  test('addRecentSearch grava em localStorage["eduplan:recent-searches"] com timestamp', () => {
    const view = mountProvider();
    click(view, 'add');

    expect(view.getByTestId('recent').textContent).toBe('geografia');

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].value).toBe('geografia');
    expect(typeof stored[0].timestamp).toBe('number');
  });

  test('histórico sobrevive a reload: novo mount do FilterProvider lê o storage', () => {
    const first = mountProvider();
    click(first, 'add');
    click(first, 'add2');
    first.unmount();

    const second = mountProvider();
    expect(second.getByTestId('recent').textContent).toBe('frações|geografia');
    second.unmount();
  });

  test('mount sem alterações não apaga histórico existente (sem clobber no hydration)', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ value: 'frações', timestamp: Date.now() }])
    );
    mountProvider();
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].value).toBe('frações');
  });

  test('useRecentSearches lê o que o FilterProvider gravou (mesma chave/formato)', () => {
    const first = mountProvider();
    click(first, 'add');
    first.unmount();

    const { result } = renderReactHook();
    expect(result.current.recentSearches).toEqual(['geografia']);
  });

  test('clearRecentSearches limpa estado e storage', () => {
    const view = mountProvider();
    click(view, 'add');
    click(view, 'clear');
    expect(view.getByTestId('recent').textContent).toBe('');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored === null || stored.length === 0).toBe(true);
  });
});

// renderHook isolado para não misturar ordem de hooks com o restante.
function renderReactHook() {
  const { renderHook } = require('@testing-library/react');
  return renderHook(() => useRecentSearches());
}
