# Meus Planos de Aula — UI/UX funcional + visual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar a página "Meus Planos de Aula" realmente funcional (filtros que funcionam, dados consistentes, acessibilidade, estados completos) e alinhar o visual a 3 telas de referência novas geradas no MCP Stitch, sem reescrever a página e sem features novas.

**Architecture:** Trabalho em 6 tasks com dono único por arquivo. Task 1 gera as telas de referência no Stitch (somente MCP, nenhum arquivo do repo). Tasks 2-3 corrigem pilha de filtros e cards/dados (arquivos disjuntos; `SavedPlans.jsx` é dono da Task 2). Task 4 é o dono único de `SavedPlans.jsx` para estados/aria/visual. Task 5 faz build + sincronização das 3 cópias. Task 6 é QA (Jest + Playwright + axe + screenshots).

**Tech Stack:** React 19 + Vite, `.jsx` servidos via Babel (`src/main.jsx` BABEL_FILES), Tailwind + tokens `--rgb-*`, context reducer para filtros, Jest + Playwright/axe-core, MCP Google Stitch.

**Spec:** Auditoria da página "Meus Planos de Aula" (relatório `explore`, seções §1-§7) + `design-system/docenteia/MASTER.md` (tokens, contraste AA, anti-patterns). Onde o plano e a auditoria divergir, vale a auditoria verificada no código.

## Global Constraints

- **Gate de cópias:** `__tests__/savedplans-wiring.test.js:43` exige `SavedPlans.jsx` byte-idêntico nas 3 cópias (raiz, `app/static/js/views/`, `public/static/js/views/`). Fonte runtime = `public/static/js/views/SavedPlans.jsx` (carregada por `public/index.html:332` e `src/main.jsx:101`). Editar `public/` e copiar para as outras 2 no fim da task.
- **Fonte da stack de filtros:** `app/static/js/{components/filters,context,hooks}/**` → `npm run build:filters` gera `public/static/js/filters.bundle.js` (e cópia em `app/`). `public/static/js/components/filters/*` é cópia morta: **não editar**.
- **Seletores/textos congelados pelos E2E** (`tests/e2e/filters.spec.ts`): placeholder `Buscar por tema, disciplina, série ou habilidade...`, `#search-suggestions`, `#saved-plans-filter-popover`, `#preset-name`, `#preset-shortcut`, `#preset-modal-title`, `#saved-plans-title`, heading `Meus Planos de Aula`, botão `Planos`, `role=checkbox` `/^Disciplina Geografia/`.
- **Tokens do design system** (`design-system/docenteia/MASTER.md`): primary `#0F766E`, accent `#CCFBF1`/fg `#0B5C4E`, destructive `#DC2626`, background `#F0FDFA`, foreground `#134E4A`, Plus Jakarta Sans/Inter, contraste 4.5:1, alvos ≥44px, `:focus-visible` global, `prefers-reduced-motion`.
- **Sem features novas** (nada de duplicar plano, seleção múltipla ou ações em lote).
- UI em `pt-BR`; sem emojis como ícones; sem hover que desloca layout.

## Review Focus

1. **Período "Personalizado" não filtra** (`SavedPlans:504-505` descarta `periodStart/periodEnd`; `plan-date.js:95` devolve `true` para `'custom'`) → teste Jest `plan-date` com range + teste do adaptador `filterSidebarProps`.
2. **Histórico recente sempre vazio** (leitura `localStorage['eduplan:recent-searches']` × escrita reducer em memória) → teste Jest: `addRecentSearch` persiste e `useRecentSearches` lê a mesma chave.
3. **Cards inalcançáveis por teclado e `aria-controls` errado no mobile** → Playwright: Tab até card + Enter abre detalhe; `aria-controls` aponta para o alvo correto por breakpoint; axe com escopo ampliado.
4. **"Invalid Date" nos cards e seed sumindo em filtros de data** → teste Jest de `_formatPlanDate` com `'Recém-gerado'`, `'24 Out'`, `'2026-10-05'`; E2E: período 7d não zera a lista com seed.
5. **Sincronização das 3 cópias e bundle esquecido** → `npx jest savedplans-wiring --runInBand` + `npm run build:filters` + diff de hash antes do commit final.

## Tasks

### Task 1 — Stitch: telas de referência (só MCP, nenhum arquivo do repo)

**Files:** nenhum do repo. Artefatos no MCP Stitch.

