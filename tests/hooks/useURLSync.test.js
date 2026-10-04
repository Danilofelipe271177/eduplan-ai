const { useURLSync } = require('../../app/static/js/hooks/useURLSync');
const { renderHook, act } = require('@testing-library/react');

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
    expect(parsed.customPeriod.start).toEqual(new Date('2026-01-01T00:00:00'));
    expect(parsed.customPeriod.end).toEqual(new Date('2026-01-31T23:59:59'));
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