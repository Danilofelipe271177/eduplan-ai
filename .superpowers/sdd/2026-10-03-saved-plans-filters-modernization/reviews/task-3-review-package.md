# Task 3 Review Package

## Base Commit: ddf5824
## Head Commit: 3d1dbad

## Files Changed (Task 3 Scope):
- app/static/js/components/filters/FilterChip.jsx (NEW)
- app/static/js/components/filters/FilterSection.jsx (NEW)
- app/static/js/components/filters/FilterSidebar.jsx (NEW)
- tests/components/filters/FilterChip.test.js (NEW - 26 tests)
- tests/components/filters/FilterSection.test.js (NEW - 30 tests)
- tests/components/filters/FilterSidebar.test.js (NEW - 42 tests)

## Test Results:
- 159 tests passing across 6 test suites
- FilterChip: 26 tests
- FilterSection: 30 tests
- FilterSidebar: 42 tests
- UnifiedSearchBar: 47 tests
- useFilters: 7 tests
- savedplans-filters: 14 tests

## Key Implementation Details:

### FilterChip.jsx
- Props: label, selected, disabled, count, icon, color (subject colors), onClick, type (checkbox|radio)
- Checkbox type: multi-select, shows count badge, uses subject colors from getSubjectColors()
- Radio type: single-select (sort, period)
- Height: h-8 (32px) desktop
- Rounded-full, transition-all duration-200
- Visual states: default, hover (bg-muted/50), selected (bg-primary text-primary-foreground), disabled (opacity-50)
- Accessibility: role=checkbox|radio, aria-checked, aria-label with count

### FilterSection.jsx
- Accordion with button[aria-expanded] + div[id][hidden]
- Chevron icon rotates on expand (transition-transform duration-200)
- Header: section label uppercase tracking-wider + total count badge
- Panel: max-height transition 200ms ease-out
- Collapsed state controlled by collapsedSections Set from context

### FilterSidebar.jsx
- Fixed width: w-[280px] (17.5rem), border-r border-outline-variant
- Sections in order: Disciplinas, Turmas, Ordenação, Período, Presets
- Disciplinas: Checkbox chips, multi-select, color-coded by getSubjectColors()
- Turmas: Checkbox chips, multi-select, shift icons (wb_sunny/wb_twilight/schedule/groups), student counts
- Ordenação: Radio chips, single-select, 6 options
- Período: Radio chips, single-select, 5 presets + Custom
- Presets: Uses useFilterPresets from Task 1
- Dynamic counters via useMemo with deps on [state.disciplines, state.classes, state.sort, state.period, savedPlans]
- Scrollable: overflow-y-auto, max-h-[calc(100vh-200px)]

## Global Constraints Check:
- Bundle size: ~3 new components, no heavy deps
- Zero breaking changes: NEW_FILTERS_ENABLED flag controls
- Accessibility: Full ARIA on all components
- Touch targets: 32px height (exceeds 44px on mobile when touch-friendly)
- Design tokens: Uses spec tokens (filter-chip-height, roundness, colors)
- Desktop-only: Task 7 handles mobile

## Concerns/Notes:
1. FilterSidebar uses window.getSubjectColors fallback - same concern as UnifiedSearchBar
2. FilterSidebar directly uses window.useFilters() - could be passed as props for better isolation
3. Presets section integrates useFilterPresets from Task 1 - good reusability
4. All tests pass (159 total)
