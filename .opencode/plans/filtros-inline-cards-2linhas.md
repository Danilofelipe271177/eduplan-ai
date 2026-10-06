# Filtros inline na tela "Meus Planos de Aula" + cards com resumo de 2 linhas

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Tasks use `- [ ]` checkboxes.

**Goal:** Exibir os 4 grupos de filtro (DISCIPLINAS, TURMAS, ORDENAÇÃO, PERÍODO) sempre visíveis na própria tela no desktop (≥1024px), substituindo o popover; manter o bottom sheet no mobile/tablet (<1024px); e ajustar os cards de plano de aula para mostrar o resumo (`visao_geral`) em no máximo 2 linhas com corte (line-clamp-2), em desktop e mobile.

**Architecture:** 4 tasks com dono único por arquivo. Tasks A e B são paralelas (arquivos disjuntos — ressalva abaixo). Task C depende de A+B. Task D é build + sincronização das cópias + QA final. A lógica de filtragem/ordenação não muda.

**Tech Stack:** React 18 UMD + Babel Standalone servidos como SPA, componentes de filtros em `app/static/js/components/filters/` compilados por `npm run build:filters` (Vite IIFE → `filters.bundle.js`), Tailwind CDN com tokens `--rgb-*`, Jest (jsdom) + Playwright E2E/axe.

**Spec:** Aprovação em chat do usuário (2026-10-06): (1) "Exibir os 4 filtros na própria tela"; (2) resumo "2 linhas com corte (line-clamp-2)" em desktop e mobile; (3) "Inline no desktop, sheet no mobile".

## Global Constraints

- **Gate de cópias:** `__tests__/savedplans-wiring.test.js` exige `SavedPlans.jsx` byte-idêntico nas 3 cópias: raiz (`SavedPlans.jsx`), `app/static/js/views/SavedPlans.jsx`, `public/static/js/views/SavedPlans.jsx`. Fonte runtime = `public/` (servida pela Vercel). Editar `app/static/js/views/SavedPlans.jsx` e copiar para as outras 2 ao final da task.
- **Bundle de filtros:** fonte = `app/static/js/{components,context,hooks,utils}/**` + `filters-entry`. `npm run build:filters` regenera `filters.bundle.js` (e o espelho em `app/`). **Não editar** `public/static/js/components/filters/*` (cópia morta).
- **Seletores/textos congelados pelos E2E (tests/e2e/filters.spec.ts) e Jest:** heading `Meus Planos de Aula`, `#saved-plans-title`, placeholder `Buscar por tema, disciplina, série ou habilidade...`, `#search-suggestions`, `#saved-plans-filter-sheet` (mobile), `#preset-name`, `#preset-shortcut`, `#preset-modal-title`, botão `Planos`, `role=checkbox` `/^Disciplina Geografia/`, aria-label `Filtros de planos de aula`, botão `Abrir filtros` (mobile/tablet).
- **Locator E2E do painel:** `filterPanel = getByRole('dialog', { name: 'Filtros de planos de aula' })` — a sheet mobile mantém `role="dialog"`; o painel inline desktop NÃO deve ser dialog (seção sempre visível não é diálogo) e o locator do E2E será atualizado na Task C.
- **Flag:** `NEW_FILTERS_ENABLED` (default true). Caminho legado (flag OFF) em `SavedPlans.jsx` já exibe os 4 filtros inline — **não mexer** no bloco legado (linhas ~934-1184).
- **Tokens/design system** (`design-system/docenteia/MASTER.md`): primary teal, alvos ≥44px, `:focus-visible`, contraste 4.5:1, UI em pt-BR, sem emojis como ícones.
- **Sem features novas** além do escopo (nada de novos filtros, presets ou ações).

## Review Focus

