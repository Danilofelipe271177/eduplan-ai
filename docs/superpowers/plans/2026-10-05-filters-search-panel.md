# Filtros Apenas na Busca (Sidebar Removida) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar a sidebar/drawer de filtros da página "Meus Planos de Aula" e tornar a barra de busca o único ponto de entrada (popover em desktop, bottom sheet em mobile/tablet), sem alterar estado, URL sync, presets ou o caminho legado.

**Architecture:** Novo componente `FilterPopover` (par desktop do `MobileFilterSheet`) monta o `FilterSidebar` existente na variante `panel`, ancorado sob a `UnifiedSearchBar`, que ganha a prop opcional `filtersTrigger`. `SavedPlans.jsx` deixa de renderizar `<aside>`/drawer e passa a rotear um único gatilho por breakpoint. O estado continua no `FilterContext` intocado.

**Tech Stack:** React 18 UMD (identificadores globais `window.*`, sem imports no design IIFE), Tailwind + tokens M3, Vite (`vite.filters.config.js` → bundle IIFE), Jest + RTL, Playwright + axe-core, Storybook 10.

**Spec:** `docs/superpowers/specs/2026-10-05-filters-search-panel-design.md` — o plano argumenta a partir do spec; executores leem os dois.

**Execution:** subagent-driven (definido pelo usuário). Ordem: Task 1 → (Task 2 ∥ Task 3) → Task 4 → Task 5 → Task 6 → Task 7 → Task 8.

## Global Constraints

- **3 cópias byte-idênticas** de `SavedPlans.jsx` (raiz, `app/static/js/views/`, `public/static/js/views/`) — gate: hashes iguais; teste `__tests__/savedplans-wiring.test.js:43`.
- **`public/` é gitignored** (`.gitignore`): exige `git add -f` para as cópias e o bundle.
- **Caminho legado intocado:** `NEW_FILTERS_ENABLED=false` (`SavedPlans.jsx:920-1169`) deve permanecer byte-idêntico.
- **Baselines de regressão:** `npm test` = 622/626 (4 falhas pré-existentes em `__tests__/ai-settings-provider.test.js`); `npx playwright test filters` = 22 passed / 4 skipped; `npm run build-storybook` = 37 stories.
- **Nada em** `context/FilterContext.jsx`, `hooks/*`, `MobileFilterSheet.jsx`.
- **`FilterSidebar variant`** tem default `"sidebar"` — comportamento do sheet inalterado.
- **Bundle:** crescimento de gzip ≤ 2 kB aceito (baseline 23,21 kB gzip / 85,3 kB raw); acima disso, registrar concern no ledger e seguir.
- **Design IIFE:** componentes usam `React` global (sem `import React`) e publicam `window.<Nome>`; identificadores de outros componentes resolvem via global.

## Review Focus

Falhas que o spec implica mas que nenhum teste cobre diretamente — cada linha é resolvida no passo indicado da task dona do código:

1. **`UnifiedSearchBar` tem dois returns** (`:277` early-return sem sugestões, `:313` render principal) — um gatilho adicionado só num deles some quando o dropdown abre. → Task 3, Step 1 (caso "gatilho presente com dropdown aberto").
2. **Colisão gatilho × "Limpar busca"** (`right-3`, `:302`/`:337`) e padding do input — mover um sem o outro deixa ícones sobrepostos, ou a mudança vaza para quem não usa gatilho. → Task 3, Step 1 (casos de regressão `pr-10`/`right-3` e `pr-24`/`right-14`).
3. **Dropdown de sugestões e popover ancoram no mesmo ponto** (`top-full mt-2 z-50`) — abertos juntos, um cobre o outro e `useClickOutside` não fecha o dropdown (o gatilho está dentro do container). → Task 3, Step 1 (caso "clicar no gatilho fecha `#search-suggestions`").
4. **Cópias de `SavedPlans.jsx` divergem** — editar só a raiz deixa `public/` (o servido em produção pela Vercel) com a versão antiga. → Task 4, Step 6 (gate de hash) + Task 5, Step 4.
5. **Chips de disciplina ficam invisíveis sem painel aberto** — os E2E 1/2/3 e a auditoria a11y assumem a sidebar sempre visível em desktop; sem o helper certo, viram falsos positivos de "não encontrado". → Task 6, Step 1 (helper `openFilterPanel` idempotente) e Step 3 (casos atualizados).

