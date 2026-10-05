# API dos Filtros — Referência de Props

Referência gerada a partir do código-fonte em `app/static/js/` (plano de Tasks
1–11). Componentes são **controlados**: sem chamadas de backend; tudo entra via
props e sai via callbacks. Ver [README.md](./README.md) para arquitetura.

> **Convenção:** os componentes usam o `React` global (design UMD/IIFE) — no
> Storybook isso é configurado em `.storybook/preview.js`. Listas e enums
> exatos estão no cabeçalho da tabela de estado/enum da README.

---

## 1. Contexto e hooks

### `FilterProvider` — `context/FilterContext.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `children` | node | — | Árvore de consumo do contexto |
| `initialState` | object | `{}` | Merge sobre `INITIAL_STATE` (sobrescreve campos iniciais) |
| `classesList` | array | `[]` | Turmas disponíveis (usadas para contadores) |

Registra globalmente `Alt+1`…`Alt+9` para carregar presets com `shortcut`.

### `useFilters()` — retorno `{ state, actions }`

- `state`: ver tabela de estado inicial da [README §1](./README.md#1-arquitetura).
- `actions`:

| Action | Assinatura | Efeito |
|---|---|---|
| `setSearch` | `(value: string) => void` | `state.search` |
| `toggleDiscipline` | `(discipline: string) => void` | adiciona/remove de `disciplines` |
| `toggleClass` | `(cls: string) => void` | adiciona/remove de `classes` |
| `setSort` | `(sort: SortKey) => void` | ignora valores fora de `SORT_KEYS` |
| `setPeriod` | `(period: PeriodKey) => void` | ignora valores fora de `PERIOD_KEYS` |
| `setCustomPeriod` | `({start, end}) => void` | define `customPeriod` e `period='custom'` |
| `clearAll` | `() => void` | reseta busca/disciplinas/turmas/sort/period |
| `toggleSidebar` | `() => void` | alterna `sidebarCollapsed` |
| `toggleSection` | `(section: string) => void` | alterna `collapsedSections` |
| `addRecentSearch` | `(search: string) => void` | push no histórico (máx. 10, trim, dedupe) |
| `clearRecentSearches` | `() => void` | esvazia histórico em memória |
| `savePreset` | `(name, filters, shortcut?) => void` | cria preset (`shortcut` opcional 1–9) |
| `loadPreset` | `(idOrPreset) => void` | **aceita id string OU objeto preset** (normaliza, Task 10) |
| `deletePreset` | `(id: string) => void` | remove preset |

Lança `useFilters must be used within a FilterProvider` fora do provider.

### `useFilterPresets()` — `hooks/useFilterPresets.js`

Persiste em `localStorage['eduplan:saved-presets']`.

| Retorna | Tipo | Descrição |
|---|---|---|
| `presets` | `Preset[]` | `{id, name, filters, createdAt, shortcut}` |
| `savePreset` | `(name, filters, shortcut?) => string` | salva e retorna o `id`; auto-atribui próximo shortcut livre |
| `loadPreset` | `(id) => filters \| null` | retorna os filtros ou `null` |
| `deletePreset` | `(id) => void` | remove e persiste |
| `getNextShortcut` | `() => number \| null` | próximo slot 1–9 livre (ou `null`) |

### `useURLSync(state, actions, enabled = true)` — `hooks/useURLSync.js`

Sincroniza estado ↔ query string com debounce de 300 ms; restaura no mount e em
`popstate`. Retorna `{ serializeFilters(state), parseFilters(searchParams) }`.
Formato dos params: [README §3](./README.md#3-persistência-de-url-url-sync).

### Outros hooks

| Hook | Assinatura | Descrição |
|---|---|---|
| `useRecentSearches()` | `→ {recentSearches, add, getAll, clear}` | `localStorage['eduplan:recent-searches']`; máx. 10, TTL 30 dias |
| `useMediaQuery(query)` | `(mediaQuery: string) => boolean` | `matchMedia` reativo (breakpoints [README §5](./README.md#5-breakpoints-responsivos)) |

---

## 2. Componentes

### `UnifiedSearchBar` — `components/filters/UnifiedSearchBar.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `value` | `string` | **obrigatório** | valor controlado do input |
| `onChange` | `(value: string) => void` | **obrigatório** | digitacao (interno há debounce de 150 ms) |
| `onSubmit` | `(value: string) => void` | **obrigatório** | Enter / envio |
| `suggestions` | `{disciplines: string[], classes: Array<{id,name,students_count,shift}>, skills: string[]}` | `{disciplines:[],classes:[],skills:[]}` | grupos do autocomplete |
| `recentSearches` | `string[]` | `[]` | seção "Histórico recente" |
| `disabled` | `boolean` | `false` | desabilita input |
| `onDisciplineSelect` | `(discipline) => void` | — | seleção de sugestão de disciplina |
| `onClassSelect` | `(cls) => void` | — | seleção de sugestão de turma |
| `onSkillSelect` | `(skill) => void` | — | seleção de sugestão de habilidade BNCC |
| `getSubjectColors` | `(disciplina) => {border,bg,text,icon}` | — | cores por disciplina; fallback `window.getSubjectColors` |
| `useRecentSearches` | `() => {clear: () => void}` | — | factory chamada em "limpar histórico" |
| `filtersTrigger` | `node \| null` | `null` | nó gatilho dos filtros posicionado à direita do input (spec `2026-10-05-filters-search-panel-design.md` §5.3); `null`/ausente = layout sem gatilho, 100% preservado |

Comportamento: dropdown com seções (Histórico / Disciplinas / Turmas /
Habilidades BNCC), navegação por teclado, 20 itens por página, fecha no
`relatedTarget` externo (Tab para fora). Com `filtersTrigger`, o input ganha
`pr-24` (senão `pr-10`), o botão "Limpar busca" vai para `right-14` (senão
`right-3`) e o nó é envolvido num `<span absolute right-2>` que **fecha o
dropdown de sugestões** ao ser clicado. A badge de contagem fica **no nó
construído pelo pai** — o componente só posiciona.

### `FilterSidebar` — `components/filters/FilterSidebar.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `disciplines` | `string[]` | `[]` | opções de disciplina |
| `classes` | `Array` | `[]` | opções de turma |
| `variant` | `'sidebar' \| 'panel'` | `'sidebar'` | raiz do componente (spec §5.2): `sidebar` → `<aside>` 280px com `role="complementary"` + `aria-label="Filtros de planos de aula"`; `panel` → `<div class="w-full">` **sem** `role`/`aria-label` (nome acessível vem do `role="dialog"` do `FilterPopover`) |
| `activeFilters` | `object` | `{}` | `{search, disciplines, classes, sort, period, periodStart, periodEnd}` |
| `onFilterChange` | `(patch: object) => void` | — | patch parcial, ex.: `{disciplines: []}`, `{sort:'az'}`, `{period, periodStart, periodEnd}` |
| `collapsedSections` | `Set` | `new Set()` | seções recolhidas |
| `onToggleSection` | `(sectionKey) => void` | — | alterna seção |
| `presets` | `Preset[]` | `[]` | predefinições listadas |
| `onSavePreset` / `onLoadPreset` / `onDeletePreset` | callbacks | — | CRUD de presets |
| `getSubjectColors` | `(disciplina) => colors` | — | cores dos chips |
| `savedPlans` | `array` | `[]` | planos para contadores dinâmicos (disciplina/sort/período) |
| `classesList` | `array` | `[]` | turmas para contadores |
| `isFiltering` | `boolean` | `false` | estado "filtrando" |
| `onClearAll` | `() => void` | — | botão limpar tudo |

Seções: Disciplinas, Turmas, Ordenação (`recentes|antigos|az|za|disciplina|serie`),
Período (`todos|hoje|7d|30d|mes|custom` + rangers de data). Usa
`<FilterSection>`/`<FilterChip>` **globais** (sem import).

As únicas montagens hoje são `FilterPopover` (`variant="panel"`) e
`MobileFilterSheet` (`variant="sidebar"`, default) — a `<aside>` desktop e o
drawer lateral do tablet foram removidos de `SavedPlans.jsx` (spec §5.4).

### `FilterSection` — `components/filters/FilterSection.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `title` | `string` | **obrigatório** | rótulo do cabeçalho |
| `children` | node | — | conteúdo do painel |
| `sectionKey` | `string` | **obrigatório** | id da seção (header/panel ids ARIA) |
| `isCollapsed` | `boolean` | — | controla altura animada do painel |
| `onToggle` | `(sectionKey) => void` | — | Enter/Espaço/click |
| `totalCount` | `number` | `0` | contador exibido no cabeçalho |
| `icon` | `node` | `null` | ícone (Material Symbols) |
| `className` | `string` | `''` | classes extra |

### `FilterChip` — `components/filters/FilterChip.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `label` | `string` | **obrigatório** | texto do chip |
| `selected` | `boolean` | `false` | estado marcado |
| `disabled` | `boolean` | `false` | não responde a click/tecla |
| `count` | `number` | `0` | contador de planos (aparece no aria-label) |
| `icon` | `node` | `null` | ícone à esquerda |
| `color` | `{border,bg,text,icon}` | `{}` | cores; `icon` default `radio_button_unchecked` |
| `onClick` | `(e) => void` | — | ativação (click, Enter, Espaço) |
| `type` | `'checkbox' \| 'radio'` | `'checkbox'` | role ARIA correspondente |
| `id` | `string` | derivado do label | id do elemento |
| `aria-label` | `string` | `"${label}, N plano(s)"` | sobrescreve label acessível |
| `aria-describedby` | `string` | — | aponta para o contador |

### `ActiveFiltersBar` — `components/filters/ActiveFiltersBar.jsx`

| Prop | Tipo | Descrição |
|---|---|---|
| `filters` | `object` | `{search, disciplines[], classes[], sort, period}` — cada item vira pill removível |
| `onRemoveFilter` | `(filterKey, value) => void` | remoção individual |
| `onClearAll` | `() => void` | "Limpar tudo" (visível com **≥ 1** filtro ativo — contrato E2E, Task 10) |
| `totalResults` | `number` | "Exibindo X de Y plano(s)" (contador `aria-live`) |
| `totalPlans` | `number` | total sem filtros |

### `SavedFilterPresets` — `components/filters/SavedFilterPresets.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `presets` | `Preset[]` | `[]` | predefinições |
| `currentFilters` | `object` | — | snapshot salvo em `onSavePreset(name, currentFilters, shortcut)` |
| `onSavePreset` | `(name, filters, shortcut) => void` | — | cria preset |
| `onLoadPreset` | `(preset) => void` | — | **recebe o objeto preset** (não o id) |
| `onDeletePreset` | `(id) => void` | — | confirma via `window.confirm` |
| `getNextShortcut` | `() => number \| null` | — | sugere próximo atalho no modal |

Abre `PresetModal` (via `React.lazy`, ou `window.PresetModal` no bundle IIFE)
para criar **e** renomear.

### `PresetModal` — `components/filters/PresetModal.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `isOpen` | `boolean` | **obrigatório** | render condicional + focus trap |
| `onClose` | `() => void` | **obrigatório** | fecha/Escape |
| `onSave` | `(name, shortcut) => void` | **obrigatório** | confirma (validações: obrigatório, ≤ 30 chars, nome único case-insensitive) |
| `suggestedShortcut` | `number \| string` | — | pré-preenche atalho (1–9) |
| `defaultName` | `string` | `''` | nome inicial |
| `presets` | `Preset[]` | `[]` | usados na validação de duplicidade |
| `editingPreset` | `Preset \| null` | `null` | modo renomear (ignora duplicidade de si mesmo) |

### `FilterPopover` — `components/filters/FilterPopover.jsx`

Par desktop do `MobileFilterSheet` (spec §5.1): painel **não-modal** ancorado
sob a barra de busca. `SavedPlans.jsx` o renderiza dentro do wrapper da busca e
o mantém fechado fora do desktop (`isOpen={isDesktop && isPopoverOpen}`, id
`saved-plans-filter-popover`). Publica `window.FilterPopover`.

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `id` | `string` | — | id do diálogo (ex.: `saved-plans-filter-popover` — alvo do `aria-controls` do gatilho) |
| `isOpen` | `boolean` | **obrigatório** | render condicional (renderiza `null` quando fechado) |
| `onClose` | `() => void` | **obrigatório** | fecha (click-outside em `mousedown`/`touchstart` **exceto** eventos originados no gatilho `[data-filter-trigger]` — sem isso o clique no gatilho fecha e reabre —, Escape, botão "Fechar filtros") |
| `children` | node | `null` | conteúdo do rodapé (ex.: `presetNode` — salvar preset) |
| props do filtro | iguais ao `FilterSidebar` | mesmos defaults | **repassadas** ao `<FilterSidebar variant="panel">` |

Comportamento: root `<div role="dialog" aria-label="Filtros de planos de
aula">` **sem** `aria-modal`; posicionamento `absolute top-full mt-2`
(`sm:max-w-[480px]`, `max-h-[70vh]`, cantos `rounded-xl`). **Não fecha** ao
aplicar chip/ordenar/período; **não usa `FocusTrap`** (não é modal): foca o
primeiro controle na abertura e devolve o foco ao elemento com foco anterior
(o gatilho) no fechamento; Escape é ignorado enquanto houver `PresetModal`
aberto (diálogo com `aria-modal="true"`). O `<div>` da variante `panel` não
carrega `aria-label` (violação `aria-prohibited-attr` — spec §5.2).

### `MobileFilterSheet` — `components/filters/MobileFilterSheet.jsx`

| Prop | Tipo | Default | Descrição |
|---|---|---|---|
| `isOpen` | `boolean` | **obrigatório** | abre/fecha o bottom sheet |
| `onClose` | `() => void` | **obrigatório** | fecha (botão, backdrop, Escape) |
| `disciplines` / `classes` / `activeFilters` / `onFilterChange` / `collapsedSections` / `onToggleSection` / `presets` / `onSavePreset` / `onLoadPreset` / `onDeletePreset` / `getSubjectColors` / `savedPlans` / `classesList` / `isFiltering` / `onClearAll` | iguais ao `FilterSidebar` | mesmos defaults | **repassados internamente** ao `FilterSidebar` |
| `children` | `node` | `null` | conteúdo extra no sheet |

Comportamento: `FocusTrap` interno, drag-to-dismiss por toque (só arrasta pra
baixo), render condicional.

### `VirtualizedPlanList` — `components/filters/VirtualizedPlanList.jsx`

| Prop | Tipo | Descrição |
|---|---|---|
| `plans` | `array` | planos; `useVirtualizer` com `estimateSize: 120`, `overscan: 5` |
| `onViewDetail` | `(plan) => void` | abrir detalhe |
| `onEdit` | `(plan) => void` | editar |
| `onExportPDF` | `(plan) => void` | exportar PDF |
| `onShare` | `(plan) => void` | compartilhar (fecha dropdown) |
| `onDelete` | `(plan) => void` | excluir |
| `getSubjectColors` | `(disciplina) => colors` | cor por disciplina |
| `activeDropdownId` | `id \| null` | menu de ações aberto (controlado) |
| `setActiveDropdownId` | `(id \| null) => void` | toggle do dropdown (estado controlado) |

Requer **container com altura fixa** (o virtualizador rola dentro de
`parentRef`); em testes isso é simulado com `getScrollElement`.

---

## 3. Tipos compartilhados

```ts
type Preset = {
  id: string;            // `preset-<ts>-<rand>`
  name: string;          // máx. 30 chars, único
  filters: object;       // snapshot do estado de filtros
  createdAt: number | string;
  shortcut?: number;     // 1–9 (atalho Alt+N)
};

type SortKey  = 'recentes' | 'antigos' | 'az' | 'za' | 'disciplina' | 'serie';
type PeriodKey = 'todos' | 'hoje' | '7d' | '30d' | 'mes' | 'custom';
```
