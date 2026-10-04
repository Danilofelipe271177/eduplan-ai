# Task 7: Mobile Bottom Sheet + Responsive Integration

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Tasks 1-6 complete. Now implementing responsive layouts and mobile bottom sheet.

## Requirements (verbatim from plan section 7, 3.2):

### Files to Create:
- app/static/js/components/filters/MobileFilterSheet.jsx
- app/static/js/hooks/useMediaQuery.js
- Modify: app/static/js/views/SavedPlans.jsx (responsive layout)

### Interfaces:
**Consumes:**
- FilterContext (useFilters)
- FilterSidebar content (reused in bottom sheet)
- UnifiedSearchBar (reused in mobile header)

**Produces:**
- MobileFilterSheet component
- useMediaQuery hook
- Responsive layout in SavedPlans.jsx

### Component Spec (from plan):

**useMediaQuery.js:**
`javascript
function useMediaQuery(query) {
  // Returns boolean for matchMedia(query).matches
  // Updates on resize
}
`
Usage: const isMobile = useMediaQuery('(max-width: 767px)')
       const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1023px)')

**MobileFilterSheet.jsx:**
- Fixed bottom sheet, 70% height, backdrop-blur-md bg-surface/95
- Handle drag indicator, swipe down to close (touch events)
- Content: FilterSidebar component (scrollable)
- Focus trap, aria-modal=true, role=dialog
- Animation: translate-y-full -> translate-y-0 (200ms ease-out)
- Close button in header
- Touch targets: 48x48px minimum

**SavedPlans.jsx Responsive Layout:**
- Desktop (>=1024px): Two-column grid (sidebar 280px fixed + main flex-1)
- Tablet (768-1023px): Toggle button in TopBar opens drawer lateral (320px)
- Mobile (<768px): Single column, button in TopBar opens bottom sheet
- CSS Grid / Flexbox with media queries Tailwind

### Tests Required:
- tests/components/filters/MobileFilterSheet.test.jsx
  - Opens/closes with button
  - Swipe down closes
  - Focus trap works
  - Contains FilterSidebar content
  - Animation plays
- tests/hooks/useMediaQuery.test.js
  - Returns correct match for query
  - Updates on resize

### Global Constraints:
- Bundle size <15KB cumulative
- WCAG 2.1 AA accessibility
- Touch targets 44x44px desktop, 48x48px mobile
- Design tokens from EduPlan BNCC Design System
- 60fps animations

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-7-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONCERNS/BLOCKED), commits, one-line test summary, concerns.