---

### Task 1: `FilterSidebar` — prop `variant`

**Files:**
- Modify: `app/static/js/components/filters/FilterSidebar.jsx:21` (assinatura) e `:270-275` (root)
- Test: `tests/components/filters/FilterSidebar.test.js`

**Interfaces:**
- Consumes: nenhuma (componente isolado).
- Produces: `FilterSidebar({ variant = 'sidebar', ...propsExistentes })` — `'sidebar'` → `<aside role="complementary" aria-label="Filtros de planos de aula" className="w-[280px] w-[17.5rem] flex-shrink-0 border-r border-border bg-card overflow-y-auto h-full max-h-screen">`; `'panel'` → `<div className="w-full">` **sem** `role` e **sem** `aria-label` (nome acessível é do `role="dialog"` do `FilterPopover` — veja spec §5.2). Todas as demais props e o corpo do componente são comuns.

- [ ] **Step 1: Escrever os testes falhando**

Adicionar em `FilterSidebar.test.js`, usando o helper existente `renderSidebar(props)` (`:59`):

```js
describe('variant', () => {
  test('panel: root é div sem role complementary, aria-label, w-[280px] ou border-r', () => {
    const { container } = renderSidebar({ variant: 'panel' });
    const root = container.firstChild;
    expect(root.tagName).toBe('DIV');
    expect(root).toHaveClass('w-full');
    expect(root).not.toHaveClass('w-[280px]');
    expect(root).not.toHaveClass('border-r');
    expect(root).not.toHaveAttribute('role');
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getByRole('group', { name: 'Filtrar por disciplina' })).toBeInTheDocument();
  });

  test('default (sem variant) continua aside complementary com aria-label', () => {
    const { container } = renderSidebar();
    expect(container.firstChild.tagName).toBe('ASIDE');
    expect(screen.getByRole('complementary')).toHaveAttribute(
      'aria-label', 'Filtros de planos de aula'
    );
    expect(container.firstChild).toHaveClass('w-[280px]');
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest tests/components/filters/FilterSidebar.test.js -t "variant" -v`
Expected: FAIL no caso `panel` ("variant" não é reconhecido → root continua `ASIDE`).

- [ ] **Step 3: Implementar `variant`**

Adicionar `variant = 'sidebar'` à assinatura (`:21`) e trocar o root (`:271-274`) por element/className/role condicionais conforme a Interfaces acima. Não tocar no resto do JSX.

- [ ] **Step 4: Rodar o arquivo inteiro**

Run: `npx jest tests/components/filters/FilterSidebar.test.js -v`
Expected: PASS (todos os casos pré-existentes + 2 novos).

- [ ] **Step 5: Commit**

```bash
git add app/static/js/components/filters/FilterSidebar.jsx tests/components/filters/FilterSidebar.test.js
git commit -m "feat(filters): FilterSidebar ganha variant panel (sem coluna fixa)"
```

---

### Task 2: `FilterPopover` (desktop) + testes + story

**Files:**
- Create: `app/static/js/components/filters/FilterPopover.jsx`
- Create: `app/static/js/components/filters/FilterPopover.stories.jsx`
- Test: `tests/components/filters/FilterPopover.test.jsx`

**Interfaces:**
- Consumes: `FilterSidebar` global com `variant="panel"` (Task 1); props de `filterSidebarProps` (`SavedPlans.jsx:457-511`) — o pai repassa tudo.
- Produces: `FilterPopover({ id, isOpen, onClose, children = null, ...sidebarProps })`, publicado como `window.FilterPopover`. Retorna `null` quando `!isOpen`; caso contrário renderiza `<div id={id} role="dialog" aria-label="Filtros de planos de aula">` (**sem** `aria-modal`) com cabeçalho espelhando `MobileFilterSheet:162-179`, `<FilterSidebar variant="panel" {...sidebarProps} />` e `{children}` no rodapé.

