import { useCallback, useEffect, useRef } from 'react';

const DEBOUNCE_MS = 300;

function serializeFilters(state) {
  const params = new URLSearchParams();
  if (state.search) params.set('q', state.search);
  if (state.disciplines.length > 0) params.set('disc', state.disciplines.join(','));
  if (state.classes.length > 0) params.set('turma', state.classes.join(','));
  if (state.sort && state.sort !== 'recentes') params.set('sort', state.sort);
  if (state.period && state.period !== 'todos') params.set('period', state.period);
  if (state.period === 'custom' && state.customPeriod) {
    params.set('period', 'custom');
    params.set('start', state.customPeriod.start.toISOString().split('T')[0]);
    params.set('end', state.customPeriod.end.toISOString().split('T')[0]);
  }
  return params;
}

function parseFilters(searchParams) {
  const state = {};
  const q = searchParams.get('q');
  if (q) state.search = q;

  const disc = searchParams.get('disc');
  if (disc) state.disciplines = disc.split(',').filter(Boolean);

  const turma = searchParams.get('turma');
  if (turma) state.classes = turma.split(',').filter(Boolean);

  const sort = searchParams.get('sort');
  if (sort) state.sort = sort;

  const period = searchParams.get('period');
  if (period) state.period = period;

  if (period === 'custom') {
    const start = searchParams.get('start');
    const end = searchParams.get('end');
    if (start && end) {
      state.customPeriod = {
        start: new Date(start + 'T00:00:00'),
        end: new Date(end + 'T23:59:59'),
      };
    }
  }
  return state;
}

// Task 10 — Bug 2: as chaves do estado parsado (search/sort/period/…) não
// existem em actions (que usa setSearch/setSort/setPeriod/…), então o restore
// da URL descartava silenciosamente q=, sort= e period= (E2E flows 2/6).
// Mapeia cada fatia do estado para a action correta.
function applyParsedState(actions, parsed) {
  if (!actions || !parsed) return;
  if (parsed.search !== undefined && typeof actions.setSearch === 'function') {
    actions.setSearch(parsed.search);
  }
  if (Array.isArray(parsed.disciplines) && typeof actions.toggleDiscipline === 'function') {
    parsed.disciplines.forEach((d) => actions.toggleDiscipline(d));
  }
  if (Array.isArray(parsed.classes) && typeof actions.toggleClass === 'function') {
    parsed.classes.forEach((c) => actions.toggleClass(c));
  }
  if (parsed.sort !== undefined && typeof actions.setSort === 'function') {
    actions.setSort(parsed.sort);
  }
  if (parsed.period !== undefined && typeof actions.setPeriod === 'function') {
    actions.setPeriod(parsed.period);
  }
  if (parsed.customPeriod != null && typeof actions.setCustomPeriod === 'function') {
    actions.setCustomPeriod(parsed.customPeriod);
  }
}

export function useURLSync(state, actions, enabled = true) {
  const debounceRef = useRef(null);
  const isMountedRef = useRef(false);
  const prevStateRef = useRef(state);

  const pushState = useCallback((newState) => {
    if (!enabled) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      const params = serializeFilters(newState);
      const url = params.toString() ? `?${params.toString()}` : window.location.pathname;
      window.history.pushState({ filters: newState }, '', url);
    }, DEBOUNCE_MS);
  }, [enabled]);

  const replaceState = useCallback((newState) => {
    if (!enabled) return;
    const params = serializeFilters(newState);
    const url = params.toString() ? `?${params.toString()}` : window.location.pathname;
    window.history.replaceState({ filters: newState }, '', url);
  }, [enabled]);

  useEffect(() => {
    isMountedRef.current = true;
    const initialParams = parseFilters(new URLSearchParams(window.location.search));
    if (Object.keys(initialParams).length > 0) {
      applyParsedState(actions, initialParams);
    } else {
      replaceState(state);
    }
  }, []);

  useEffect(() => {
    if (!isMountedRef.current) return;
    const hasChanged = (
      prevStateRef.current.search !== state.search ||
      prevStateRef.current.sort !== state.sort ||
      prevStateRef.current.period !== state.period ||
      JSON.stringify(prevStateRef.current.disciplines) !== JSON.stringify(state.disciplines) ||
      JSON.stringify(prevStateRef.current.classes) !== JSON.stringify(state.classes)
    );
    if (hasChanged) {
      pushState(state);
      prevStateRef.current = state;
    }
  }, [state, actions, pushState]);

  useEffect(() => {
    const handlePopState = (event) => {
      if (!enabled) return;
      if (event.state && event.state.filters) {
        const savedState = event.state.filters;
        applyParsedState(actions, savedState);
        prevStateRef.current = savedState;
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [actions, enabled]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  return { serializeFilters, parseFilters };
}

if (typeof window !== 'undefined') {
  window.useURLSync = useURLSync;
}