- [ ] `stitch_create_project` → título `DocenteIA – Meus Planos`
- [ ] `stitch_create_design_system` com: `customColor #0F766E`, `colorMode LIGHT`, `headlineFont PLUS_JAKARTA_SANS`, `bodyFont PLUS_JAKARTA_SANS`, `roundness ROUND_EIGHT`, `colorVariant TONAL_SPOT`, `designMd` resumindo `design-system/docenteia/MASTER.md` (paleta teal + CTA laranja `#EA580C`, anti-patterns: sem emoji-ícone, sem hover que desloca layout, foco visível, contraste 4.5:1)
- [ ] `stitch_generate_screen_from_text` ×3:
  1. Desktop 1280 — PageHero "Meus Planos de Aula" + ações (Backup & Restaurar, Criar Novo Plano) + bento de 3 stats + busca unificada + gatilho "Abrir filtros" com badge de contagem + pills de filtros ativos + grid de cards 2 colunas + linha "Ordenado por" + paginação;
  2. Desktop 1280 — estado sem resultados com filtros ativos, mensagem + ação "Limpar filtros", mantendo hero/bento;
  3. Mobile 390 — hero compacto, busca, lista 1 coluna, bottom sheet de filtros.
- [ ] `stitch_list_screens` + `stitch_get_screen` para confirmar; registrar os IDs no ledger (Task 4 consome).

**Interfaces:** Produz IDs de telas do projeto Stitch + um resumo visual das decisões de layout (retornar no report).

### Task 2 — Filtros funcionais (`SavedPlans.jsx` + pilha de filtros)

**Files:**
- Modify: `app/static/js/context/FilterContext.jsx`, `app/static/js/hooks/useRecentSearches.js`, `app/static/js/components/filters/{UnifiedSearchBar,SavedFilterPresets,ActiveFiltersBar,FilterSidebar}.jsx`, `app/static/js/utils/plan-date.js` (ou path real), `public/static/styles.css`
- Modify: `public/static/js/views/SavedPlans.jsx` (+ sync para raiz e `app/`)
- Test: `tests/**` (Jest)

**Interfaces:**
- Consome: tokens `--rgb-*` de `public/static/styles.css`.
- Produz: `periodStart`/`periodEnd` aplicados de fato; `localStorage['eduplan:recent-searches']` escrita+lê; presets renomeáveis; badge com contagem real; cores destrutivas no token.

- [ ] **Período custom:** `SavedPlans:504-505` aplica `value` (`periodStart`/`periodEnd`) em vez de `customPeriod?.start || new Date()`; `SavedPlans:469` envia string `YYYY-MM-DD`; `plan-date.js` trata `'custom'` comparando `dt` com o range (planos sem data parseável: manter visíveis em `'custom'`, invisíveis em presets absolutos como já é em `hoje/7d/30d/mes`). Teste: range filtra e input devolve o range atual.
- [ ] **Histórico recente:** `addRecentSearch` persiste em `localStorage['eduplan:recent-searches']` (mesma chave de `useRecentSearches`) e `SavedPlans:577-591` passa `recentSearches` + `onRemoveRecentSearch` à `UnifiedSearchBar`. Teste: persistência após "reload" (novo mount).
- [ ] **Presets:** `SavedFilterPresets` renomeia de fato (usa `defaultName`, não cria nova preset); remover a seção duplicada de presets dentro de `FilterSidebar` (a canônica é a injetada como `children` em `SavedPlans:599/780`).
- [ ] **Debounce:** remover `searchInput` morto (`SavedPlans:363-370`) e `debouncedValue` morto (`UnifiedSearchBar:48,62`) — ou implementar com `useDeferredValue`; manter `placeholder` e `#search-suggestions`.
- [ ] **Tokens quebrados:** criar `--primary-container`, `--on-primary-container`, `--surface-container-low` (valores AA) em `public/static/styles.css`, ou trocar os usos por `--rgb-*` existentes (`ActiveFiltersBar:127,147`, `UnifiedSearchBar:299,342`, `SavedPlans:22`).
- [ ] **Badge:** `SavedPlans:569` usa a contagem real (o limite é 5; matar `'9+'`).
- [ ] **Cores destrutivas:** `#f4245e`/`#e0245e` → `--destructive`/`#DC2626` (`SavedPlans:253,908`, `FilterSidebar:480,497`, `SavedFilterPresets:127`).
- [ ] Sync das 3 cópias de `SavedPlans.jsx`; `npx jest --runInBand` → PASS.

### Task 3 — Cards, dados e feedback

**Files:**
- Modify: `app/static/js/components/filters/VirtualizedPlanList.jsx`, `public/static/js/views/SavedPlans.jsx` (`PlainPlanListFallback` + stats), `public/static/js/constants/seed-data.js` (+ cópia em `app/`), `Toast.jsx`
- Test: `tests/**` (Jest)

