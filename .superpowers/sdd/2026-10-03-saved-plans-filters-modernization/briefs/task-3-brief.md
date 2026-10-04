# Task 3: FilterSidebar + FilterSection + FilterChip

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Tasks 1-2 complete: FilterContext + UnifiedSearchBar ready. Now building the sidebar with accordion sections.

## Requirements (verbatim from plan)

### Files to Create:
- app/static/js/components/filters/FilterSidebar.jsx
- app/static/js/components/filters/FilterSection.jsx (accordion reusable)
- app/static/js/components/filters/FilterChip.jsx (base chip with states)
- tests/components/filters/FilterSidebar.test.jsx
- tests/components/filters/FilterSection.test.jsx
- tests/components/filters/FilterChip.test.jsx

### Interfaces:
**Consumes (from FilterContext/useFilters):**
- state.disciplines (string[])
- state.classes (string[])
- state.sort (SortKey)
- state.period (PeriodKey)
- state.collapsedSections (Set<string>)
- actions.toggleDiscipline, actions.toggleClass, actions.setSort, actions.setPeriod, actions.toggleSection
- disciplines[] (from savedPlans - unique)
- classesList[] (from props)
- getSubjectColors (for discipline chip colors)

**Produces:** FilterSidebar, FilterSection, FilterChip components

### Component Spec (from plan section 4.2):

**FilterSidebar Props:**
`javascript
interface FilterSidebarProps {
  disciplines: DisciplineOption[];
  classes: ClassOption[];
  activeFilters: ActiveFilters;
  onFilterChange: (filters: Partial<ActiveFilters>) => void;
  collapsedSections: Set<string>;
  onToggleSection: (section: string) => void;
  presets: SavedPreset[];
  onSavePreset: (name: string, filters: ActiveFilters) => void;
  onLoadPreset: (preset: SavedPreset) => void;
  onDeletePreset: (id: string) => void;
}
`

**Sections (Accordion):**

| Section | Type | Multi | Chips | Persistence |
|---------|------|-------|-------|-------------|
| Disciplinas | Checkbox chips | Yes | Color-coded by subject | URL + localStorage |
| Turmas | Checkbox chips | Yes | Shift icon + student count | URL + localStorage |
| Ordenação | Radio chips | No | 6 options | URL |
| Período | Radio chips | No | 5 presets + Custom | URL |

**Chip States (visual):**
- Default: bg-white border-border text-foreground
- Hover: bg-muted/50 border-border-hover shadow-sm
- Selected: bg-primary text-primary-foreground border-primary shadow-xs
- Disabled: opacity-50 cursor-not-allowed (when 0 results)

**Dynamic Counters:**
- Each chip shows (N) = plans matching if ONLY that filter applied
- Update via useMemo with 100ms debounce after other filter changes

### FilterSection (Accordion) Spec:
- Button with aria-expanded, aria-controls pointing to panel
- Chevron icon rotates on expand
- Header: section label (uppercase, tracking-wider) + total count
- Panel: hidden when collapsed, max-height transition 200ms ease-out
- Collapsed state controlled by collapsedSections Set

### FilterChip Spec:
- Props: label, selected, disabled, count, icon, color (subject colors), onClick, type (checkbox|radio)
- Checkbox type: multi-select, square-ish pill with check indicator
- Radio type: single-select, round pill
- Accessibility: role=checkbox|radio, aria-checked, aria-label with count
- Rounded-full, filter-chip-height: 32px desktop, 28px mobile

### Integration:
- Replace SavedPlans.jsx filter section (original lines 174-445)
- Position in layout: Sidebar (280px fixed) left of main content
- Desktop: always visible; Tablet/Mobile: handled by Task 7 (drawer/bottom sheet)

### Tests Required:
- FilterChip: renders states correctly, accessibility attributes, click handlers
- FilterSection: accordion expand/collapse, aria attributes, animation
- FilterSidebar: all 4 sections render, multi-select works, counters update, presets section at bottom

### Global Constraints:
- Bundle size <15KB cumulative
- WCAG 2.1 AA accessibility
- Touch targets 44x44px desktop, 48x48px mobile
- Design tokens from EduPlan BNCC Design System
- Material Symbols for icons

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-3-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED), commits, one-line test summary, concerns.
