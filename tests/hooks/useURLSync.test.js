const { useURLSync } = require('../../app/static/js/hooks/useURLSync');
const { renderHook, act } = require('@testing-library/react');
const React = require('react');

const originalPushState = window.history.pushState;
const originalReplaceState = window.history.replaceState;
const originalLocation = window.location;

beforeEach(() => {
  jest.clearAllMocks();
  window.history.pushState = jest.fn();
  window.history.replaceState = jest.fn();
  delete window.location;
  window.location = { ...originalLocation, pathname: '/', search: '', href: '/' };
});

afterEach(() => {
  window.history.pushState = originalPushState;
  window.history.replaceState = originalReplaceState;
  window.location = originalLocation;
  jest.useRealTimers();
});

describe('useURLSync', () => {
  const mockActions = {
    setSearch: jest.fn(),
    toggleDiscipline: jest.fn(),
    toggleClass: jest.fn(),
    setSort: jest.fn(),
    setPeriod: jest.fn(),
  };

  test('serializeFilters creates correct URL params', () => {
    const { result } = renderHook(() =>
      useURLSync(
        {
          search: 'test',
          disciplines: ['Matemática', 'Ciências'],
          classes: ['a'],
          sort: 'az',
          period: '7d',
          customPeriod: null,
        },
        mockActions,
        false
      )
    );
    const params = result.current.serializeFilters({
      search: 'test',
      disciplines: ['Matemática', 'Ciências'],
      classes: ['a'],
      sort: 'az',
      period: '7d',
      customPeriod: null,
    });
    expect(params.get('q')).toBe('test');
    expect(params.get('disc')).toBe('Matemática,Ciências');
    expect(params.get('turma')).toBe('a');
    expect(params.get('sort')).toBe('az');
    expect(params.get('period')).toBe('7d');
  });

  test('serializeFilters omits default values', () => {
    const { result } = renderHook(() =>
      useURLSync(
        {
          search: '',
          disciplines: [],
          classes: [],
          sort: 'recentes',
          period: 'todos',
          customPeriod: null,
        },
        mockActions,
        false
      )
    );
    const params = result.current.serializeFilters({
      search: '',
      disciplines: [],
      classes: [],
      sort: 'recentes',
      period: 'todos',
      customPeriod: null,
    });
    expect(params.toString()).toBe('');
  });

  test('serializeFilters handles custom period', () => {
    const { result } = renderHook(() =>
      useURLSync(
        {
          search: '',
          disciplines: [],
          classes: [],
          sort: 'recentes',
          period: 'custom',
          customPeriod: { start: new Date('2026-01-01'), end: new Date('2026-01-31') },
        },
        mockActions,
        false
      )
    );
    const params = result.current.serializeFilters({
      search: '',
      disciplines: [],
      classes: [],
      sort: 'recentes',
      period: 'custom',
      customPeriod: { start: new Date('2026-01-01'), end: new Date('2026-01-31') },
    });
    expect(params.get('period')).toBe('custom');
    expect(params.get('start')).toBe('2026-01-01');
    expect(params.get('end')).toBe('2026-01-31');
  });

  test('parseFilters extracts state from URLSearchParams', () => {
    const { result } = renderHook(() =>
      useURLSync(
        { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos', customPeriod: null },
        mockActions,
        false
      )
    );
    const params = new URLSearchParams('q=hello&disc=Matemática&turma=a&sort=za&period=30d');
    const parsed = result.current.parseFilters(params);
    expect(parsed.search).toBe('hello');
    expect(parsed.disciplines).toEqual(['Matemática']);
    expect(parsed.classes).toEqual(['a']);
    expect(parsed.sort).toBe('za');
    expect(parsed.period).toBe('30d');
  });

  test('parseFilters handles custom period', () => {
    const { result } = renderHook(() =>
      useURLSync(
        { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos', customPeriod: null },
        mockActions,
        false
      )
    );
    const params = new URLSearchParams('period=custom&start=2026-01-01&end=2026-01-31');
    const parsed = result.current.parseFilters(params);
    expect(parsed.period).toBe('custom');
    expect(parsed.customPeriod).toBeDefined();
    // Task 2 round 1 — contrato: limites são strings 'YYYY-MM-DD' em todo o
    // fluxo (a UI semeia <input type="date"> com string; Date renderizaria vazio).
    expect(parsed.customPeriod.start).toBe('2026-01-01');
    expect(parsed.customPeriod.end).toBe('2026-01-31');
  });

  // ── Task 2 round 1 — contrato customPeriod = string 'YYYY-MM-DD' na URL ──

  test('serializeFilters aceita limites em string YYYY-MM-DD sem lançar', () => {
    const { result } = renderHook(() =>
      useURLSync(
        {
          search: '',
          disciplines: [],
          classes: [],
          sort: 'recentes',
          period: 'custom',
          customPeriod: { start: '2026-03-01', end: '2026-03-31' },
        },
        mockActions,
        false
      )
    );
    const state = {
      search: '',
      disciplines: [],
      classes: [],
      sort: 'recentes',
      period: 'custom',
      customPeriod: { start: '2026-03-01', end: '2026-03-31' },
    };
    let params;
    expect(() => { params = result.current.serializeFilters(state); }).not.toThrow();
    expect(params.get('period')).toBe('custom');
    expect(params.get('start')).toBe('2026-03-01');
    expect(params.get('end')).toBe('2026-03-31');
  });

  test('roundtrip de strings preserva o range exato (serialize -> parse)', () => {
    const { result } = renderHook(() =>
      useURLSync(
        { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos', customPeriod: null },
        mockActions,
        false
      )
    );
    const state = {
      search: '',
      disciplines: [],
      classes: [],
      sort: 'recentes',
      period: 'custom',
      customPeriod: { start: '2026-02-10', end: '2026-02-20' },
    };
    const parsed = result.current.parseFilters(result.current.serializeFilters(state));
    expect(parsed.customPeriod).toEqual({ start: '2026-02-10', end: '2026-02-20' });
    expect(typeof parsed.customPeriod.start).toBe('string');
    expect(typeof parsed.customPeriod.end).toBe('string');
  });

  test('SET_CUSTOM_PERIOD com strings -> pushState após debounce não lanca TypeError', () => {
    jest.useFakeTimers();
    const actions = { ...mockActions };
    let setTestState;
    const { result } = renderHook(() => {
      const [state, setState] = React.useState({
        search: '',
        disciplines: [],
        classes: [],
        sort: 'recentes',
        period: '7d',
        customPeriod: null,
      });
      setTestState = setState;
      return useURLSync(state, actions, true);
    });

    // "Aplicar" do painel: SET_CUSTOM_PERIOD define o range em strings e o
    // reducer força period='custom' -> hasChanged -> pushState agendado (300ms).
    act(() => {
      setTestState((prev) => ({
        ...prev,
        period: 'custom',
        customPeriod: { start: '2026-03-01', end: '2026-03-31' },
      }));
    });

    expect(() => {
      act(() => { jest.advanceTimersByTime(300); });
    }).not.toThrow();
    expect(window.history.pushState).toHaveBeenCalled();
    const url = String(window.history.pushState.mock.calls[window.history.pushState.mock.calls.length - 1][2]);
    expect(url).toContain('period=custom');
    expect(url).toContain('start=2026-03-01');
    expect(url).toContain('end=2026-03-31');
  });

  test('roundtrip: serialize -> parse preserves state', () => {
    const { result } = renderHook(() =>
      useURLSync(
        { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos', customPeriod: null },
        mockActions,
        false
      )
    );
    const originalState = {
      search: 'hello world',
      disciplines: ['Matemática', 'História'],
      classes: ['a', 'b'],
      sort: 'za',
      period: '30d',
      customPeriod: null,
    };
    const params = result.current.serializeFilters(originalState);
    const parsed = result.current.parseFilters(params);
    expect(parsed.search).toBe(originalState.search);
    expect(parsed.disciplines).toEqual(originalState.disciplines);
    expect(parsed.classes).toEqual(originalState.classes);
    expect(parsed.sort).toBe(originalState.sort);
    expect(parsed.period).toBe(originalState.period);
  });
});