1. Painel inline só em desktop (≥1024px = `isDesktop`); sheet segue em <1024px; `presetNode` monta em no máximo 1 lugar por viewport (evita `#preset-name` duplicado).
2. Gatilho "Abrir filtros" não é mais renderizado em desktop; em <1024px mantém `aria-controls="saved-plans-filter-sheet"` (sheet) — conferir como `UnifiedSearchBar` recebe `filtersTrigger` e o que o `MobileFilterSheet` usa para `aria-controls`.
3. `FilterPopover` sai do fluxo em `SavedPlans.jsx` (o componente e seus testes unitários podem permanecer sem uso — não apagar, é limpeza separada).
4. Card: `visao_geral` com `line-clamp-2`, visível também no mobile (remover `hidden sm:block`) nos DOIS renderizadores (`PlainPlanListFallback` em SavedPlans.jsx:261 e `VirtualizedPlanList.jsx:125`).
5. `VirtualizedPlanList`: linhas de altura fixa (`estimateSize: () => 150`, sem `measureElement`, `overflow-hidden` na linha) — o valor precisa acomodar o resumo de 2 linhas sem cortar. Verificar visualmente.
6. Testes que congelam o popover desktop precisam ser atualizados: `tests/components/SavedPlansStates.test.jsx` (describe "aria-controls por breakpoint"), `tests/feature-flags.test.js` (asserções de popover montado/`data-filter-trigger`), `tests/e2e/filters.spec.ts` (helper `openFilterPanel`, asserções `toBeHidden` pós-seleção em desktop, teste 7 "Breakpoint routing", C1 gatilho × "Limpar busca").

## Tasks

### Task 1 — Painel de filtros inline no desktop (SavedPlans.jsx + testes Jest)

**Files:**
- Modify: `app/static/js/views/SavedPlans.jsx` (+ sync para a raiz e `public/`)
- Modify: `tests/components/SavedPlansStates.test.jsx`, `tests/feature-flags.test.js`
- Test: `npx jest SavedPlansStates feature-flags savedplans-wiring --runInBand`

- [ ] No card de filtros do desktop (bloco `!isMobile && !isTablet && savedPlans.length > 0`, ~linha 924), após `{searchBar}`, montar o painel inline quando `isDesktop`:
  ```jsx
  {isDesktop && window.FilterSidebar && (
    <div className="pt-4 border-t border-border">
      <div className="flex items-center justify-between mb-3">
        {/* ícone filter_list + "Filtros" + badge de contagem (isFiltering) + botão "Limpar todos os filtros" quando isFiltering */}
      </div>
      <window.FilterSidebar variant="panel" {...filterSidebarProps} />
      {presetNode}
    </div>
  )}
  ```
  Reusar `filterSidebarProps` já existente (nada de novo estado).
- [ ] `filtersTrigger`: renderizar somente quando `!isDesktop` (mobile/tablet). Em desktop o botão "Abrir filtros" some da `UnifiedSearchBar`.
- [ ] Remover o bloco `<FilterPopover …>` da `searchBar` (~linhas 633-642). Manter `MobileFilterSheet` intacto.
- [ ] `presetNode`: montar no painel inline (desktop) E deixar na sheet (mobile) — nunca ambos (`isDesktop` e sheet são mutuamente exclusivos). Se hoje for montado incondicionalmente em ambos, ajustar.
- [ ] Atualizar `tests/components/SavedPlansStates.test.jsx` — describe "SavedPlans — aria-controls por breakpoint": desktop assera painel inline sempre montado (sem trigger "Abrir filtros", sem `#saved-plans-filter-popover`, seções Disciplinas/Turmas/Ordenação/Período visíveis); teste mobile (trigger → `#saved-plans-filter-sheet`) permanece.
- [ ] Atualizar `tests/feature-flags.test.js`: com flag ON, popover não é mais montado; asserir o painel inline (seções do FilterSidebar) e o comportamento por breakpoint.
- [ ] Sync das 3 cópias de `SavedPlans.jsx` (raiz, `app/`, `public/` byte-idênticas).
- [ ] `npx jest SavedPlansStates feature-flags savedplans-wiring --runInBand` → PASS.

### Task 2 — Card com resumo de 2 linhas (VirtualizedPlanList + fallback)

