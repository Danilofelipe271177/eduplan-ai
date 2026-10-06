const React = require('react');
const { render, act } = require('@testing-library/react');

// Task 2: o FilterContext importa os helpers de storage deste módulo — o mock
// precisa exportá-los (comportamento espelhado sobre o localStorage de teste).
jest.mock('../../app/static/js/hooks/useRecentSearches', () => {
  const STORAGE_KEY = 'eduplan:recent-searches';
  return {
    STORAGE_KEY,
    loadRecentSearches: () => {
      try {
        const stored = global.localStorage.getItem(STORAGE_KEY);
        if (!stored) return [];
        const parsed = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed.map(item => item.value) : [];
      } catch (e) {
        return [];
      }
    },
    saveRecentSearches: (searches) => {
      const now = Date.now();
      global.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(searches.map(value => ({ value, timestamp: now })))
      );
    },
    clearRecentSearches: () => {
      global.localStorage.removeItem(STORAGE_KEY);
    },
    useRecentSearches: () => ({ recentSearches: [], add: jest.fn(), getAll: () => [], clear: jest.fn() }),
  };
});

jest.mock('../../app/static/js/hooks/useURLSync', () => ({
  useURLSync: () => ({ serializeFilters: jest.fn(), parseFilters: jest.fn() }),
}));

global.localStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
};

const { FilterProvider, useFilters } = require('../../app/static/js/context/FilterContext');

function TestComponent() {
  const { state, actions } = useFilters();
  return (
    <div>
      <span data-testid="search">{state.search}</span>
      <span data-testid="disciplines">{state.disciplines.join(',')}</span>
      <span data-testid="classes">{state.classes.join(',')}</span>
      <span data-testid="sort">{state.sort}</span>
      <span data-testid="period">{state.period}</span>
      <button onClick={() => actions.setSearch('test')}>Set Search</button>
      <button onClick={() => actions.toggleDiscipline('Matemática')}>Toggle Disc</button>
      <button onClick={() => actions.toggleClass('a')}>Toggle Class</button>
      <button onClick={() => actions.setSort('az')}>Set Sort</button>
      <button onClick={() => actions.setPeriod('7d')}>Set Period</button>
      <button onClick={() => actions.clearAll()}>Clear All</button>
    </div>
  );
}

describe('useFilters hook', () => {
  test('returns initial state and actions', () => {
    const { getByTestId } = render(
      React.createElement(FilterProvider, null, React.createElement(TestComponent))
    );
    expect(getByTestId('search').textContent).toBe('');
    expect(getByTestId('disciplines').textContent).toBe('');
    expect(getByTestId('classes').textContent).toBe('');
    expect(getByTestId('sort').textContent).toBe('recentes');
    expect(getByTestId('period').textContent).toBe('todos');
  });

  test('setSearch updates search state', () => {
    const { getByTestId, getByText } = render(
      React.createElement(FilterProvider, null, React.createElement(TestComponent))
    );
    act(() => { getByText('Set Search').click(); });
    expect(getByTestId('search').textContent).toBe('test');
  });

  test('toggleDiscipline adds and removes discipline', () => {
    const { getByTestId, getByText } = render(
      React.createElement(FilterProvider, null, React.createElement(TestComponent))
    );
    act(() => { getByText('Toggle Disc').click(); });
    expect(getByTestId('disciplines').textContent).toBe('Matemática');
    act(() => { getByText('Toggle Disc').click(); });
    expect(getByTestId('disciplines').textContent).toBe('');
  });

  test('toggleClass adds and removes class', () => {
    const { getByTestId, getByText } = render(
      React.createElement(FilterProvider, null, React.createElement(TestComponent))
    );
    act(() => { getByText('Toggle Class').click(); });
    expect(getByTestId('classes').textContent).toBe('a');
    act(() => { getByText('Toggle Class').click(); });
    expect(getByTestId('classes').textContent).toBe('');
  });

  test('setSort updates sort state', () => {
    const { getByTestId, getByText } = render(
      React.createElement(FilterProvider, null, React.createElement(TestComponent))
    );
    act(() => { getByText('Set Sort').click(); });
    expect(getByTestId('sort').textContent).toBe('az');
  });

  test('setPeriod updates period state', () => {
    const { getByTestId, getByText } = render(
      React.createElement(FilterProvider, null, React.createElement(TestComponent))
    );
    act(() => { getByText('Set Period').click(); });
    expect(getByTestId('period').textContent).toBe('7d');
  });

  test('clearAll resets all filter state', () => {
    const { getByTestId, getByText } = render(
      React.createElement(FilterProvider, null, React.createElement(TestComponent))
    );
    act(() => {
      getByText('Set Search').click();
      getByText('Toggle Disc').click();
      getByText('Toggle Class').click();
      getByText('Set Sort').click();
      getByText('Set Period').click();
    });
    expect(getByTestId('search').textContent).toBe('test');
    expect(getByTestId('disciplines').textContent).toBe('Matemática');
    expect(getByTestId('classes').textContent).toBe('a');
    expect(getByTestId('sort').textContent).toBe('az');
    expect(getByTestId('period').textContent).toBe('7d');
    act(() => { getByText('Clear All').click(); });
    expect(getByTestId('search').textContent).toBe('');
    expect(getByTestId('disciplines').textContent).toBe('');
    expect(getByTestId('classes').textContent).toBe('');
    expect(getByTestId('sort').textContent).toBe('recentes');
    expect(getByTestId('period').textContent).toBe('todos');
  });
});