# Task 2: UnifiedSearchBar Component

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Task 1 completed: FilterContext + hooks ready. Now building UI components.

## Requirements (verbatim from plan)

### Files to Create:
- app/static/js/components/filters/UnifiedSearchBar.jsx
- app/static/js/components/filters/UnifiedSearchBar.stories.jsx (Storybook)
- tests/components/filters/UnifiedSearchBar.test.jsx
- Modify: app/static/js/views/SavedPlans.jsx (import and use)

### Interfaces:
**Consumes:** 
- state.search, state.recentSearches, state.disciplines, state.classes
- actions.setSearch, actions.addRecentSearch
- getSubjectColors (for discipline colors)
- classesList (for class suggestions)

**Produces:** UnifiedSearchBar component with props per spec section 4.1

### Component Spec (from plan section 4.1):

**Props:**
`javascript
interface UnifiedSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  suggestions: SearchSuggestions;
  recentSearches: string[];
  disabled?: boolean;
}
`

**SearchSuggestions structure:**
- disciplines: string[] (discipline names)
- classes: { id, name, students_count, shift }[]
- skills: string[] (BNCC codes like EF07MA01)

**Dropdown Structure (from plan):**
Search input with dropdown containing 4 sections: Historico recente, Disciplinas (color-coded chips), Turmas (with shift icons and student counts), Habilidades BNCC (skill codes)

**Behavior Requirements:**
- Debounce: 150ms (search), 0ms (keyboard navigation)
- Keys: up/down navigate, Enter select, Esc close, / focus input (global)
- Click outside closes (useClickOutside hook)
- Scroll loads more (pagination 20 items)
- Selecting discipline/turma/skill: fills input AND calls corresponding action
- Input: aria-autocomplete=list, aria-controls=suggestions, aria-activedescendant
- Styles: search-height: 56px, roundness: ROUND_XL, search-bg: surface-container-low

### Integration with SavedPlans.jsx:
- Import UnifiedSearchBar
- Replace current search input (lines 208-228 in original)
- Connect to useFilters() state/actions
- Pass suggestions derived from state.disciplines, classesList, etc.

### Tests Required:
- tests/components/filters/UnifiedSearchBar.test.jsx
  - Renders input with autocomplete dropdown
  - Keyboard navigation (up/down/Enter/Esc)
  - Suggestion selection fills input AND triggers action
  - Debounce behavior (150ms)
  - Click outside closes dropdown
  - Recent searches section with clear button
  - Discipline chips with colors from getSubjectColors
  - Class chips with shift icons and student counts
  - BNCC skill codes displayed
  - Accessibility: aria attributes, focus management

### Global Constraints:
- Bundle size increase <15KB gzipped (cumulative)
- Accessibility WCAG 2.1 AA
- Touch targets: 44x44px desktop, 48x48px mobile
- Design tokens from EduPlan BNCC Design System
- Material Symbols for icons

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-2-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED), commits, one-line test summary, concerns.
