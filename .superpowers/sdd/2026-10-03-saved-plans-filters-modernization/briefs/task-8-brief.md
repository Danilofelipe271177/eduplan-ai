# Task 8: Virtualization + Performance Optimization

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Tasks 1-7 complete. Now optimizing performance with virtualization.

## Requirements (verbatim from plan section 8):

### Files to Create:
- app/static/js/components/filters/VirtualizedPlanList.jsx
- tests/performance/filter-performance.test.js

### Interfaces:
**Consumes:**
- filteredSavedPlans (memoized array)
- viewPlanDetail, handleOpenEditPlan, exportPlanToA4PDF, getSubjectColors
- activeDropdownPlanId, setActiveDropdownPlanId, setSharePlanModal, setDeleteConfirmPlan

**Produces:** VirtualizedPlanList component (replaces current list in SavedPlans.jsx)

### Component Spec (from plan section 8.1):

**VirtualizedPlanList Props:**
`javascript
interface VirtualizedPlanListProps {
  plans: Plan[];
  onViewDetail: (plan) => void;
  onEdit: (plan) => void;
  onExportPDF: (plan) => void;
  onShare: (plan) => void;
  onDelete: (plan) => void;
  getSubjectColors: (disciplina) => ColorTokens;
  activeDropdownId: string | null;
  setActiveDropdownId: (id) => void;
}
`

**Implementation Requirements:**
- Use @tanstack/react-virtual (preferred) or 
eact-window
- Item height: ~120px (estimate), overscan: 5
- Maintain dropdown menu functionality (portal or overflow visible)
- Windowing: only render visible items + overscan

**Performance Targets:**
- 500 plans filter -> render <50ms p95
- Time to Interactive (filters) <200ms
- Search keystroke -> suggestions <100ms
- Sidebar toggle animation 200ms ease-out
- Bundle size increase <15KB gzipped cumulative

**Code Splitting:**
- React.lazy for FilterSidebar, UnifiedSearchBar, PresetModal, MobileFilterSheet
- Suspense boundaries with fallback

### Tests Required:
- tests/performance/filter-performance.test.js
  - Benchmark: 500 plans filter time <50ms
  - Memory usage stable
  - No layout shift during virtualization

### Global Constraints:
- Bundle size <15KB cumulative
- WCAG 2.1 AA accessibility
- Performance targets from spec

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-8-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED), commits, one-line test summary, concerns.
