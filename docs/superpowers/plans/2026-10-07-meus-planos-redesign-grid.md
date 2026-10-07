# Meus Planos de Aula — Redesign Evolutivo + Grid Vertical Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reeditar layout/design da página "Meus Planos de Aula" (evolutivo seguro + cards em grid vertical) com tokens DocenteIA, acessibilidade AA e sem quebrar E2E.

**Architecture:** 4 frentes paralelas com dono único por arquivo. Task 1 gera referências Stitch (só MCP). Tasks 2-4 editam arquivos disjuntos; `SavedPlans.jsx` tem edição sequencial final pelo integrador. TDD nos fixes, verificação Jest + build filters + Playwright/axe.

**Tech Stack:** React 18 UMD + Babel standalone, Vite 6 (só `build:filters` IIFE), Tailwind CDN + tokens `--rgb-*`, `@tanstack/react-virtual`, Jest 29 + Playwright + axe-core, MCP Stitch.

**Spec:** `design-system/docenteia/MASTER.md` + auditoria SavedPlans (§1-§4 do plano anterior) + decisões aprovadas: escopo evolutivo, grid vertical 2col/1col, 4 especialistas em paralelo.

## Global Constraints

- **Seletores/textos congelados E2E** (`tests/e2e/filters.spec.ts`): heading `Meus Planos de Aula`, `#saved-plans-title`, placeholder `Buscar por tema, disciplina, série ou habilidade...`, `#search-suggestions`, `#saved-plans-filter-sheet`/`-popover`, `#preset-name`, `#preset-shortcut`, `#preset-modal-title`, botão `Planos`, `role=checkbox` `/^Disciplina Geografia/`, `aria-label` `Filtros de planos de aula`, botão `Abrir filtros`.
- **Cópias:** fonte runtime `public/static/js/views/SavedPlans.jsx` (verificar em `public/index.html` + `src/main.jsx`); manter raiz e `app/static/js/views/` idênticas — editar UMA e sincronizar via hash antes do commit.
- **Filtros bundle:** fonte `app/static/js/{components/filters,context,hooks}/**` → `npm run build:filters`; `public/static/js/components/filters/*` é cópia morta: não editar.
- **Tokens:** primary `#0F766E` (texto branco 5.47:1), accent suave `#CCFBF1`/fg `#0B5C4E`, destructive `#DC2626`, bg `#F0FDFA`/fg `#134E4A`, Plus Jakarta Sans + Inter, 4.5:1, alvos ≥44px, `:focus-visible`, `prefers-reduced-motion`.
- **Sem features novas.** UI pt-BR, sem emoji-ícone, sem hover que desloca layout, transições 150-300ms.

## Review Focus

1. Card clicável via teclado (Tab + Enter abre detalhe) sem quebrar botões internos PDF/opções → teste Playwright + Jest.
2. Chips de filtro com `flex-wrap` + `aria-pressed`, sem `overflow:hidden` em 1 linha → teste axe + inspeção.
3. Paginação/contagem com `aria-live` e alvos 44px (hoje `w-8 h-8`=32px) → teste Playwright touch.
4. Datas nunca "Invalid Date"; seed ISO `YYYY-MM-DD` com label legado → teste Jest `_formatPlanDate`.
5. Sync das cópias + bundle regenerado → `jest savedplans-wiring` + diff hash + `build:filters`.

---

### Task 1: Stitch — telas de referência (só MCP, nenhum arquivo do repo)

**Files:** nenhum do repo. Artefatos no MCP Stitch.
**Interfaces:** Consome: MASTER.md. Produz: IDs das 3 telas + resumo visual.

- [ ] **Step 1: Criar projeto** `stitch_create_project` título `DocenteIA – Meus Planos`
- [ ] **Step 2: Criar design system** `customColor #0F766E`, `colorMode LIGHT`, `headlineFont PLUS_JAKARTA_SANS`, `bodyFont PLUS_JAKARTA_SANS`, `roundness ROUND_EIGHT`, `colorVariant TONAL_SPOT`
- [ ] **Step 3: Gerar 3 screens** desktop cheio (hero + bento 3 + busca + Abrir filtros com badge + pills + grid 2col + Ordenado por + paginação), desktop vazio (com Limpar filtros), mobile 390 (hero compacto + 1col + bottom sheet)
- [ ] **Step 4: Confirmar** `stitch_list_screens` + `stitch_get_screen`, registrar IDs no report

