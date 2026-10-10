# Meus Planos Cards 3 Linhas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lista de planos salvos em "Meus Planos de Aula" com textos 100% contidos nos cards, resumo max 3 linhas com expandir, cards padronizados em altura fixa.

**Architecture:** Card `article flex flex-col h-fixa overflow-hidden` com 3 zonas de altura fixa (header, meio título-2 + resumo-3, footer mt-auto); grid 1col <1024px / 2col ≥1024px; virtualizer com altura fixa sem `absolute` que quebra grid; referência visual gerada no Stitch MCP.

**Tech Stack:** React JSX (SavedPlans.jsx + VirtualizedPlanList.jsx), Tailwind (line-clamp), Stitch MCP (screen referência), Jest + Playwright.

**Spec:** Entendimento validado em chat 2026-10-07 (corte estrito virou expandir; altura fixa igual; título 2 + resumo 3) + `design-system/docenteia/pages/meus-planos.md` + design system Stitch `assets/5bc84337ed964e25b0d236f37a5c80e0` (EduPlan AI) no projeto `projects/11970265215242204289`.

## Global Constraints

- Seletores/textos congelados E2E (`tests/e2e/filters.spec.ts`) e Jest: heading `Meus Planos de Aula`, `#saved-plans-title`, placeholder `Buscar por tema, disciplina, série ou habilidade...`, `#search-suggestions`, `role=list Lista de planos`, `#plan-title-{id}`, `Ver detalhes do plano`, `Baixar PDF do plano`, `Mais opções para`, paginação, `Abrir filtros`, `#saved-plans-filter-sheet`, `aria-label Filtros de planos de aula` — NÃO renomear/remover.
- Tokens EduPlan AI: card `#FFFFFF`, borda `#E2E8F0`, hover `#CCFBF1` + Level2 shadow, primary `#0F766E`, `rounded-xl 16px`, pills `9999px`, `Plus Jakarta Sans` títulos + `Inter` corpo.
- A11y: contraste ≥4.5:1, alvos ≥44px, `focus-visible 2px #0F766E offset 2px`, `prefers-reduced-motion`, teclado Tab+Enter/Espaço, `aria-expanded` no ver-mais, `• aria-hidden`, `time dateTime` preservado.
- Hover só `border/shadow`, proibido `translate/scale`; transições 150-300ms.
- 3 cópias `SavedPlans.jsx` byte-idênticas (raiz + `app/static/js/views/` + verificar terceira) — replicar edit em todas.
- TDD: teste failing primeiro, ver vermelho, mínimo para verde, suite cheia verde.

## Review Focus

- Resumo com 200+ chars não vaza nem cria scroll-x, corta em 3 linhas com ellipsis.
- Título com 120+ chars corta em 2 linhas sem estourar card nem cobrir resumo.
- Card sem `visao_geral` mantém mesma altura (espaço reservado, sem CLS).
- Expandir `ver mais` não muda altura do card nem reflow da página (scroll interno).
- Foco teclado visível e não cortado por `overflow-hidden` no virtualizer.

---

### Task 0: Referência Stitch (coordenador executa via MCP, sem código)

**Files:** nenhum (somente leitura MCP).

- [ ] **Step 1:** `stitch_generate_screen_from_text` em `11970265215242204289` com `designSystem assets/5bc84337ed964e25b0d236f37a5c80e0`, `DESKTOP`, prompt card 2col com título 2 linhas + resumo 3 linhas + ver-mais.
- [ ] **Step 2:** `stitch_get_screen` → extrair padding, gap, clamp, min-heights.
- [ ] **Step 3:** Registrar medidas no ledger para Tasks 1-3.

### Task 1: Card padronizado h-fixa + clamp

**Files:**
- Modify: `SavedPlans.jsx:208-298` (e cópias idênticas em `app/static/js/views/SavedPlans.jsx`)
- Test: `tests/components/SavedPlansCards.test.jsx`

**Interfaces:**
- Consumes: medidas Task 0 (ex: card `h-[312px]`, título `min-h-[48px]`, resumo `min-h-[66px]`).
- Produces: classe card padrão `plan-card-fixed` (h-fixa + overflow-hidden) usada pela Task 3.

- [ ] **Step 1: Escrever teste failing** — resumo longo corta em 3 linhas (`line-clamp-3`), título em 2 (`line-clamp-2`), card altura fixa igual para 2 planos diferentes.
- [ ] **Step 2: Rodar e ver FAIL** com `line-clamp-2` atual / sem clamp no título.
- [ ] **Step 3: Implementar** `article h-[312px] flex flex-col overflow-hidden`, título `line-clamp-2 break-words min-h-[48px]`, resumo `line-clamp-3 leading-[22px] min-h-[66px] break-words overflow-hidden`, série `truncate`, replicar nas cópias.
- [ ] **Step 4: Rodar teste** — esperar PASS + suite Jest cards verde.
- [ ] **Step 5: Commit** `feat(planos): cards altura fixa titulo-2 resumo-3`.

### Task 2: Virtualizer altura fixa sem quebrar grid

**Files:**
- Modify: `app/static/js/components/filters/VirtualizedPlanList.jsx:45,89,92,125-143`
- Test: `tests/components/filters/VirtualizedPlanList.test.jsx`

**Interfaces:**
- Consumes: altura fixa da Task 1.
- Produces: `estimateSize` calibrado + grid 2col funcional no virtualizado.

- [ ] **Step 1: Teste failing** — 2 cards virtualizados mesma altura, sem sobreposição, grid 2col em 1280px.
- [ ] **Step 2: Rodar e ver FAIL** (absolute + 248px corta/sobrepõe).
- [ ] **Step 3: Implementar** `estimateSize => altura Task 1 (~310)`, remover `absolute` que anula grid, manter `overflow-hidden` sem cortar foco.
- [ ] **Step 4: Rodar teste** — PASS.
- [ ] **Step 5: Commit** `fix(planos): virtualizer altura fixa grid 2col`.

### Task 3: Ver mais / ver menos dentro do card

**Files:**
- Modify: mesmos de Task 1 (bloco resumo)
- Test: `tests/components/SavedPlansStates.test.jsx` (adicionar caso expandir)

**Interfaces:**
- Consumes: `plan-card-fixed` da Task 1.
- Produces: botão expandir com `aria-expanded`.

- [ ] **Step 1: Teste failing** — botão `ver mais` com `aria-expanded=false` → click expande (`aria-expanded=true`, texto completo em scroll interno), `ver menos` recolhe.
- [ ] **Step 2: Rodar e ver FAIL** (botão não existe).
- [ ] **Step 3: Implementar** botão `text-primary text-xs font-semibold min-h-[44px]`, expandido usa `max-h + overflow-y-auto` interno, card mantém `h-fixa`, `stopPropagation` preservado.
- [ ] **Step 4: Rodar teste** — PASS.
- [ ] **Step 5: Commit** `feat(planos): resumo expansivel dentro do card`.

### Task 4: QA build + E2E + screenshots

**Files:** nenhum novo (verificação).

- [ ] **Step 1:** `npm run build:filters` (se aplicável) + Jest cards/states/virtualizer.
- [ ] **Step 2:** Playwright `tests/e2e/filters.spec.ts` (seletores intactos).
- [ ] **Step 3:** Screenshots 375/768/1024/1440 — sem scroll-x, sem vazamento, grid 1col/2col.
- [ ] **Step 4:** Checar contraste AA + foco visível + reduced-motion.
