# Task 10: Feature Flag + Legacy Bridge + Cleanup (+ Task 9 bug fixes)

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Tasks 1-9 complete. Task 9 found integration bugs that this task MUST fix.

## Requirements (verbatim from plan section 10):

### Files to Create/Modify:
- app/static/js/config/featureFlags.js (NEW)
- src/main.jsx (legacy bridge: load @babel/standalone before text/babel scripts)
- app/static/js/views/SavedPlans.jsx (mount SavedFilterPresets, wire useURLSync)
- app/static/js/context/FilterContext.jsx (fix loadPreset)
- public/ build output sync

### BUGS FROM TASK 9 TO FIX (verbatim from task-9-report.md):

**Bug 1 - loadPreset id/object mismatch (CRITICAL, silent no-op):**
- SavedPlans.jsx:263 forwards actions.loadPreset as onLoadPreset
- Callers pass the preset OBJECT (FilterSidebar.jsx:458, SavedFilterPresets.jsx:39)
- FilterContext.jsx:179 expects an ID: find(p => p.id === payload)
- FIX: Make loadPreset accept either an id (string) or a preset object. Normalize: const id = typeof payload === 'object' ? payload.id : payload.

**Bug 2 - useURLSync never wired (blocks E2E flows 2/6):**
- app/static/js/hooks/useURLSync.js is implemented but never called from FilterProvider
- FIX: Call useURLSync() inside FilterProvider (app/static/js/context/FilterContext.jsx)
- URL params: disc=, q= (confirmed against useURLSync.js:7-9)

**Bug 3 - SavedFilterPresets never mounted (blocks E2E flows 3/5):**
- No <SavedFilterPresets> usage in any file
- FIX: Mount <SavedFilterPresets> in SavedPlans.jsx near the search bar / filter area

**Bug 4 - Legacy bridge boot failure (blocks ALL E2E):**
- src/main.jsx:73 injects /static/app.jsx as type=text/babel but never loads @babel/standalone, so script never fetched; page hangs at Carregando app legado
- FIX: Ensure @babel/standalone is loaded (script tag or dynamic import) BEFORE injecting text/babel scripts
- src/main.jsx:66 500s on /static/js/services/ai-bootstrap.js?import (caught - verify)

**Bug 5 - public/ copy missing context/hooks (blocks static entry):**
- public/static/js/views/SavedPlans.jsx:59 calls window.useFilters() but public/static/js ships no context/ or hooks/ dirs
- window.NEW_FILTERS_ENABLED never set true anywhere
- FIX: Create feature flag (featureFlags.js) defaulting appropriately, ensure public/ build output includes context/ and hooks/, sync public/ copies

### Feature Flag Spec:
`javascript
export const NEW_FILTERS_ENABLED = true; // or read from localStorage/query param
`
- When false: render legacy filters (existing DOM block)
- When true: render new filter components
- Bridge via query param ?new_filters=1 or localStorage for E2E

### E2E Wiring:
- Playwright tests probe /?legacy=1 then / then public/index.html
- After fix: at least one entry must boot and mount SavedPlans with new filters

### Tests Required:
- tests/feature-flags.test.js (flag on/off renders correct components)
- Re-run npm run test:e2e and report honest results
- jest baseline must stay >= 577/607

### Global Constraints:
- Zero breaking changes when flag OFF
- Bundle size <15KB cumulative
- WCAG 2.1 AA

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-10-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED), commits, one-line test summary, concerns.
