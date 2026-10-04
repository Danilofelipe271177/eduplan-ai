# Task 5: SavedFilterPresets + PresetModal

## Project Context
EduPlan AI - Meus Planos de Aula filters modernization. Tasks 1-4 complete. Now building the presets system.

## Requirements (verbatim from plan)

### Files to Create:
- app/static/js/components/filters/SavedFilterPresets.jsx
- app/static/js/components/filters/PresetModal.jsx
- tests/components/filters/SavedFilterPresets.test.jsx
- tests/components/filters/PresetModal.test.jsx

### Interfaces:
**Consumes (from FilterContext/useFilters + useFilterPresets):**
- state.presets (SavedPreset[])
- state (current filters: search, disciplines[], classes[], sort, period, customPeriod)
- actions.savePreset(name), actions.loadPreset(id), actions.deletePreset(id)

**Produces:** SavedFilterPresets, PresetModal components

### Component Spec (from plan section 4.4):

**SavedFilterPresets Props:**
interface SavedFilterPresetsProps {
  presets: SavedPreset[];
  currentFilters: ActiveFilters;
  onSavePreset: (name: string) => void;
  onLoadPreset: (preset: SavedPreset) => void;
  onDeletePreset: (id: string) => void;
}

**SavedPreset Structure:**
interface SavedPreset {
  id: string;           // uuid
  name: string;         // Matematica 7o Ano
  filters: ActiveFilters; // snapshot completo
  createdAt: number;    // timestamp
  shortcut?: number;    // 1-9 para atalho teclado
}

**UI Requirements:**
- Lista expansivel na sidebar (ultima secao do FilterSidebar)
- Cada preset: nome + badge atalho (Alt+N) + acoes (carregar, renomear, excluir)
- Botao Salvar filtro atual abre PresetModal
- Atalho: Alt+1...Alt+9 carrega preset correspondente

**PresetModal Props:**
interface PresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, shortcut?: number) => void;
  suggestedShortcut: number; // primeiro livre 1-9
  defaultName?: string; // ex: Filtro salvo em DD/MM
}

**Modal Features:**
- Input nome (max 30 chars, unique validation)
- Sugestao atalho livre (Alt+1-9)
- Botoes Salvar/Cancelar
- Focus trap, Esc fecha, Enter salva
- Level 4 elevation (modal)

### Integration:
- Used in FilterSidebar (last section)
- Global Alt+1...Alt+9 via useHotkeys in FilterContext
- localStorage: eduplan:saved-presets

### Tests Required:
- tests/components/filters/SavedFilterPresets.test.jsx
  - Renders preset list with name, shortcut badge, actions
  - Load preset calls onLoadPreset with correct preset
  - Delete preset calls onDeletePreset
  - Save button opens PresetModal with suggested shortcut
  - Alt+1..9 loads correct preset
- tests/components/filters/PresetModal.test.jsx
  - Opens with suggested shortcut
  - Validates name (required, max 30, unique)
  - Saves with name + optional shortcut
  - Cancel closes without saving
  - Esc closes, Enter saves
  - Focus trap works

### Global Constraints:
- Bundle size <15KB cumulative
- WCAG 2.1 AA accessibility
- Touch targets 44x44px desktop, 48x48px mobile
- Design tokens from EduPlan BNCC Design System
- Material Symbols for icons (save, keyboard_arrow_right, delete, close)

### Report File:
Write report to: .superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/task-5-report.md

### Report Contract:
Return ONLY: status (DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED), commits, one-line test summary, concerns.