- [ ] **Step 1: Escrever os testes falhando**

Criar `tests/components/filters/FilterPopover.test.jsx` no padrão de `MobileFilterSheet.test.jsx` (mesmos `defaultProps`, `mockSavedPlans`, `mockClassesList`, `window.getSubjectColors`; exigir `FilterSidebar.jsx` antes para publicar o global):

```js
const cases = [
  ['isOpen=false renderiza null',            () => expect(container).toBeEmptyDOMElement()],
  ['isOpen=true expõe dialog com aria-label',() => screen.getByRole('dialog', { name: 'Filtros de planos de aula' })],
  ['sem aria-modal (não modal)',             () => expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-modal')],
  ['monta FilterSidebar variante panel',     () => screen.getByRole('group', { name: 'Filtrar por disciplina' }) &&
                                                   expect(screen.queryByRole('complementary')).toBeNull()],
  ['renderiza children (presetNode)',        () => screen.getByTestId('preset-slot')],
  ['Esc chama onClose',                      () => { fireEvent.keyDown(document, { key: 'Escape' }); expect(onClose).toHaveBeenCalled(); }],
  ['clique fora chama onClose',              () => { fireEvent.mouseDown(document.body); expect(onClose).toHaveBeenCalled(); }],
  ['clique num chip NÃO chama onClose',      () => { fireEvent.click(screen.getByRole('checkbox', { name: /^Disciplina/ })); expect(onClose).not.toHaveBeenCalled(); }],
];
```

Mais o caso de foco (spec §7 caso 2), que exige `rerender` pois o componente é controlado:

```js
test('devolve o foco ao elemento que tinha o foco antes de abrir', () => {
  const opener = document.createElement('button');
  document.body.appendChild(opener);
  opener.focus();
  const { rerender } = render(<FilterPopover {...popoverProps} isOpen={false} />);
  rerender(<FilterPopover {...popoverProps} isOpen={true} />);
  rerender(<FilterPopover {...popoverProps} isOpen={false} />);
  expect(document.activeElement).toBe(opener);
});
```

(`popoverProps` = `defaultProps` do arquivo + `{ isOpen, onClose }`, o mesmo objeto
usado nos demais casos.)