**Files:**
- Modify: `app/static/js/components/filters/VirtualizedPlanList.jsx`
- Modify: `app/static/js/views/SavedPlans.jsx` (SOMENTE o card do `PlainPlanListFallback`, ~linhas 260-262)
- Test: `npx jest VirtualizedPlanList SavedPlansCards --runInBand`
- **Conflito conhecido com a Task 1:** ambas tocam `SavedPlans.jsx`. Executar SEQUENCIALMENTE (1 depois 2) — não paralelas — ou a Task 2 edita só `VirtualizedPlanList.jsx` e deixa o patch do fallback para a Task 1 (decisão do controller na dispatch).

- [ ] `VirtualizedPlanList.jsx:124-128`: `<p className="hidden sm:block text-xs text-muted-foreground line-clamp-1 mt-0.5">` → `className="block text-xs text-muted-foreground line-clamp-2 mt-0.5"` (resumo visível em mobile e desktop, no máximo 2 linhas com reticências).
- [ ] `SavedPlans.jsx` `PlainPlanListFallback` (~linha 261): mesma troca (`hidden sm:block … line-clamp-1` → `block … line-clamp-2`).
- [ ] `VirtualizedPlanList.jsx:25`: `estimateSize: () => 150` → acomodar o card com 2 linhas de resumo (subir para ~170). Linhas são absolutas de altura fixa sem `measureElement`; se cortar o conteúdo, aumentar até não cortar (verificar renderizando).
- [ ] Asserção em `tests/components/SavedPlansCards.test.jsx` ou `VirtualizedPlanList.test.jsx`: o resumo renderiza com `line-clamp-2` (e não some no mobile).
- [ ] Sync das 3 cópias de `SavedPlans.jsx`.
- [ ] `npx jest VirtualizedPlanList SavedPlansCards SavedPlansStates --runInBand` → PASS.

### Task 3 — E2E: helpers e testes do painel (tests/e2e/filters.spec.ts)

**Files:**
- Modify: `tests/e2e/filters.spec.ts`
- Depends on: Tasks 1 e 2 (executar depois).

- [ ] `filterPanel(page)`: aceitar o painel inline do desktop E a sheet mobile — ex. `page.locator('[aria-label="Filtros de planos de aula"]')` com filtro de visibilidade, casando a `section` inline (desktop) e o `role=dialog` (sheet).
- [ ] `openFilterPanel(page)`: em desktop o painel já está visível → retorná-lo sem clicar no gatilho; em mobile/tablet manter o clique no gatilho. Cuidado com `count() > 0` quando o painel inline existe mas está `hidden` em <1024px.
- [ ] Remover/ajustar as asserções `expect(filterPanel(page)).toBeHidden()` pós-seleção em desktop (painel fixo não fecha ao escolher um chip). Manter as asserções de fechamento da sheet mobile.
- [ ] Reescrever o teste `7. Breakpoint routing`: desktop → painel inline visível SEMPRE, sem `#saved-plans-filter-popover`, sem gatilho "Abrir filtros"; mobile → sheet abre/fecha pelo gatilho, `aria-controls="#saved-plans-filter-sheet"`; cruzar o breakpoint fecha a sheet e a página volta a rolar.
- [ ] C1 (sobreposição gatilho × "Limpar busca"): gatilho não existe mais em desktop — mover a asserção para <1024px ou removê-la com comentário.
- [ ] Rodar `npx playwright test tests/e2e/filters.spec.ts` → verde. Se o ambiente não permitir, reportar como pendente.

### Task 4 — QA final: build, sincronização e suíte completa

**Files:** nenhum código novo (apenas build/sync); correções pontuais só com report antes de sair do escopo.

- [ ] `npm run build:filters` (regenera `filters.bundle.js` a partir de `app/static/js/`).
- [ ] Hash das 3 cópias de `SavedPlans.jsx` (`git hash-object` na raiz, `app/` e `public/`) → iguais.
- [ ] `npm test` (Jest completo) → PASS.
- [ ] `npx playwright test tests/e2e/filters.spec.ts` → verde.
- [ ] Screenshot de verificação (desktop 1280 e mobile 390): painel inline + cards com 2 linhas — anexar no relatório (ou descrever se o ambiente não permitir).
- [ ] `git status` limpo além dos arquivos intencionais; não tocar em `dist/` stale.
