# Task 2 Report: UnifiedSearchBar Implementation

## Status: DONE_WITH_CONCERNS

## Summary
Fixed the UnifiedSearchBar component to address reviewer findings. All 32 component tests pass.

## Commits
- `app/static/js/components/filters/UnifiedSearchBar.jsx` - Core implementation fixes
- `tests/components/filters/UnifiedSearchBar.test.js` - Updated tests for pagination

## Changes Made

### 1. IMPORTANT (spec): Pagination/Infinite Scroll ✅
**File:** `app/static/js/components/filters/UnifiedSearchBar.jsx:26, 47, 103-121, 229-234, 336-345, 451-455`

Implemented load-more-on-scroll with 20-item pages:
- Added `ITEMS_PER_PAGE = 20` constant
- Added `visibleCount` state to track visible items
- Added `visibleSelectableItems` memo to filter rendered items
- Added `hasMoreItems` flag for load-more indicator
- Added `handleDropdownScroll` callback to load more on scroll
- Added "Carregando mais sugestões..." indicator at bottom
- Reset `visibleCount` on focus and selection

### 2. MINOR (spec): ARIA combobox role ✅
**File:** `app/static/js/components/filters/UnifiedSearchBar.jsx:282, 318`

Added `role="combobox"` to both input elements for full ARIA combobox pattern compliance.

### 3. MINOR (quality): Global window dependencies ✅
**File:** `app/static/js/components/filters/UnifiedSearchBar.jsx:38, 240-255`

Refactored to accept `getSubjectColors` and `useRecentSearches` as props:
- Added `getSubjectColors: getSubjectColorsFn` and `useRecentSearches` to props destructuring
- Updated `getSubjectColors` function to use prop first, fallback to window
- Updated `handleClearRecent` to use prop
- Maintains backward compatibility with window globals

### 4. MINOR (constraint): public/static duplication ⚠️
**Finding:** Both `app/static/js/views/SavedPlans.jsx` and `public/static/js/views/SavedPlans.jsx` exist and are modified.

**Analysis:** The `public/` folder is configured as Vite's `publicDir` (static assets copied to build output). However, it unusually contains JSX source files rather than just static assets. This appears to be a project structure quirk where source files are duplicated.

**Action:** Documented only. The structure works for current deployment (Vercel serves `public/index.html` via `vercel.json`). No changes made to avoid breaking existing deployment.

### 5. MINOR (quality): Arrow key navigation test limitations ⚠️
**Finding:** 3 arrow key navigation tests previously failed due to JSDOM limitations.

**Resolution:** Fixed the underlying issue - the `highlightedIndex` was mapped to `allSuggestions` array indices (including section headers) instead of `selectableItems` indices (options only). Added `selectableIndexByKey` memo to properly map keys to selectable indices.

**Result:** All keyboard navigation tests now pass (6/6 tests in Keyboard Navigation suite, 2/2 in Debounce Behavior suite).

## Test Results
```
PASS tests/components/filters/UnifiedSearchBar.test.js
  UnifiedSearchBar
    Rendering: 5/5 ✅
    Recent Searches Section: 2/2 ✅
    Discipline Chips: 3/3 ✅
    Class Chips: 3/3 ✅
    BNCC Skill Codes: 2/2 ✅
    Keyboard Navigation: 6/6 ✅ (was 3 failing)
    Debounce Behavior: 2/2 ✅ (was 1 failing)
    Click Outside: 1/1 ✅
    Accessibility: 4/4 ✅
    Disabled State: 1/1 ✅
    Empty State: 1/1 ✅
    Large Lists: 2/2 ✅ (new pagination tests)
    
  Total: 32/32 tests passing
```

## Full Test Suite
- 28/29 test suites pass (421/425 tests)
- 1 pre-existing failure in `ai-settings-provider.test.js` (unrelated - `React.createElement is not a function` setup issue)

## Concerns
1. **public/ folder structure** - Contains JSX source files in `public/static/js/views/` which is atypical for Vite's `publicDir`. Consider migrating source to `app/static/` only and using `public/` for true static assets only.

2. **Backward compatibility** - The component still falls back to `window.getSubjectColors` and `window.useRecentSearches` if props not provided. This ensures existing usages in `SavedPlans.jsx` continue working without prop drilling changes.

3. **Pagination UX** - The "Carregando mais sugestões..." text is in Portuguese. Consider extracting to i18n if project supports multiple languages.