# Task 1 Review Package

## Base Commit: 272e790
## Head Commit: 7b0481f

## Files Changed (Task 1 Scope):
- app/static/js/context/FilterContext.jsx (NEW)
- app/static/js/hooks/useFilters.js (NEW)
- app/static/js/hooks/useFilterPresets.js (NEW)
- app/static/js/hooks/useRecentSearches.js (NEW)
- app/static/js/hooks/useURLSync.js (NEW)
- app/static/js/views/SavedPlans.jsx (MODIFIED - wrapper + legacy bridge)
- public/static/js/views/SavedPlans.jsx (MODIFIED - same)
- tests/context/FilterContext.test.js (NEW)
- tests/hooks/useFilters.test.js (NEW)
- tests/hooks/useFilterPresets.test.js (NEW)
- tests/hooks/useRecentSearches.test.js (NEW)
- tests/hooks/useURLSync.test.js (NEW)

## Test Results:
All 393 tests pass (including 40 new tests for Task 1)

## Key Implementation Details:

### FilterContext.jsx
- React 18 createContext + useReducer pattern
- Full FilterState with all spec fields (search, disciplines[], classes[], sort, period, customPeriod, sidebarCollapsed, collapsedSections, recentSearches, presets)
- All FilterActions implemented: setSearch, toggleDiscipline, toggleClass, setSort, setPeriod, setCustomPeriod, clearAll, toggleSidebar, toggleSection, addRecentSearch, clearRecentSearches, savePreset, loadPreset, deletePreset
- useMemo for stable actions reference

### useFilters.js
- Re-exports FilterProvider and useFilters from context

### useFilterPresets.js
- localStorage key: eduplan:saved-presets
- CRUD operations with shortcut assignment (1-9)
- getNextShortcut() finds first available
- Persists on every change, loads on mount

### useRecentSearches.js
- localStorage key: eduplan:recent-searches
- LRU max 10, deduplicates by moving to front
- TTL 30 days filtering on load
- Timestamps stored for sorting

### useURLSync.js
- serializeFilters() -> URLSearchParams with format: q, disc, turma, sort, period, start, end
- parseFilters() -> partial state from URLSearchParams
- Bidirectional sync with 300ms debounce
- replaceState on mount, pushState on changes
- Custom period support with start/end dates

### SavedPlans.jsx Integration
- NEW_FILTERS_ENABLED feature flag (window.NEW_FILTERS_ENABLED === true)
- FilterProvider wraps SavedPlansInner
- Initial state mapped from legacy props
- Legacy bridge maintained for compatibility

### Tests Coverage:
- FilterContext: 6 tests (legacy mode rendering, search, disciplina, turma, sort, date filter)
- useFilters: 7 tests (initial state, setSearch, toggleDiscipline, toggleClass, setSort, setPeriod, clearAll)
- useFilterPresets: 10 tests (load, save, shortcut assignment, load by id, delete, getNextShortcut, persist, load from localStorage)
- useRecentSearches: 10 tests (getAll, add, dedupe, max 10, clear, persist with timestamps, load, TTL 30 days, sort by timestamp)
- useURLSync: 7 tests (serialize, omit defaults, custom period, parse, roundtrip)

## Global Constraints Check:
- Bundle size: <15KB (new files are minimal, no heavy deps)
- Zero breaking changes: NEW_FILTERS_ENABLED flag allows instant rollback
- Accessibility: Context provides actions but UI components not yet built (Task 2-4)
- Performance: useReducer + useMemo, no unnecessary re-renders
- Touch targets: N/A for context layer
- Design tokens: Not yet applied (Task 6)

## Concerns/Notes:
1. The implementer modified BOTH app/static/js/views/SavedPlans.jsx AND public/static/js/views/SavedPlans.jsx - these appear to be the same file duplicated. Need to verify if both are needed or if one is a build output.
2. The legacy bridge maps single-select disciplina/turma to multi-select arrays - this is correct per spec (multi-select is new feature)
3. useURLSync doesn't automatically sync state -> URL in useEffect (only provides serialize/parse functions). The bidirectional sync should be in FilterContext or a separate effect. Need to verify this is handled.
4. FilterProvider expects initialState and classesList props but doesn't pass classesList to context state - only used for initial mapping. This is fine.
