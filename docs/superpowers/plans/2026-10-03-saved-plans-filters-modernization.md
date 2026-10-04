# Modernização dos Filtros - Implementation Plan

**Spec:** docs/superpowers/specs/2026-10-03-saved-plans-filters-modernization-design.md

## Tasks Overview

### Task 1: FilterContext Provider + Hooks
- Create: app/static/js/context/FilterContext.jsx
- Create: app/static/js/hooks/useFilters.js, useFilterPresets.js, useRecentSearches.js, useURLSync.js
- Modify: app/static/js/views/SavedPlans.jsx (wrap com provider)
- Tests: context, hooks

### Task 2: UnifiedSearchBar Component
- Create: app/static/js/components/filters/UnifiedSearchBar.jsx
- Tests: autocomplete, keyboard nav, suggestion selection
- Integrate: substituir input atual (linhas 208-228)

### Task 3: FilterSidebar + FilterSection + FilterChip
- Create: 3 components em app/static/js/components/filters/
- Accordion sections: Disciplinas, Turmas, Ordenação, Período
- Multi-select chips com contadores dinâmicos
- Integrate: substituir linhas 174-445

### Task 4: ActiveFiltersBar
- Create: app/static/js/components/filters/ActiveFiltersBar.jsx
- Removable pills para cada filtro ativo
- Contador resultados com aria-live

### Task 5: SavedFilterPresets + PresetModal
- Create: 2 components
- localStorage eduplan:saved-presets
- Atalhos Alt+1-9

### Task 6: Stitch Design System Update
- stitch_update_design_system com tokens seção 5.1
- stitch_generate_screen_from_text x5 (desktop + mobile)
- stitch_apply_design_system
- Export tokens para repo

### Task 7: Mobile Bottom Sheet + Responsive
- Create: MobileFilterSheet.jsx, useMediaQuery.js
- Layouts: Desktop (sidebar), Tablet (drawer), Mobile (bottom sheet)

### Task 8: Virtualization + Performance
- @tanstack/react-virtual para lista 500+ planos
- Target: <50ms filter -> render
- Code splitting React.lazy

### Task 9: A11y + E2E Tests
- Playwright tests: 6 fluxos críticos
- axe-core audit: 0 violations WCAG 2.1 AA

### Task 10: Feature Flag + Legacy Bridge + Cleanup
- NEW_FILTERS_ENABLED flag
- Bridge adapter para props legados
- Remover código antigo após validação

### Task 11: Documentation + Storybook
- docs/filters-modernization.md
- Stories para todos componentes
- CHANGELOG.md
