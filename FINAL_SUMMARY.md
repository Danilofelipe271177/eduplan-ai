# Rubrica Expand/Collapse Tests - Summary

## Test File Created
`tests\rubric_expand_collapse.test.js` (5.366 bytes, created 17/09/2026)

## Test Structure
- `describe('Rubrica Expand/Collapse')` block
- 11 `test()` cases covering all specified functionality

## Test Cases (11 total)
1. `restaura expandedDims do localStorage` - LocalStorage persistence
2. `restaura expandedCriterios do localStorage` - LocalStorage persistence  
3. `aria-label presente em botões` - ARIA labels on buttons
4. `aria-expanded tem valor booleano em botões de ação massa` - Boolean attributes
5. `Enter/Space toggle funciona em botão expandir todas` - Enter key
6. `Enter/Space toggle funciona em botão recolher todas` - Space key
7. `regressão: expand/collapse funcional - expandir todas` - Functional expand
8. `regressão: expand/collapse funcional - recolher todas` - Functional collapse
9. `regressão: ícone individual toggle a dimensão correta` - Individual toggle
10. `regressão: ícone rota 180° quando dimensão está expandida` - rotate-180 class
11. `regressão: critérios individuais ainda expandem/recolem corretamente` - Criteria toggling

## RubricaView.jsx Features Verified
- localStorage persistence (`eduplan_rubric_expanded`, `eduplan_rubric_criterios`)
- `aria-label` on all action buttons
- `aria-expanded` boolean attributes
- Enter/Space key handlers
- `rotate-180` class on expanded icons
- `expand_more` icons for individual criteria

## Current Limitation
Tests cannot fully execute in current Jest/jsdom environment because `window.RubricaView` is not automatically loaded. The component assigns to `window.RubricaView` at runtime but the test setup doesn't load it automatically.

## To Execute Tests
Options:
1. Configure Jest `moduleNameMapper` in `package.json`
2. Use Vitest (project has Vite configured, natively supports JSX imports)
3. Add setup file that loads RubricaView component before tests