(Obs.: no caso "clique num chip", use `fireEvent.click` no chip e assert `onClose` não foi chamado — o popover é controlado e não fecha em aplicação de filtro, spec §5.1.)

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest tests/components/filters/FilterPopover.test.jsx -v`
Expected: FAIL — módulo não encontrado (`FilterPopover.jsx`).

- [ ] **Step 3: Implementar `FilterPopover.jsx`**

Assinatura e contrato: ver Interfaces. Corpo — seguir a estrutura de `MobileFilterSheet.jsx` (é o par desktop):

- guard `if (!isOpen) return null;`;
- wrapper `ref` + `useEffect` de `mousedown`/`touchstart` em `document` → chama `onClose` se o alvo estiver fora do wrapper (copiar o padrão do `useClickOutside` já existente em `UnifiedSearchBar.jsx:3-16`);
- `useEffect` de `keydown` em `document` para `Escape` → `onClose`, **ignorando** quando houver diálogo aninhado `[role="dialog"][aria-modal="true"]` com `aria-label` diferente (mesmo padrão de `MobileFilterSheet.jsx:110-120`);
- foco: guardar `document.activeElement` na abertura e devolver em `onClose`; focar o primeiro focável do painel ao abrir (sem `FocusTrap` — não é modal);
- classes do wrapper: `absolute z-50 left-0 right-0 top-full mt-2 w-full sm:max-w-[480px] max-h-[70vh] overflow-y-auto bg-popover border border-border rounded-xl shadow-lg p-4`;
- `window.FilterPopover = FilterPopover` no final (padrão do repo).

- [ ] **Step 4: Rodar os testes e verificar passagem**

Run: `npx jest tests/components/filters/FilterPopover.test.jsx -v`
Expected: PASS (todos os casos).

- [ ] **Step 5: Storybook**

Criar `FilterPopover.stories.jsx` copiando a estrutura de `FilterSidebar.stories.jsx` (`title: 'Filters/FilterPopover'`, mesmos `savedPlans`/`classesList`/`defaultFilters`), com `isOpen: true` na story default e uma variação `Closed`.

Run: `npm run build-storybook`
Expected: build ok, stories totais = 39 (37 + 2 novas: Default e Closed).

- [ ] **Step 6: Commit**

```bash
git add app/static/js/components/filters/FilterPopover.jsx app/static/js/components/filters/FilterPopover.stories.jsx tests/components/filters/FilterPopover.test.jsx
git commit -m "feat(filters): FilterPopover (painel desktop ancorado na busca)"
```

---

### Task 3: Gatilho `filtersTrigger` na `UnifiedSearchBar`

**Files:**
- Modify: `app/static/js/components/filters/UnifiedSearchBar.jsx:28-40` (props), `:277-311` (return sem sugestões), `:313-344` (return principal)
- Test: `tests/components/filters/UnifiedSearchBar.test.js`

**Interfaces:**
- Consumes: nenhuma (nó `filtersTrigger` vem do pai).
- Produces: `UnifiedSearchBar({ ..., filtersTrigger = null })` — `null`/ausente ⇒ layout **idêntico ao atual**; com nó ⇒ input `pr-24` (hoje `pr-10`), botão "Limpar busca" `right-14` (hoje `right-3`), nó renderizado antes de `#search-suggestions` dentro de um `<span onClick={() => setIsOpen(false)}>`.

- [ ] **Step 1: Escrever os testes falhando**

Adicionar em `UnifiedSearchBar.test.js` (helper `render` já importado):

```js
describe('filtersTrigger', () => {
  test('sem a prop: input mantém pr-10 e "Limpar busca" right-3 (regressão)',
    () => { /* render sem filtersTrigger, com value preenchido;
              expect(input).toHaveClass('pr-10'); expect(clear).toHaveClass('right-3') */ });
  test('com a prop: input ganha pr-24, limpar vira right-14 e o nó aparece',
    () => { /* render com filtersTrigger=<button>Abrir filtros</button>, value preenchido;
              expect(input).toHaveClass('pr-24'); expect(clear).toHaveClass('right-14');
              expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeInTheDocument() */ });
  test('nó continua no DOM com o dropdown de sugestões aberto',
    () => { /* focus + fill com termo que gera sugestão;
              expect(screen.getByRole('listbox')).toBeVisible();
              expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeInTheDocument() */ });
  test('clicar no nó fecha o dropdown de sugestões',
    () => { /* focus + fill → listbox visível; userEvent.click(no gatilho);
              expect(screen.queryByRole('listbox')).toBeNull() */ });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest tests/components/filters/UnifiedSearchBar.test.js -t "filtersTrigger" -v`
Expected: FAIL — `filtersTrigger` ignorado (nó não renderiza; classes antigas).

- [ ] **Step 3: Implementar `filtersTrigger` nos DOIS returns**

1. Adicionar `filtersTrigger = null` na desestruturação (`:28-40`).
2. `const hasTrigger = Boolean(filtersTrigger);`
3. Nos dois branches: `className` do input com `pr-24` quando `hasTrigger`, senão `pr-10`; botão "Limpar busca" com `right-14` quando `hasTrigger`, senão `right-3`.
4. Nos dois branches: renderizar `{filtersTrigger && <span onClick={() => setIsOpen(false)}>{filtersTrigger}</span>}` posicionado `absolute right-2 top-1/2 -translate-y-1/2` — no branch de sugestões **antes** do `#search-suggestions`.
5. Não alterar `useClickOutside`, `handleBlur` ou a lógica de sugestões.