**Interfaces:**
- Consome: `_formatPlanDate` exportado de `SavedPlans.jsx` (linha 86) — se o export não existir, extrair para util compartilhado e importar nos dois renderers.
- Produz: cards focáveis (`tabIndex`, `role="button"`, Enter/Espaço); datas sempre formatadas; toast `aria-live`.

- [ ] **Teclado nos cards:** `VirtualizedPlanList:53-65` e `PlainPlanListFallback:186-191` ganham `tabIndex={0}`, `role="button"`, `onKeyDown` (Enter/Espaço → `onViewDetail(plan)`), `aria-label` com o tema, anel `focus-visible`. Não quebrar os 2 botões internos (PDF, opções) com `stopPropagation`.
- [ ] **Separadores `•`:** `aria-hidden="true"` + cor de texto ≥4.5:1 em `VirtualizedPlanList:86,93,111,115` e equivalentes em `SavedPlans`/`PlainPlanListFallback`.
- [ ] **Datas:** `VirtualizedPlanList:95` usa o mesmo formatter seguro da página (fim de "Invalid Date"); padronizar `data`/`created_at` do seed para ISO `YYYY-MM-DD` quando existir data real, preservando o texto legado só como label. Teste: nenhum card com "Invalid Date".
- [ ] **Carga horária:** regex `SavedPlans:386-390` aceita também `"<n> min"` (formato gravado por `app.jsx:1035`) além de `"2 Aulas (100 minutos)"`. Teste do bento.
- [ ] **Toast acessível:** `role="status"` + `aria-live="polite"` em `Toast.jsx`.
- [ ] Sync das 3 cópias de `SavedPlans.jsx`; `npx jest --runInBand` → PASS.

### Task 4 — Estados, aria e visual (dono único de `SavedPlans.jsx`)

**Files:**
- Modify: `public/static/js/views/SavedPlans.jsx` (+ sync), `public/static/js/views/ViewLoader.jsx` (ligar), `public/static/styles.css`, `public/static/app.jsx` (só o tratamento de erro do IndexedDB)
- Test: `tests/**`

**Interfaces:**
- Consome: IDs e decisões de layout da Task 1 (telas Stitch).
- Produz: estados `loading/erro/vazio` renderizados; `aria-controls` correto por breakpoint.

- [ ] **Loading:** skeleton via `ViewLoader`/`SkeletonCard` com `aria-busy` e altura reservada (sem CLS) enquanto `savedPlans` carrega do IndexedDB/localStorage.
- [ ] **Erro:** estado recuperável com ação "Tentar novamente" quando a leitura do IndexedDB falha (`app.jsx:400` hoje só `console.warn`).
- [ ] **Empty state:** copy + ação "Criar Novo Plano" alinhada à tela 2 do Stitch.
- [ ] **A11y estrutural:** `SavedPlans:563` `aria-controls` → `saved-plans-filter-popover` no desktop e id da `MobileFilterSheet` abaixo de 1024px; separadores `•` restantes com `aria-hidden`.
- [ ] **Escopo de busca:** `SavedPlans:417-423` inclui `objetivos`, `visao_geral`, `tema_central`, `metodologia`. Teste: busca por objetivo encontra o plano.
- [ ] **Visual:** bento, cards e toolbar conforme as telas da Task 1 (tokens `MASTER.md`; hover só elevação de sombra; transições 150-300ms com `prefers-reduced-motion`; sem emoji-ícone).
- [ ] Sync das 3 cópias; `npx jest --runInBand` → PASS.

### Task 5 — Build e integração

- [ ] `npm run build:filters` após qualquer mudança em `app/static/js/{components/filters,context,hooks}` (regenera `filters.bundle.js`).
- [ ] `npx jest --runInBand` completo → 0 falhas (inclui gates `savedplans-wiring` e `feature-flags`).
- [ ] Verificar que `public/static/js/filters.bundle.js` e `app/static/js/filters.bundle.js` estão idênticos.

### Task 6 — QA e novos testes E2E

**Files:**
- Modify: `tests/e2e/filters.spec.ts` (adicionar testes, sem alterar os existentes)
- Artefatos: `_qa_screenshots/after/`

- [ ] `npx playwright test` → todos os 24 efetivos PASS (desktop + Pixel 5).
- [ ] Novos E2E: (a) Tab + Enter abre card; (b) período personalizado filtra e limpa; (c) histórico recente persiste após reload; (d) axe com `include` na página inteira — violações pré-existentes fora do escopo registradas como dívida no relatório, não silenciadas.
- [ ] Screenshots desktop+mobile (light) em `_qa_screenshots/after/` comparados às telas do Stitch.
- [ ] Relatório final: bugs corrigidos × pendências × contraste medido.
