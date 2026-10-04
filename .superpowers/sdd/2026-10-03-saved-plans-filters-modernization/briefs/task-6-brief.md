# Task 6: Stitch Design System Update + Screen Generation

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Tasks 1-5 complete: All filter components implemented. Now updating the Stitch Design System and generating reference screens.

## Requirements (verbatim from plan section 5.1, 5.2, 9)

### Design System Update (via MCP Stitch):
Project: EduPlan Meus Planos (projects/5844881982690050339)
Design System: EduPlan BNCC Design System (assets/265f7bf8d82747eb8709ec5ed083f051)

New/Updated Tokens (from spec section 5.1):
spacing:
  sidebar-width: 17.5rem (280px)
  sidebar-width-collapsed: 3.5rem (56px)
  search-height: 3.5rem (56px)
  filter-chip-height: 2rem (32px desktop)
  filter-chip-height-sm: 1.75rem (28px mobile)
  accordion-header-height: 2.5rem (40px)
roundness:
  filter-chip: ROUND_FULL
  search-input: ROUND_XL
elevation:
  sidebar: LEVEL_2
  search-dropdown: LEVEL_3
  preset-modal: LEVEL_4
color:
  search-bg: surface-container-low
  search-border: outline-variant
  search-border-focus: primary
  filter-chip-selected-bg: primary
  filter-chip-selected-text: on-primary
  filter-chip-hover-bg: surface-container-high
  active-filter-chip-bg: primary-container
  active-filter-chip-text: on-primary-container
typography:
  search-input: { fontFamily: Inter, fontSize: 1rem, lineHeight: 1.5rem }
  filter-section-label: { fontFamily: Plus Jakarta Sans, fontSize: 0.75rem, fontWeight: 600, letterSpacing: 0.02em, textTransform: uppercase }
  filter-chip-label: { fontFamily: Plus Jakarta Sans, fontSize: 0.75rem, fontWeight: 500 }
  preset-name: { fontFamily: Plus Jakarta Sans, fontSize: 0.875rem, fontWeight: 500 }

### Screen Generation (via MCP Stitch):
Generate 5 reference screens using stitch_generate_screen_from_text:
1. FilterSidebar (DESKTOP) - 280px sidebar with 4 accordion sections
2. UnifiedSearchWithAutocomplete (DESKTOP) - Search bar with 4-section dropdown
3. ActiveFilterChips (DESKTOP) - Horizontal removable pills bar
4. FilterPresetManager (DESKTOP) - Preset list with save/load/delete
5. MobileBottomSheetFilters (MOBILE) - Bottom sheet 70% height with filter content

### Apply Design System:
Use stitch_apply_design_system to apply updated design system to all 5 generated screens.

### Export Tokens:
Export CSS custom properties / Tailwind config from Stitch and commit to repo.

### Files to Update in Repo:
- app/static/css/design-tokens.css (CSS custom properties)
- tailwind.config.js (Tailwind config updates)

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-6-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONCERNS/BLOCKED), commits, one-line test summary, concerns.