- [ ] **Step 4: Rodar o arquivo inteiro + regressão do componente**

Run: `npx jest tests/components/filters/UnifiedSearchBar.test.js tests/components/filters/ActiveFiltersBar.test.js -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/static/js/components/filters/UnifiedSearchBar.jsx tests/components/filters/UnifiedSearchBar.test.js
git commit -m "feat(filters): UnifiedSearchBar aceita nó gatilho de filtros"
```

---

### Task 4: Integração em `SavedPlans.jsx` (3 cópias)

**Files:**
- Modify: `SavedPlans.jsx` (raiz), `app/static/js/views/SavedPlans.jsx`, `public/static/js/views/SavedPlans.jsx` — mesmo conteúdo nos 3
- Test: `tests/feature-flags.test.js:169-174, 260-284`

**Interfaces:**
- Consumes: `window.FilterPopover` (Task 2), `filtersTrigger` da `UnifiedSearchBar` (Task 3), `useMediaQuery` global (`SavedPlans.jsx:41-45`).
- Produces: gatilho com `aria-label="Abrir filtros"` + `aria-controls="saved-plans-filter-popover"`; `SavedPlans` **não** monta `<aside role="complementary">` nem drawer no caminho moderno.

- [ ] **Step 1: Escrever os testes falhando (só `tests/feature-flags.test.js`)**

a) Adicionar stub ao lado dos existentes (`:169-174`):

```js
window.FilterPopover = function FilterPopoverStub({ children }) {
  return React.createElement('div', { 'data-testid': 'filter-popover-stub' }, children);
};
```

b) Trocar o bloco flag ON (`:260-284`) por:

```js
test('monta FilterPopover (novo ponto de entrada) com presets, sem sidebar de página', () => {
  const out = html();
  expect(out).toContain('filter-popover-stub');          // popover montado
  expect(out).toContain('saved-filter-presets-stub');    // presets seguem montados (Bug 3)
  expect(out).toContain('aria-label="Abrir filtros"');   // gatilho na busca
  expect(out).toContain('aria-controls="saved-plans-filter-popover"');
  expect(out.includes('role="complementary"')).toBe(false); // nenhuma sidebar de página
  expect(out.includes('filter-sidebar-stub')).toBe(false);  // SavedPlans não monta FilterSidebar
});
```

(O stub do popover renderiza `children`, então `saved-filter-presets-stub` — que é filho
do `FilterPopover` — continua no HTML SSR. O stub de `FilterSidebar` fica ausente porque
`SavedPlans` deixou de montá-lo diretamente.)

