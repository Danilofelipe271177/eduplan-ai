# Task 1: FilterContext Provider + Hooks

## Project Context
EduPlan AI - Meus Planos de Aula page modernization. Replacing legacy filter system (SavedPlans.jsx lines 174-445) with new modular architecture.

## Requirements (verbatim from plan)

### Files to Create:
- app/static/js/context/FilterContext.jsx
- app/static/js/hooks/useFilters.js
- app/static/js/hooks/useFilterPresets.js
- app/static/js/hooks/useRecentSearches.js
- app/static/js/hooks/useURLSync.js
- Modify: app/static/js/views/SavedPlans.jsx (wrap with provider)

### Interfaces:
Consumes: savedPlans, classesList, getSubjectColors (existing props)
Produces: FilterContext with { state, actions } per spec section 4.5

### FilterContext State (spec section 4.5):
FilterState:
- search: string
- disciplines: string[] (multi-select)
- classes: string[] (multi-select)
- sort: SortKey
- period: PeriodKey
- customPeriod?: { start: Date; end: Date }
- sidebarCollapsed: boolean
- collapsedSections: Set<string>
- recentSearches: string[]
- presets: SavedPreset[]

FilterActions:
- setSearch: (v: string) => void
- toggleDiscipline: (d: string) => void
- toggleClass: (c: string) => void
- setSort: (s: SortKey) => void
- setPeriod: (p: PeriodKey) => void
- setCustomPeriod: (p: {start: Date; end: Date}) => void
- clearAll: () => void
- toggleSidebar: () => void
- toggleSection: (s: string) => void
- addRecentSearch: (s: string) => void
- clearRecentSearches: () => void
- savePreset: (name: string) => void
- loadPreset: (id: string) => void
- deletePreset: (id: string) => void

### Hooks Requirements:

useURLSync.js:
- serializeFilters(state) -> searchParams format: q, disc, turma, sort, period
- parseFilters(searchParams) -> partial state
- Bidirectional useEffect: state -> pushState (debounce 300ms), popstate -> state
- Avoid history pollution: replaceState on mount, pushState on changes

useFilterPresets.js:
- localStorage key: eduplan:saved-presets
- loadPresets() -> SavedPreset[]
- savePreset(name, filters, shortcut?) -> id
- loadPreset(id) -> filters
- deletePreset(id)
- getNextShortcut() -> 1-9 (first free)

useRecentSearches.js:
- localStorage key: eduplan:recent-searches
- add(search) - LRU max 10, TTL 30 days (timestamp + value)
- getAll() -> string[]
- clear()

### Integration with SavedPlans.jsx:
- Wrap component with FilterProvider
- Replace individual props with const { state, actions } = useFilters()
- Legacy bridge: setSavedPlansSearch = actions.setSearch, setSavedPlansFilterDisc = (d) => actions.toggleDiscipline(d), etc.

### Tests Required:
- tests/context/FilterContext.test.jsx - provider, actions, state updates
- tests/hooks/useFilters.test.js - hook returns correct state/actions
- tests/hooks/useURLSync.test.js - serialization/parsing roundtrip
- tests/hooks/useFilterPresets.test.js - CRUD operations
- tests/hooks/useRecentSearches.test.js - LRU, TTL behavior

### Global Constraints (from plan):
- Bundle size increase <15KB gzipped
- Zero breaking changes - feature flag NEW_FILTERS_ENABLED for rollback
- Accessibility WCAG 2.1 AA (axe-core 100%)
- Performance: filter 500 plans <50ms (memoized)
- Touch targets: 44x44px desktop, 48x48px mobile
- Design tokens from EduPlan BNCC Design System

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-1-report.md

### Report Contract:
Return only: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED), commits, one-line test summary, concerns.
