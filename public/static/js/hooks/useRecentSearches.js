import { useCallback, useEffect, useState } from 'react';

// Task 2: helpers exportados para o FilterContext persistir/hidratar o
// histórico com a MESMA chave e o MESMO formato ({value, timestamp}).
export const STORAGE_KEY = 'eduplan:recent-searches';
const MAX_RECENT = 10;
const TTL_DAYS = 30;
const TTL_MS = TTL_DAYS * 24 * 60 * 60 * 1000;

export function loadRecentSearches() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed
      .filter(item => item.timestamp && (now - item.timestamp) < TTL_MS)
      .sort((a, b) => b.timestamp - a.timestamp)
      .map(item => item.value)
      .slice(0, MAX_RECENT);
    return valid;
  } catch (e) {
    console.warn('[useRecentSearches] Failed to load recent searches:', e);
    return [];
  }
}

export function saveRecentSearches(searches) {
  try {
    const now = Date.now();
    const withTimestamps = searches.map(value => ({ value, timestamp: now }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withTimestamps));
  } catch (e) {
    console.warn('[useRecentSearches] Failed to save recent searches:', e);
  }
}

export function clearRecentSearches() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('[useRecentSearches] Failed to clear recent searches:', e);
  }
}

export function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState([]);

  useEffect(() => {
    setRecentSearches(loadRecentSearches());
  }, []);

  const add = useCallback((search) => {
    const trimmed = search.trim();
    if (!trimmed) return;
    const updated = [
      trimmed,
      ...recentSearches.filter(s => s !== trimmed),
    ].slice(0, MAX_RECENT);
    setRecentSearches(updated);
    saveRecentSearches(updated);
  }, [recentSearches]);

  const getAll = useCallback(() => recentSearches, [recentSearches]);

  const clear = useCallback(() => {
    setRecentSearches([]);
    clearRecentSearches();
  }, []);

  return { recentSearches, add, getAll, clear };
}

if (typeof window !== 'undefined') {
  window.useRecentSearches = useRecentSearches;
}