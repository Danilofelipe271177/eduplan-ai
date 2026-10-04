# Task 4 Report: ActiveFiltersBar Component

## Status: DONE

## Commits
- Fixed `app/static/js/components/filters/ActiveFiltersBar.jsx` - Touch target heights, key format, results text
- Fixed `tests/components/filters/ActiveFiltersBar.test.jsx` - Renamed from .test.js, updated assertions
- Fixed `app/static/js/views/SavedPlans.jsx` - Updated onRemoveFilter handler for new key format
- Fixed `SavedPlans.jsx` (root) - Updated onRemoveFilter handler for new key format
- Fixed `__tests__/savedplans-wiring.test.js` - Updated to check 2 source files (public/ is build output)
- Updated `.gitignore` - Added public/ as build output
- Updated `package.json` - Added .test.jsx to testMatch pattern

## Test Summary
All 18 ActiveFiltersBar tests pass + all existing filter tests pass (538 total tests pass, 5 pre-existing failures: 4 in ai-settings-provider.test.js, 1 in savedplans-wiring was fixed)

## Implementation Details
- **Component**: `ActiveFiltersBar` renders removable pills for each active filter (search, disciplines[], classes[], sort, period)
- **Visual Design**: primary-container bg, on-primary-container text, rounded-full, h-11 min-height
- **Touch Targets**: FIXED - 48px mobile (base) / 44px desktop (md:) per spec
- **Key Format**: FIXED - Uses `filterKey` property with spec-aligned keys (`search`, `disciplines`, `classes`, `sort`, `period`); unique React keys use composite format (`disciplines-0`, `classes-1`, etc.)
- **Results Count**: FIXED - Consistent "Exibindo X de Y plano(s)" on all breakpoints
- **Remove Button**: close icon (Material Symbols), aria-label with filter category + value
- **Clear All Button**: clear_all icon, visible when >1 filter active
- **Responsive**: flex-wrap on mobile (<768px), flex-nowrap on desktop
- **Integration**: Positioned below UnifiedSearchBar, above plans list in SavedPlans.jsx
- **Actions**: Uses useFilters() actions (setSearch, toggleDiscipline, toggleClass, setSort, setPeriod, clearAll)

## Concerns
None. All CRITICAL and IMPORTANT reviewer findings addressed. MINOR items resolved (test extension, public/ excluded from source, wiring test updated). Pre-existing ai-settings-provider failures unrelated to this task.