Os testes do bloco legado (`:233-258`, `:286-307`) **não mudam**.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest tests/feature-flags.test.js -v`
Expected: FAIL — `filter-popover-stub` ausente / `role="complementary"` presente.

- [ ] **Step 3: Implementar na cópia da raiz `SavedPlans.jsx`**

Remover:
- `:883` classes `lg:grid lg:grid-cols-[280px_1fr] lg:gap-6` (container vira bloco simples);
- `:885-897` o `<aside>` desktop inteiro;
- `:744-784` overlay + drawer tablet;
- `:815-829` botão "Abrir filtros" em `PageHero.actions`;
- `:454` `const [isDrawerOpen, setIsDrawerOpen] = useState(false);`

Adicionar/modificar:
- `:36` → substituir `const FilterSidebar = W.FilterSidebar || null;` por
  `const FilterPopover = W.FilterPopover || null;` (o `FilterSidebar` fica órfão:
  os dois usos — `:780` e `:893` — são justamente os blocos removidos; o componente
  continua sendo montado por `MobileFilterSheet` e `FilterPopover`, via próprio global);
- perto de `:452` → `const isDesktop = useMediaQuery('(min-width: 1024px)');`
- `const [isPopoverOpen, setIsPopoverOpen] = useState(false);` + `useEffect` que faz `setIsPopoverOpen(false)` quando `!isDesktop`;
- reescrever `handleOpenFilters`/`handleCloseFilters` (`:535-546`) para mexer só em `isSheetOpen`;
- novo `handleToggleFilters`: `isDesktop ? setIsPopoverOpen(o => !o) : setIsSheetOpen(true)`;
- nó `filtersTrigger` (botão com `aria-label="Abrir filtros"`, `aria-haspopup="dialog"`, `aria-expanded={isDesktop ? isPopoverOpen : isSheetOpen}`, `aria-controls="saved-plans-filter-popover"`, ícone `filter_list`, texto `<span className="hidden sm:inline">Filtros</span>`, badge `activeFilterCount`);
- em `searchBar` (`:548-563`): envolver em `<div className="relative">`, passar `filtersTrigger={filtersTrigger}` à `UnifiedSearchBar` e anexar `<FilterPopover id="saved-plans-filter-popover" isOpen={isDesktop && isPopoverOpen} onClose={() => setIsPopoverOpen(false)} {...filterSidebarProps}>{presetNode}</FilterPopover>` (render condicional `{FilterPopover && …}`).

**Não alterar:** `filterSidebarProps`, `presetNode`, `activeFiltersBar`, `MobileFilterSheet`, `listBlock`, e **nenhuma linha** do caminho legado (`:920-1169`).

- [ ] **Step 4: Sincronizar as 3 cópias**

```powershell
Copy-Item SavedPlans.jsx app\static\js\views\SavedPlans.jsx -Force
Copy-Item SavedPlans.jsx public\static\js\views\SavedPlans.jsx -Force
```

- [ ] **Step 5: Rodar os testes de integração**

Run: `npx jest tests/feature-flags.test.js __tests__/savedplans-filters.test.js __tests__/savedplans-wiring.test.js -v`
Expected: PASS (feature-flags novos + wiring + savedplans-filters sem mudança).

- [ ] **Step 6: Gate de hash (Review Focus #4)**

```powershell
(Get-FileHash SavedPlans.jsx).Hash; (Get-FileHash app\static\js\views\SavedPlans.jsx).Hash; (Get-FileHash public\static\js\views\SavedPlans.jsx).Hash
```
Expected: 3 hashes idênticos.

- [ ] **Step 7: Commit (com `add -f` no public)**

```bash
git add SavedPlans.jsx app/static/js/views/SavedPlans.jsx tests/feature-flags.test.js
git add -f public/static/js/views/SavedPlans.jsx
git commit -m "feat(filters): sidebar/drawer removidos; filtros abrem pela barra de busca"
```

---

### Task 5: Bundle do filtro (`filters-entry` + build)

**Files:**
- Modify: `src/filters-entry.js`
- Regenerate: `public/static/js/filters.bundle.js`, `app/static/js/filters.bundle.js`

**Interfaces:**
- Consumes: `FilterPopover.jsx` (Task 2).
- Produces: `window.FilterPopover` disponível **antes** de `SavedPlans` montar nos entries estáticos.

- [ ] **Step 1: Adicionar o import na ordem correta**

Em `src/filters-entry.js`, após o import de `FilterSidebar.jsx` e antes de `MobileFilterSheet.jsx`:

```js
import '../app/static/js/components/filters/FilterPopover.jsx';
```

- [ ] **Step 2: Build**

Run: `npm run build:filters`
Expected: gera `public/static/js/filters.bundle.js` e copia para `app/static/js/filters.bundle.js` (plugin `copyToAppStatic`).

- [ ] **Step 3: Verificar conteúdo e tamanho**

```powershell
Select-String -Path app\static\js\filters.bundle.js -Pattern "FilterPopover" -Quiet   # True
$raw=(Get-Item app\static\js\filters.bundle.js).Length; "raw=$raw"
gzip: medir gzip (baseline 23.21 kB) — registrar crescimento no report
```
Expected: `FilterPopover` presente; crescimento de gzip ≤ 2 kB (senão: concern, não bloqueia).

- [ ] **Step 4: Rodar a suíte completa**

Run: `npm test`
Expected: ≥ 622/626 (4 falhas pré-existentes aceitas); nenhum teste novo falhando.

- [ ] **Step 5: Commit (bundle é tracked via `add -f`)**

```bash
git add src/filters-entry.js
git add -f public/static/js/filters.bundle.js app/static/js/filters.bundle.js
git commit -m "feat(filters): publica FilterPopover no bundle de filtros"
```

---

### Task 6: E2E + a11y (Playwright)

**Files:**
- Modify: `tests/e2e/filters.spec.ts`

**Interfaces:**
- Consumes: gatilho `aria-label="Abrir filtros"` (Task 4), painel `role="dialog" aria-label="Filtros de planos de aula"` (Task 2/4) — o mesmo locator serve à sheet mobile e ao popover desktop.

- [ ] **Step 1: Helper idempotente de abertura (Review Focus #5)**

Substituir `openFilterSheet` (`:105-110`) por:

```ts
const filterTrigger = (page: Page) => page.getByRole('button', { name: 'Abrir filtros' });
const filterPanel = (page: Page) =>
  page.getByRole('dialog', { name: 'Filtros de planos de aula' });

