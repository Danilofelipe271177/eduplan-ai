const { useRecentSearches } = require('../../app/static/js/hooks/useRecentSearches');
const { renderHook, act } = require('@testing-library/react');

const STORAGE_KEY = 'eduplan:recent-searches';

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.removeItem(STORAGE_KEY);
});

describe('useRecentSearches', () => {
  test('getAll returns empty array initially', () => {
    const { result } = renderHook(() => useRecentSearches());
    expect(result.current.getAll()).toEqual([]);
    expect(result.current.recentSearches).toEqual([]);
  });

  test('add adds search to front of list', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => { result.current.add('primeira busca'); });
    expect(result.current.getAll()).toEqual(['primeira busca']);
    act(() => { result.current.add('segunda busca'); });
    expect(result.current.getAll()).toEqual(['segunda busca', 'primeira busca']);
  });

  test('add ignores empty/whitespace searches', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => { result.current.add(''); });
    act(() => { result.current.add('   '); });
    expect(result.current.getAll()).toEqual([]);
  });

  test('add deduplicates - moves existing to front', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => { result.current.add('busca a'); });
    act(() => { result.current.add('busca b'); });
    act(() => { result.current.add('busca a'); });
    expect(result.current.getAll()).toEqual(['busca a', 'busca b']);
  });

  test('add respects max limit of 10', () => {
    const { result } = renderHook(() => useRecentSearches());
    for (let i = 1; i <= 12; i++) {
      act(() => { result.current.add(`busca ${i}`); });
    }
    expect(result.current.getAll()).toHaveLength(10);
    expect(result.current.getAll()[0]).toBe('busca 12');
    expect(result.current.getAll()[9]).toBe('busca 3');
  });

  test('clear empties the list', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => { result.current.add('busca 1'); });
    act(() => { result.current.add('busca 2'); });
    expect(result.current.getAll()).toHaveLength(2);
    act(() => { result.current.clear(); });
    expect(result.current.getAll()).toEqual([]);
  });

  test('clear removes localStorage item', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => { result.current.add('busca 1'); });
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    act(() => { result.current.clear(); });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  test('persists to localStorage with timestamps', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => { result.current.add('busca teste'); });
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].value).toBe('busca teste');
    expect(stored[0].timestamp).toBeDefined();
    expect(typeof stored[0].timestamp).toBe('number');
  });

  test('loads from localStorage on mount', () => {
    const now = Date.now();
    const existing = [
      { value: 'busca antiga', timestamp: now - 1000 },
      { value: 'busca nova', timestamp: now },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    const { result } = renderHook(() => useRecentSearches());
    expect(result.current.getAll()).toEqual(['busca nova', 'busca antiga']);
  });

  test('filters out expired entries (TTL 30 days)', () => {
    const now = Date.now();
    const thirtyDaysPlus1 = 31 * 24 * 60 * 60 * 1000;
    const existing = [
      { value: 'busca recente', timestamp: now },
      { value: 'busca expirada', timestamp: now - thirtyDaysPlus1 },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    const { result } = renderHook(() => useRecentSearches());
    expect(result.current.getAll()).toEqual(['busca recente']);
  });

  test('sorts loaded entries by timestamp descending', () => {
    const now = Date.now();
    const existing = [
      { value: 'mais antiga', timestamp: now - 5000 },
      { value: 'mais nova', timestamp: now },
      { value: 'do meio', timestamp: now - 2000 },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    const { result } = renderHook(() => useRecentSearches());
    expect(result.current.getAll()).toEqual(['mais nova', 'do meio', 'mais antiga']);
  });
});