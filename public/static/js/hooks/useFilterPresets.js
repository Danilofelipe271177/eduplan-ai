import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'eduplan:saved-presets';

// Task 2 (F2) — loader exportado com try/catch: storage corrompido
// ('{bad json', 'undefined') retorna [] e nunca lança.
export function loadFilterPresets() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.warn('[useFilterPresets] Failed to load presets:', e);
    return [];
  }
}

function savePresets(presets) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch (e) {
    console.warn('[useFilterPresets] Failed to save presets:', e);
  }
}

function getNextShortcut(presets) {
  const used = new Set(presets.filter(p => p.shortcut).map(p => p.shortcut));
  for (let i = 1; i <= 9; i++) {
    if (!used.has(i)) return i;
  }
  return null;
}

export function useFilterPresets() {
  const [presets, setPresets] = useState([]);

  useEffect(() => {
    setPresets(loadFilterPresets());
  }, []);

  const savePreset = useCallback((name, filters, shortcut = null) => {
    const finalShortcut = shortcut ?? getNextShortcut(presets);
    const newPreset = {
      id: `preset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name,
      filters,
      createdAt: new Date().toISOString(),
      shortcut: finalShortcut,
    };
    const updated = [...presets, newPreset];
    setPresets(updated);
    savePresets(updated);
    return newPreset.id;
  }, [presets]);

  const loadPreset = useCallback((id) => {
    const preset = presets.find(p => p.id === id);
    return preset ? preset.filters : null;
  }, [presets]);

  const deletePreset = useCallback((id) => {
    const updated = presets.filter(p => p.id !== id);
    setPresets(updated);
    savePresets(updated);
  }, [presets]);

  const getNextShortcutValue = useCallback(() => getNextShortcut(presets), [presets]);

  return {
    presets,
    savePreset,
    loadPreset,
    deletePreset,
    getNextShortcut: getNextShortcutValue,
  };
}

if (typeof window !== 'undefined') {
  window.useFilterPresets = useFilterPresets;
}