/** Abre o painel (popover em desktop, sheet em mobile) se ainda não estiver aberto. */
async function openFilterPanel(page: Page) {
  if ((await filterPanel(page).count()) > 0) return filterPanel(page);
  await filterTrigger(page).click();
  await expect(filterPanel(page)).toBeVisible();
  return filterPanel(page);
}
```

Manter `openFilterSheet = openFilterPanel` (ou renomear todos os usos) para não quebrar os chamadores existentes.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx playwright test filters`
Expected: FAIL — chips/presets não encontrados (sidebar não existe mais) e/ou `aside[aria-label=...]` não encontrado na auditoria.

- [ ] **Step 3: Atualizar os testes afetados**

- A11y `FilterSidebar` (`:180-184`): trocar include por
  `'[role="dialog"][aria-label="Filtros de planos de aula"]'` e chamar
  `await openFilterPanel(page)` antes de buscar o chip (nome do teste → `FilterPanel`).
- A11y `SavedFilterPresets` (`:196-203`) e `PresetModal` (`:205-214`):
  `await openFilterPanel(page)` antes de `savePresetButton`.
- A11y `ActiveFiltersBar` (`:186-194`): `openFilterPanel` → clicar no chip →
  `page.keyboard.press('Escape')` → fechar painel → só então asserções de
  pills (o popover cobre a área das pills).
- `savePresetViaUI` (`:125-143`): `await openFilterPanel(page)` no início
  (substitui o `if (isMobileView)`); no fim, se o painel foi aberto por esta
  função, `Escape` para fechá-lo nas duas viewports.
- E2E 1 (`:251-257`): `await openFilterPanel(page)` antes das asserções de
  chip; `Escape` antes do poll da lista.
- E2E 2 (`:267-292`): `await openFilterPanel(page)` antes dos chips; manter
  `test.skip(isMobileView(...))` com a razão atualizada
  ("multi-select fica no painel de filtros").
- E2E 3 (`:294-315`): `await openFilterPanel(page)` no início; razão do skip
  atualizada para "preset save/load fica no painel de filtros".
- E2E 4 e 5 (`:317-368`): devem funcionar sem mudança (sheet via helper).

- [ ] **Step 3b: Novo teste de roteamento por breakpoint (spec §7 casos 9 e 10)**

Adicionar no `describe('E2E Critical Flows')` (mantém o prefixo que o
`--grep "E2E Critical Flows"` do `npm run test:e2e` exige):

```ts
test('7. Breakpoint routing: desktop monta #saved-plans-filter-popover; mobile monta a sheet; resize fecha o painel', async ({ page }) => {
  if (isMobileView(page)) {
    await openFilterPanel(page);
    await expect(filterPanel(page)).toBeVisible();          // sheet aberta
    await expect(page.locator('#saved-plans-filter-popover')).toHaveCount(0); // NÃO é popover
    return;
  }
  await openFilterPanel(page);
  await expect(page.locator('#saved-plans-filter-popover')).toBeVisible();    // é popover
  await page.setViewportSize({ width: 390, height: 844 });                    // cruzou o breakpoint
  await expect(filterPanel(page)).toBeHidden();                               // popover fecha sozinho
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(filterPanel(page)).toBeHidden();                               // continua fechado
});
```

