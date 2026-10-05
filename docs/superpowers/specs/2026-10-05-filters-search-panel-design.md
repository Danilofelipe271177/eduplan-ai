# Spec: Filtros "Meus Planos de Aula" apenas na busca (sidebar removida)

**Data:** 2026-10-05
**Status:** aprovado em conversa, aguardando revisão do arquivo
**Escopo:** EduPlan AI — página "Meus Planos de Aula" (`SavedPlans`), pilha moderna de filtros (`NEW_FILTERS_ENABLED=true`)

---

## 1. Contexto

A página "Meus Planos de Aula" usa a pilha moderna de filtros entregue pela
rodada 2026-10-03 (11 tasks, SDD). O layout atual tem **três** superfícies de
filtro:

| Superfície | Onde vive hoje | Breakpoint |
|---|---|---|
| Sidebar fixa de 280px | `SavedPlans.jsx:885-897` (`<aside role="complementary">`) | ≥1024px |
| Drawer lateral direito | `SavedPlans.jsx:753-784` | 768–1023px |
| Bottom sheet com drag-to-dismiss | `SavedPlans.jsx:733-742` (`MobileFilterSheet`) | ≤767px |

Todas montam o mesmo `<FilterSidebar>` (280px, accordion de seções) + presets,
e todas são abertas por um botão "Filtros" isolado no header (`:815-829`).

**Problema:** a sidebar consome 280px fixos de largura em desktop, duplica a
lógica de abertura já existente na busca (autocomplete com sugestões de
disciplina/turma/habilidade) e fragmenta a descoberta do recurso em dois pontos
independentes.

## 2. Objetivos

1. A **barra de busca é o único ponto de entrada** dos filtros em todos os
   breakpoints.
2. A coluna da sidebar desktop desaparece — o conteúdo da lista passa a
   largura total do container `max-w-7xl`.
3. Zero regressão de comportamento: estado (`FilterContext`), URL sync, presets
   (Alt+1–9), pills de filtros ativos e contadores continuam idênticos.

## 3. Não-objetivos

- **Não** mexer no caminho legado (`NEW_FILTERS_ENABLED=false`, blocos
  `SavedPlans.jsx:920-1169`) — mantido byte a byte.
- Não alterar `FilterContext`, `useURLSync`, `useFilterPresets`,
  `useRecentSearches`, enums `SORT_KEYS`/`PERIOD_KEYS`.
- Não reduzir o tamanho do bundle (já acima da meta gzip — concern conhecido,
  ver `docs/filters/README.md` §7.1).
- Não remover os componentes `FilterSidebar`/`MobileFilterSheet` — apenas
  mudar onde e como são montados.

## 4. Decisões do usuário (registradas em conversa)

| Pergunta | Decisão |
|---|---|
| De onde o usuário acessa os filtros? | **Painel ancorado na busca** (botão "Filtros" na barra abre popover com Disciplina/Turma/Ordenação/Período) |
| Bottom sheet mobile e drawer tablet? | **Também passam pela busca** — os 3 pontos de entrada atuais somem; o gatilho vive só na barra de busca |
| Presets e pills ativos? | **Presets dentro do painel; `ActiveFiltersBar` mantida** sob a busca |
| Stitch MCP | **Plano inclui Stitch**; usuário reinicia o opencode antes de executar (MCP não conectado nesta sessão) |

## 5. Design

### 5.1 Novo componente `FilterPopover` (desktop ≥1024px)

**Arquivo:** `app/static/js/components/filters/FilterPopover.jsx` (novo)

Par desktop do `MobileFilterSheet.jsx` — mesma assinatura de props, ancoragem
em vez de overlay:

```
FilterPopover({
  id,                       // ex.: "saved-plans-filter-popover"
  isOpen, onClose,          // controlado pelo pai
  ...filterSidebarProps,    // idêntico a SavedPlans.jsx:457
  children                  // presetNode (SavedFilterPresets)
})
```

**Comportamento:**

- Renderiza somente quando `isOpen`; root é
  `<div role="dialog" aria-label="Filtros de planos de aula">` — **sem**
  `aria-modal` (não bloqueia o resto da página).