### Task 2: Hero / Bento / Busca / Filtros (dono: PageHero + filter components)

**Files:**
- Modify: `app/static/js/components/PageHero.jsx`, `app/static/js/components/filters/UnifiedSearchBar.jsx`, `app/static/js/components/filters/ActiveFiltersBar.jsx`, `app/static/js/components/filters/FilterPopover.jsx`, `app/static/js/components/filters/MobileFilterSheet.jsx`
- Test: `tests/components/SavedPlansFilters.test.jsx` (novo ou existente)
**Interfaces:** Consome tokens `--rgb-*`. Produz: busca `h-12`, `flex-wrap` chips, `aria-controls` correto por breakpoint.

- [ ] **Step 1: Escrever teste failing** chips com `aria-pressed` + `flex-wrap`, busca mantém placeholder e `#search-suggestions`
- [ ] **Step 2: Rodar e ver FAIL** `npx jest tests/components/SavedPlansFilters -v`
- [ ] **Step 3: Implementar** `h-14→h-12`, `px-3→px-4` mobile, `pb-40→pb-12`, badge contagem real, `aria-controls` desktop=`saved-plans-filter-popover` / <1024=`saved-plans-filter-sheet`
- [ ] **Step 4: Rodar e ver PASS** + `npm run build:filters`
- [ ] **Step 5: Commit** `git add <files>`

### Task 3: Cards grid vertical + lista + paginação (dono: VirtualizedPlanList + região de lista em SavedPlans)

**Files:**
- Modify: `app/static/js/components/filters/VirtualizedPlanList.jsx`, `public/static/js/views/SavedPlans.jsx` (só região `PlainPlanListFallback` + `listBlock` + paginação)
- Test: `tests/components/SavedPlansCards.test.jsx`
**Interfaces:** Consome `_formatPlanDate`. Produz: cards `button` nativo focável, grid 2col/1col, paginação 44px.

- [ ] **Step 1: Escrever teste failing** card focável Tab+Enter, sem `div onClick`, sem "Invalid Date"
- [ ] **Step 2: Rodar e ver FAIL**
- [ ] **Step 3: Implementar** grid `grid-cols-1 sm:grid-cols-2`, card vertical (capa/disciplina, título `button`, meta, ações PDF/opções com `stopPropagation` + `aria-label`), `tabIndex 0` + `onKeyDown`, paginação `w-11 h-11`, `aria-live` contagem
- [ ] **Step 4: Rodar e ver PASS**, sincronizar cópias SavedPlans
- [ ] **Step 5: Commit**

### Task 4: Tokens / estados / QA (dono: styles.css + Toast + wiring)

**Files:**
- Modify: `public/static/styles.css` (ou `app/static/styles.css` canônico), `Toast.jsx`, `tests/e2e/filters.spec.ts` (só adicionar)
- Test: Jest + Playwright + axe
**Interfaces:** Consome tudo. Produz: contraste AA, skeleton/erro, wiring verde.

- [ ] **Step 1: Tokens** `--primary-container`/`--on-primary-container`/`--surface-container-low` ou troca por `--rgb-*` existentes; `#f4245e`→`#DC2626`
- [ ] **Step 2: Estados** skeleton `aria-busy` altura reservada + erro IndexedDB com "Tentar novamente" + `Toast role=status aria-live=polite`
- [ ] **Step 3: Sync + build** cópias SavedPlans idênticas, `npm run build:filters`, bundles idênticos
- [ ] **Step 4: QA** `npx jest --runInBand` PASS, `npx playwright test` 24 PASS + novos (Tab+Enter, custom range, recent persiste, axe full), screenshots `_qa_screenshots/after/` desktop+mobile
- [ ] **Step 5: Commit**
