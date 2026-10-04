const { useFilterPresets } = require('../../app/static/js/hooks/useFilterPresets');
const { renderHook, act } = require('@testing-library/react');

const STORAGE_KEY = 'eduplan:saved-presets';

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.removeItem(STORAGE_KEY);
});

describe('useFilterPresets', () => {
  test('loadPresets returns empty array initially', () => {
    const { result } = renderHook(() => useFilterPresets());
    expect(result.current.presets).toEqual([]);
  });

  test('savePreset adds preset and returns id', () => {
    const { result } = renderHook(() => useFilterPresets());
    const filters = { search: 'test', disciplines: ['Matemática'], classes: [], sort: 'recentes', period: 'todos' };
    let presetId;
    act(() => {
      presetId = result.current.savePreset('Meu Preset', filters);
    });
    expect(presetId).toBeDefined();
    expect(result.current.presets).toHaveLength(1);
    expect(result.current.presets[0].name).toBe('Meu Preset');
    expect(result.current.presets[0].filters).toEqual(filters);
    expect(result.current.presets[0].createdAt).toBeDefined();
    expect(result.current.presets[0].shortcut).toBe(1);
  });

  test('savePreset assigns next available shortcut', () => {
    const { result } = renderHook(() => useFilterPresets());
    const filters = { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' };
    act(() => { result.current.savePreset('Preset 1', filters); });
    act(() => { result.current.savePreset('Preset 2', filters); });
    act(() => { result.current.savePreset('Preset 3', filters); });
    expect(result.current.presets[0].shortcut).toBe(1);
    expect(result.current.presets[1].shortcut).toBe(2);
    expect(result.current.presets[2].shortcut).toBe(3);
  });

  test('savePreset respects provided shortcut', () => {
    const { result } = renderHook(() => useFilterPresets());
    const filters = { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' };
    act(() => { result.current.savePreset('Preset 1', filters, 5); });
    expect(result.current.presets[0].shortcut).toBe(5);
  });

  test('loadPreset returns filters for valid id', () => {
    const { result } = renderHook(() => useFilterPresets());
    const filters = { search: 'test', disciplines: ['Matemática'], classes: [], sort: 'recentes', period: 'todos' };
    let presetId;
    act(() => { presetId = result.current.savePreset('Meu Preset', filters); });
    const loaded = result.current.loadPreset(presetId);
    expect(loaded).toEqual(filters);
  });

  test('loadPreset returns null for invalid id', () => {
    const { result } = renderHook(() => useFilterPresets());
    const loaded = result.current.loadPreset('invalid-id');
    expect(loaded).toBeNull();
  });

  test('deletePreset removes preset', () => {
    const { result } = renderHook(() => useFilterPresets());
    const filters = { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' };
    let presetId;
    act(() => { presetId = result.current.savePreset('Preset 1', filters); });
    expect(result.current.presets).toHaveLength(1);
    act(() => { result.current.deletePreset(presetId); });
    expect(result.current.presets).toHaveLength(0);
  });

  test('getNextShortcut returns first available number', () => {
    const { result } = renderHook(() => useFilterPresets());
    const filters = { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' };
    expect(result.current.getNextShortcut()).toBe(1);
    act(() => { result.current.savePreset('Preset 1', filters); });
    expect(result.current.getNextShortcut()).toBe(2);
    act(() => { result.current.savePreset('Preset 2', filters); });
    expect(result.current.getNextShortcut()).toBe(3);
  });

  test('persists to localStorage', () => {
    const { result } = renderHook(() => useFilterPresets());
    const filters = { search: 'test', disciplines: ['Matemática'], classes: [], sort: 'recentes', period: 'todos' };
    act(() => { result.current.savePreset('Meu Preset', filters); });
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].name).toBe('Meu Preset');
  });

  test('loads from localStorage on mount', () => {
    const existingPresets = [
      { id: 'preset-1', name: 'Preset Existente', filters: { search: 'existente', disciplines: [], classes: [], sort: 'recentes', period: 'todos' }, createdAt: new Date().toISOString(), shortcut: 1 },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existingPresets));
    const { result } = renderHook(() => useFilterPresets());
    expect(result.current.presets).toHaveLength(1);
    expect(result.current.presets[0].name).toBe('Preset Existente');
  });
});