- Posicionamento: `absolute z-50 left-0 right-0 top-full mt-2 w-full
  sm:max-w-[480px] max-h-[70vh] overflow-y-auto`, cantos `rounded-xl`,
  `bg-popover border border-border shadow-lg` (tokens M3 já usados pelo
  dropdown da `UnifiedSearchBar:351`).
- Fecha em: click-outside, `Esc` (listener em `document`, ignorando quando
  houver `PresetModal` aberto — mesmo padrão de
  `MobileFilterSheet.jsx:110-120`), botão "Fechar" no cabeçalho.
- **Não fecha** ao aplicar um chip/ordenar/período (o usuário ajusta vários
  filtros na mesma abertura).
- Foco: ao abrir, foco vai ao primeiro controle do painel; ao fechar, volta ao
  botão gatilho (`MobileFilterSheet` já faz isso via `FocusTrap`, reutilizar a
  mesma estratégia simplificada — sem trap estrito, pois não é modal).
- Rodapé: `{children}` = `presetNode` (botão "Salvar filtros atuais como
  predefinição"), exatamente como a sheet faz hoje (`MobileFilterSheet:201`).

**Cabeçalho:** espelha `MobileFilterSheet:162-179` — ícone `filter_list`,
label "Filtros", badge `w-5 h-5` com a contagem quando `isFiltering`, botão
"Fechar filtros".

### 5.2 `FilterSidebar` ganha `variant`

**Arquivo:** `app/static/js/components/filters/FilterSidebar.jsx:271-274`

```jsx
// default (variant="sidebar") — inalterado, é o que a sheet monta hoje
<aside className="w-[280px] w-[17.5rem] flex-shrink-0 border-r border-border
     bg-card overflow-y-auto h-full max-h-screen"
       role="complementary" aria-label="Filtros de planos de aula">

// variant="panel" — usado pelo FilterPopover
<div className="w-full">
```

- `variant` é opcional com default `"sidebar"` → `MobileFilterSheet` e os
  testes atuais (`tests/components/filters/FilterSidebar.test.js:69-86`)
  continuam verdes sem edição.
- A variante `panel` **não** carrega `aria-label` no root: `<div>` genérico
  com `aria-label` é violação axe (`aria-prohibited-attr`). O nome acessável
  do painel vem do `role="dialog"` do `FilterPopover`.
- O restante do componente (seções, chips, contadores, seção
  "Predefinições salvas") é comum às duas variantes.

> **Nota:** `FilterSidebar` já renderiza a lista de presets salvos
> (`FilterSidebar.jsx:437-470`). O `presetNode` separado é o botão **salvar**
> + `PresetModal`. Ambos aparecem no popover, na mesma ordem da sheet.

### 5.3 Gatilho na `UnifiedSearchBar`

**Arquivo:** `app/static/js/components/filters/UnifiedSearchBar.jsx`

Novas props **opcionais** (a lista de sugestões continua intacta):

| Prop | Tipo | Efeito |
|---|---|---|
| `filtersTrigger` | node \| null | nó gatilho renderizado à direita do input; `null`/ausente = comportamento atual 100% preservado |

- A **badge de contagem vive no nó construído pelo pai** — `UnifiedSearchBar`
  não recebe nem calcula contagem; ele só posiciona o nó.
- Quando `filtersTrigger` existe, o `input` ganha `pr-24` (hoje `pr-10` em
  `:297` e `:332`) e o botão "Limpar busca" (`:299-308`, `:334-343`) passa a
  `right-14` para não colidir.
- O gatilho é posicionado `absolute right-2 top-1/2 -translate-y-1/2`,
  dentro do mesmo `relative` container do input — funciona nos dois
  renders (com e sem dropdown aberto).
- `filtersTrigger` é renderizado **antes** do dropdown (`#search-suggestions`)
  para não ser coberto por ele.
- **Clicar no gatilho fecha o dropdown de sugestões**: ambos ancoram em
  `top-full mt-2 z-50` no mesmo container, então sobreporiam. O componente
  envolve o nó em um `<span onClick={() => setIsOpen(false)}>` (o
  `useClickOutside` atual não fecha, pois o gatilho está *dentro* do
  container monitorado).

**Nós gatilho (construído pelo pai, não pelo componente)** — forma
estrutural; a versão final com roteamento por breakpoint está em §5.4:

```jsx
<button
  aria-label="Abrir filtros"          // nome acessível do gatilho icon-only;
                                      // sem texto visível -> Label in Name
                                      // não se aplica
  aria-haspopup="dialog"
  aria-expanded={isPopoverOpen}
  aria-controls="saved-plans-filter-popover"
  data-filter-trigger=""              // FilterPopover ignora o mousedown
                                      // originado aqui (não reabre o painel)
  onClick={toggle}
  className="... gap-1.5 rounded-full border border-border px-3 h-10
             font-semibold text-xs text-foreground hover:bg-muted">
  <span className="material-symbols-outlined text-[18px]">filter_list</span>
  {activeFilterCount > 0 && <span className="badge">{activeFilterCount}</span>}
</button>
```

> **Nota (2026-10-05, ruling: geometria):** o `<span className="hidden
> sm:inline">Filtros</span>` foi removido do gatilho — com o rótulo visível o
> botão ocupava ~87px e cobria por completo o "Limpar busca" (`right-14`, faixa
> [56, 76] da direita) em ≥640px. Icon-only (`filter_list` + badge) deixa o
> gatilho em ~44px, livre do clear button; `aria-label="Abrir filtros"`
> permanece como nome acessível.

### 5.4 Integração em `SavedPlans.jsx`

**Atenção:** três cópias byte-idênticas — `SavedPlans.jsx` (raiz),
`app/static/js/views/SavedPlans.jsx`, `public/static/js/views/SavedPlans.jsx`
(exigido por `__tests__/savedplans-wiring.test.js:43`). Toda edição deve ser
replicada e verificada por hash.

**Remover:**

| Onde | O quê |
|---|---|
| `:883` | `lg:grid lg:grid-cols-[280px_1fr] lg:gap-6` → bloco vira coluna única |
| `:885-897` | `<aside>` desktop com `FilterSidebar` + `presetNode` |
| `:744-784` | overlay + drawer tablet (`isDrawerOpen`) |
| `:815-829` | botão "Abrir filtros" no `PageHero.actions` |
| `:454` | estado `isDrawerOpen` |
| `:535-546` | `handleOpenFilters`/`handleCloseFilters` (reescritos — ver bloco "Adicionar") |

**Manter:**

- `MobileFilterSheet` (`:734-742`) — abre com o novo gatilho em `<1024px`.
- `activeFiltersBar` (`:912`) e o card desktop (`:909-914`).
- `filterSidebarProps` (`:457-511`) — alimenta **tanto** o popover quanto a
  sheet (nenhuma mudança de props).
- `presetNode` (`:524-533`).
- Caminho legado (`:920-1169`) intacto.

**Adicionar:**

```jsx
const isDesktop = useMediaQuery('(min-width: 1024px)'); // hooks/useMediaQuery.js
const [isPopoverOpen, setIsPopoverOpen] = useState(false);
const [isSheetOpen, setIsSheetOpen] = useState(false);     // já existe

// Sheet: mobile + tablet. Drawer tablet removido.
const handleOpenFilters = useCallback(() => setIsSheetOpen(true), []);
const handleCloseFilters = useCallback(() => setIsSheetOpen(false), []);

// Único gatilho da página — roteia pelo breakpoint:
//   desktop  -> popover ancorado na busca
//   <1024px  -> bottom sheet (comportamento do drawer tablet movido p/ cá)
const handleToggleFilters = useCallback(() => {
  if (isDesktop) setIsPopoverOpen(o => !o);
  else setIsSheetOpen(true);
}, [isDesktop]);

const filtersTrigger = (
  <button
    onClick={handleToggleFilters}
    aria-label="Abrir filtros"
    aria-haspopup="dialog"
    aria-expanded={isDesktop ? isPopoverOpen : isSheetOpen}
    aria-controls="saved-plans-filter-popover"
    data-filter-trigger=""
    ...
  >
    ícone filter_list (icon-only) + badge
  </button>
);

const searchBar = (
  <div className="relative">
    <UnifiedSearchBar ... filtersTrigger={filtersTrigger} />
    <FilterPopover
      id="saved-plans-filter-popover"
      isOpen={isDesktop && isPopoverOpen}
      onClose={() => setIsPopoverOpen(false)}
      {...filterSidebarProps}
    >
      {presetNode}
    </FilterPopover>
  </div>
);
```

- `searchBar` é renderizado nos cards desktop (`:911`) **e**
  mobile/tablet (`:904`) — o wrapper `relative`+popover é inofensivo no
  mobile porque `isOpen={isDesktop && isPopoverOpen}` garante `null` fora de
  desktop.
- O popover é fechado também se o breakpoint cruzar para `<1024px`
  (`useEffect` em `isDesktop`): senão `isPopoverOpen` ficaria preso `true`
  e o gatilho abriria a sheet "já aberta" no retorno a desktop. O efeito é
  **bidirecional** (nota 2026-10-05): ao cruzar para `≥1024px` ele fecha
  também a sheet — senão a sheet ficaria montada (`lg:hidden`) com
  `document.body.style.overflow = 'hidden'` e a página pararia de rolar.

### 5.5 Fluxo de dados

Inalterado. O popover é apenas outra superfície de renderização do mesmo
`useReducer` (`FilterContext.jsx:31`), com os mesmos callbacks
`onFilterChange`/`onRemoveFilter`. URL sync (300ms debounce), presets em
localStorage e atalhos Alt+1–9 continuam funcionando sem toque no código.

### 5.6 Breakpoints (nova matriz)

| Layout | Media query | Comportamento |
|---|---|---|
| Desktop | `min-width: 1024px` | Coluna única full-width; gatilho na busca abre **popover** |
| Tablet | 768–1023px | Gatilho na busca abre **bottom sheet** (drawer removido) |
| Mobile | `max-width: 767px` | Igual ao tablet — **bottom sheet** |

> **Mudança de comportamento no tablet:** o drawer lateral direito é
> substituído pela bottom sheet já existente. `MobileFilterSheet` tem
> `className="fixed ... lg:hidden"` (`:142`), então cobre ambos os casos e
> mantém o locator do E2E
> (`role="dialog" aria-label="Filtros de planos de aula"`) funcionando.

### 5.7 Acessibilidade

- Gatilho: `aria-haspopup="dialog"` + `aria-expanded` + `aria-controls`
  apontando para o id real do popover.
- Popover: `role="dialog"`, `aria-label="Filtros de planos de aula"`,
  fecha com `Esc`, foco devolvido ao gatilho.
- Contagem de filtros ativos continua com `aria-live` no `ActiveFiltersBar`
  (já implementado).
- Auditoria axe-core (`npx playwright test filters`) deve continuar com
  **0 violações WCAG 2.1 AA**, mudando o include-selector de
  `aside[aria-label="Filtros de planos de aula"]` para o seletor do popover.

## 6. Inventário de arquivos

**Criar**

- `app/static/js/components/filters/FilterPopover.jsx`
- `app/static/js/components/filters/FilterPopover.stories.jsx`
- `tests/components/filters/FilterPopover.test.jsx`
- `docs/superpowers/specs/2026-10-05-filters-search-panel-design.md` (este)
- `docs/superpowers/plans/2026-10-05-filters-search-panel.md` (próximo passo)

**Modificar**

- `app/static/js/components/filters/FilterSidebar.jsx` (`variant`)
- `app/static/js/components/filters/UnifiedSearchBar.jsx` (props de gatilho)
- `SavedPlans.jsx` + `app/static/js/views/SavedPlans.jsx` + `public/static/js/views/SavedPlans.jsx`
- `src/filters-entry.js` (import do novo componente)
- `public/static/js/filters.bundle.js` + `app/static/js/filters.bundle.js` (`npm run build:filters`)
- `tests/feature-flags.test.js` (`:239-304` — aside → popover)
- `tests/e2e/filters.spec.ts` (locators, `test.skip` em `:268` e `:295`)
- `tests/components/filters/FilterSidebar.test.js` (caso `variant="panel"`)
- `docs/filters/README.md` (§1 arquitetura, §5 breakpoints)
- `docs/filters/API.md` (novas props)
- `CHANGELOG.md`

**Não tocar**

- `app/static/js/context/FilterContext.jsx`, `hooks/*`, caminho legado de
  `SavedPlans.jsx`, `MobileFilterSheet.jsx` (exceto se o FocusTrap precisar
  de ajuste — não previsto).

## 7. Plano de testes

| Suíte | Comando | Baseline | Esperado |
|---|---|---|---|
| Unit/int | `npm test` | 622/626 (4 falhas pré-existentes em `ai-settings-provider`) | ≥622 + casos novos do popover |
| E2E filtros | `npx playwright test filters` | 22 passed / 4 skipped | 22+ passed, 0 failed |
| Storybook | `npm run build-storybook` | 37 stories | +1 story |
| Bundle | `npm run build:filters` | 85,3 kB raw / 23,21 kB gzip | gzip +1–2 kB (registrar) |
| Identidade | hash das 3 cópias | idênticas | idênticas |

**Casos novos obrigatórios**

1. `FilterPopover` renderiza `role="dialog"` com o `aria-label` correto.
2. `FilterPopover` fecha em `Esc` e em click-outside, devolvendo o foco ao
   gatilho.
3. `FilterPopover` **não** fecha ao clicar num chip de disciplina.
4. `UnifiedSearchBar` sem `filtersTrigger` mantém `pr-10` (regressão).
5. `UnifiedSearchBar` com gatilho aplica `pr-24` e posiciona o nó.
6. `SavedPlans` (flag ON) **não** monta `<aside role="complementary">` e
   monta o popover.
7. `SavedPlans` (flag OFF) permanece idêntico ao baseline.
8. `FilterSidebar variant="panel"` não tem `w-[280px]`/`border-r`.
9. Roteamento do gatilho: em `≥1024px` abre o popover (e não a sheet); em
   `≤767px` abre a sheet (e não o popover).
10. Cruzar o breakpoint com o popover aberto fecha o popover.
11. O gatilho está presente **tanto com quanto sem** o dropdown de sugestões
    aberto, e clicar nele fecha o dropdown.
12. Sem `filtersTrigger`, o botão "Limpar busca" permanece em `right-3`
    (regressão do posicionamento).

## 8. Task Stitch (pré-requisito: reiniciar o opencode p/ MCP conectar)

1. `stitch_get_project` → `projects/5844881982690050339` (EduPlan Meus
   Planos; projeto alternativo registrado: `projects/9532924045237582216`).
2. `stitch_generate_screen_from_text` ×2:
   - desktop ≥1024px: "Meus Planos de Aula" com popover de filtros aberto
     ancorado na barra de busca, sem sidebar;
   - mobile: barra de busca com gatilho "Filtros" + badge.
3. `stitch_apply_design_system` nas telas geradas.
4. Exportar referência para `_design/stitch/` (seguir
   `_design/stitch/REPORT.md`).

Se o MCP não conectar até a execução, a task é **adiada** (não bloqueia as
demais) e registrada como concern no ledger.

## 9. Riscos e mitigações

| Risco | Mitigação |
|---|---|
| Testes `feature-flags`/E2E quebram por design | Previstos na Task 6 do plano; atualizar na mesma task da mudança |
| `public/` é gitignored (`.gitignore`) | `git add -f` nas 3 cópias + bundle |
| Bundle acima da meta gzip | Registrar concern; não é gate desta rodada |
| Drawer tablet removido muda UX do tablet | Decisão explícita do usuário (§4); sheet cobre `lg:hidden` |
| Cópias de `SavedPlans.jsx` divergem | Gate: hash igual nas 3 antes de commitar |
| `window.FilterSidebar` global usado dentro de `MobileFilterSheet` | `variant` tem default — sheet inalterada |

## 10. Critérios de aceite

1. Nenhum `<aside role="complementary">` de filtros renderizado em desktop;
   layout do conteúdo em coluna única full-width.
2. Único ponto de entrada dos filtros é o gatilho na barra de busca, em todos
   os breakpoints.
3. Presets acessíveis pelo popover (desktop) e pela sheet (mobile/tablet);
   `ActiveFiltersBar` visível sob a busca.
4. `npm test` ≥ baseline, `npx playwright test filters` 0 failed,
   `build-storybook` ok, 3 cópias idênticas.
5. Caminho legado (`?new_filters=0`) byte-idêntico ao atual.
6. `docs/filters/README.md` reflete a nova matriz de breakpoints.