- [ ] **Step 4: Rodar a suíte completa nos 2 viewports**

Run: `npx playwright test filters`
Expected: **0 failed**; passed ≥ 22; skipped ≤ 4; auditorias axe com 0 violações WCAG 2.1 AA.

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/filters.spec.ts
git commit -m "test(e2e): filtros abrem via gatilho da busca (popover desktop, sheet mobile)"
```

---

### Task 7: Documentação

**Files:**
- Modify: `docs/filters/README.md` (§1 arquitetura, §5 breakpoints, §7 limitações)
- Modify: `docs/filters/API.md` (novas props: `filtersTrigger`, `variant`, `FilterPopover`)
- Modify: `CHANGELOG.md`

**Interfaces:** consome o comportamento já entregue nas Tasks 1–6.

- [ ] **Step 1: Atualizar `docs/filters/README.md`**

- §1: adicionar `FilterPopover.jsx` à árvore de componentes e registrar que a
  sidebar desktop e o drawer tablet foram removidos (a `FilterSidebar` só é
  montada dentro de `MobileFilterSheet` e `FilterPopover`).
- §5: substituir a matriz de breakpoints pela da spec §5.6 (desktop → popover;
  tablet e mobile → bottom sheet; gatilho único na busca).
- §7: registrar o crescimento de bundle medido na Task 5.

- [ ] **Step 2: Atualizar `docs/filters/API.md`**

Seções novas: `FilterPopover` (tabela de props) e as props
`filtersTrigger`/`variant`, citando a spec §5.1–5.3.

- [ ] **Step 3: `CHANGELOG.md`**

Entrada datada de 2026-10-05 descrevendo a mudança de UX (sidebar → busca).

- [ ] **Step 4: Commit**

```bash
git add docs/filters/README.md docs/filters/API.md CHANGELOG.md
git commit -m "docs(filters): documenta painel de filtros ancorado na busca"
```

---

### Task 8: Design no Stitch (gate de MCP)

**Files:**
- Create: telas em `projects/5844881982690050339`
- Create: referência em `_design/stitch/`

**Interfaces:** consome o design da spec §5; nenhuma task de código depende desta.

- [ ] **Step 0: Verificar que o MCP Stitch está conectado**

Run: `list_mcp_resources` (ou procurar as tools `stitch_*` disponíveis).
Expected: tools `stitch_get_project` etc. visíveis.
**Se indisponível:** parar aqui, marcar a task como `SKIPPED (MCP offline)` no ledger e seguir — não bloqueia as demais (spec §8).

- [ ] **Step 1: Ler o projeto existente**

Run: `stitch_get_project` com `projects/5844881982690050339`.
Expected: design system atual recuperado (referência alternativa:
`projects/9532924045237582216`, ver `_design/stitch/REPORT.md`).

- [ ] **Step 2: Gerar 2 telas de referência**

`stitch_generate_screen_from_text` ×2:
1. Desktop ≥1024px: "Meus Planos de Aula" em coluna única **sem sidebar**, com
   barra de busca contendo o gatilho "Filtros" + badge e o **popover de filtros
   aberto** (Disciplina/Turma/Ordenação/Período + predefinições).
2. Mobile 390px: barra de busca com gatilho "Filtros" + badge, chips de
   disciplina.

- [ ] **Step 3: Aplicar o design system**

Run: `stitch_apply_design_system` nas 2 telas geradas.
Expected: tokens (fontes/cores/raio) aplicados sem erro.

- [ ] **Step 4: Exportar referência e commitar**

Salvar capturas/relatório em `_design/stitch/` (mesmo padrão do
`_design/stitch/REPORT.md` existente).

```bash
git add _design/stitch/
git commit -m "design(stitch): telas de referência do painel de filtros na busca"
```
