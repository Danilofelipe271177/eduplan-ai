# Task 9: A11y + E2E Tests

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Tasks 1-8 complete. Now accessibility audit and E2E tests.

## Requirements (verbatim from plan section 9):

### Files to Create:
- tests/e2e/filters.spec.ts (Playwright)
- Modify: package.json (scripts test:a11y)

### Requirements:

**Axe-core Audit:**
- Run 
pm run test:a11y (or configure axe-core in test setup)
- Target: 0 violations WCAG 2.1 AA
- Test all filter components: UnifiedSearchBar, FilterSidebar, ActiveFiltersBar, SavedFilterPresets, PresetModal, MobileFilterSheet, VirtualizedPlanList

**E2E Tests (Playwright): 6 Critical Flows:**
1. **Search & Suggestions**: Type in search -> suggestions appear -> select discipline -> results filter
2. **Multi-select + URL persistence**: Ctrl+click 2 disciplines -> URL updates -> reload maintains state
3. **Preset save/load**: Configure filters -> save preset -> load preset -> state restored
4. **Mobile bottom sheet**: Open sheet -> select filters -> close -> list updates
5. **Keyboard navigation**: / focuses search, Tab navigates, Alt+1 loads preset
6. **Shareable URL**: Copy URL with filters -> new tab -> same state

**Test Requirements:**
- Run in headless Chromium
- Test desktop (1280x720) and mobile (390x844) viewports
- Screenshot on failure
- Trace on failure

### Files to Modify:
- package.json: add test:a11y and test:e2e scripts
- playwright.config.ts (if not exists)

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-9-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED), commits, one-line test summary, concerns.
