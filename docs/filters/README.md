# Filtros Modernos — "Meus Planos de Aula"

Documentação da pilha moderna de filtros de **EduPlan AI** (Tasks 1–11 do plano
`docs/superpowers/plans/2026-10-03-saved-plans-filters-modernization.md`).

- **Props dos componentes:** [API.md](./API.md)
- **Storybook:** `npm run storybook` (dev) / `npm run build-storybook` (build estático em `storybook-static/`)
- **Fontes desta doc:** plano de implementação + reports de Tasks 1–10 em
  `.superpowers/sdd/2026-10-03-saved-plans-filters-modernization/briefs/`
  (o spec de design referenciado pelo plano, `docs/superpowers/specs/2026-10-03-saved-plans-filters-modernization-design.md`, não existe no repositório).

---

## 1. Arquitetura

```
app/static/js/
├── config/featureFlags.js        # NEW_FILTERS_ENABLED (?new_filters=1)
├── context/FilterContext.jsx     # FilterProvider + useFilters (useReducer)
├── hooks/
│   ├── useFilters.js             # re-export do contexto
│   ├── useFilterPresets.js       # presets em localStorage
│   ├── useRecentSearches.js      # histórico de busca (TTL 30 dias)
│   ├── useURLSync.js             # estado <-> query string (q=, disc=, ...)
│   └── useMediaQuery.js          # matchMedia reativo (breakpoints)
└── components/filters/
    ├── UnifiedSearchBar.jsx      # busca unificada + autocomplete
    ├── FilterSidebar.jsx         # coluna desktop (accordion de seções)
    ├── FilterSection.jsx         # seção accordion acessível
    ├── FilterChip.jsx            # chip multi-select (checkbox/radio)
    ├── ActiveFiltersBar.jsx      # pills removíveis + contador aria-live
    ├── SavedFilterPresets.jsx    # predefinições salvas (atalhos Alt+1–9)
    ├── PresetModal.jsx           # modal criar/renomear preset (focus trap)
    ├── MobileFilterSheet.jsx     # bottom sheet mobile (drag-to-dismiss)
    └── VirtualizedPlanList.jsx   # lista virtualizada (@tanstack/react-virtual)
```

**Fluxo de dados:** `SavedPlans.jsx` é envolvido por `<FilterProvider>` → o
estado vive em um `useReducer` (`FilterContext.jsx:31`) → `useURLSync` espelha
o estado na URL → os componentes são **controlados**: recebem estado + callbacks
(`onFilterChange`, `onRemoveFilter`, ...) e nunca buscam backend próprio.

**Estado inicial** (`INITIAL_STATE`, `FilterContext.jsx:18`):

| Campo | Tipo | Default |
|---|---|---|
| `search` | string | `''` |
| `disciplines` | string[] | `[]` |
| `classes` | string[] | `[]` |
| `sort` | enum | `'recentes'` |
| `period` | enum | `'todos'` |
| `customPeriod` | `{start, end} \| null` | `null` |
| `sidebarCollapsed` | boolean | `false` |
| `collapsedSections` | `Set` | `new Set()` |
| `recentSearches` | string[] | `[]` |
| `presets` | object[] | `[]` |

**Enums fixos:** `SORT_KEYS = ['recentes','antigos','az','za','disciplina','serie']`;
`PERIOD_KEYS = ['todos','hoje','7d','30d','mes','custom']`
(valores fora do enum são ignorados pelo reducer).

**Ações** (`FilterContext.jsx:163`): `setSearch`, `toggleDiscipline`,
`toggleClass`, `setSort`, `setPeriod`, `setCustomPeriod`, `clearAll`,
`toggleSidebar`, `toggleSection`, `addRecentSearch`, `clearRecentSearches`,
`savePreset`, `loadPreset`, `deletePreset`.

**Ponte legado:** os módulos também publicam `window.FilterProvider`,
`window.useFilters`, `window.FilterSection`, `window.FilterChip`, etc. — o bundle
IIFE (`src/filters-entry.js`) e os entries `text/babel` consomem os componentes
por identificador global. A ordem de import do bundle importa (hooks → context →
componentes), porque `FilterContext` captura `window.useURLSync` na avaliação do
módulo.

## 2. Feature flag — `NEW_FILTERS_ENABLED`

`app/static/js/config/featureFlags.js` decide se "Meus Planos de Aula" usa a
pilha moderna ou o DOM legado. Precedência:

1. `?new_filters=1` / `?new_filters=0` (override explícito — QA/E2E)
2. `localStorage['new_filters'] = '1' | '0'`
3. Default: **`true`**

O valor é republicado em `window.NEW_FILTERS_ENABLED` porque os entries
`text/babel`/IIFE não conseguem importar o módulo ESM diretamente.
`?new_filters=1` é o formato documentado no plano; qualquer valor diferente de
`0`/`false` ativa a flag.

```bash
# ver a versão moderna   -> /saved_plans?new_filters=1
# forçar o legado        -> /saved_plans?new_filters=0
```

## 3. Persistência de URL (URL sync)

`useURLSync(state, actions)` (`hooks/useURLSync.js`) espelha o estado na query
string com **debounce de 300 ms** (`pushState`) e restaura no mount/popstate:

| Param | Estado | Exemplo |
|---|---|---|
| `q` | `search` | `q=frações` |
| `disc` | `disciplines` (CSV) | `disc=Matemática,Ciências` |
| `turma` | `classes` (CSV) | `turma=a,b` |
| `sort` | `sort` (omitido se `recentes`) | `sort=az` |
| `period` | `period` (omitido se `todos`) | `period=7d` |
| `start` / `end` | `customPeriod` (com `period=custom`) | `start=2026-01-01&end=2026-01-31` |

Restauração: os campos parseados são reaplicados via actions corretas
(`applyParsedState`, `useURLSync.js:54`) — `search`→`setSearch`,
`disc`→`toggleDiscipline` (um a um), `turma`→`toggleClass`, `sort`→`setSort`,
`period`→`setPeriod`, `custom`→`setCustomPeriod`. O retorno de `useURLSync`
expõe `{ serializeFilters, parseFilters }` para uso/testes.

## 4. Presets e histórico (localStorage)

| Chave | Hook | Conteúdo |
|---|---|---|
| `eduplan:saved-presets` | `useFilterPresets` | JSON array de `{id, name, filters, createdAt, shortcut}` |
| `eduplan:recent-searches` | `useRecentSearches` | JSON array de `{value, timestamp}` |
| `new_filters` | `featureFlags` | `'0' \| '1'` |

- **Presets:** `savePreset(name, filters, shortcut)` auto-atribui o próximo
  shortcut livre (1–9) quando nenhum é passado; `FilterProvider` registra
  `Alt+1`…`Alt+9` globalmente para carregar presets com atalho
  (`FilterContext.jsx:146`), ignorando eventos com foco em input/textarea.
- **Histórico:** máximo de **10** buscas, TTL de **30 dias**
  (`useRecentSearches.js:4-6`), ordenado por timestamp decrescente.
- Ambos os hooks fazem `try/catch` e degradam para `[]` sem localStorage.

## 5. Breakpoints responsivos

Definidos em Task 7 (`hooks/useMediaQuery.js` + `MobileFilterSheet`):

| Layout | Media query | Comportamento |
|---|---|---|
| Desktop | `min-width: 1024px` | Grid 2 colunas: sidebar fixa 280px + conteúdo `flex-1` |
| Tablet | `768px – 1023px` | Botão no TopBar abre **drawer** lateral (320px) |
| Mobile | `max-width: 767px` | Coluna única; botão abre **bottom sheet** com drag-to-dismiss |

`ActiveFiltersBar` usa `flex-wrap` abaixo de 768px e `flex-nowrap` acima
(report Task 4).

## 6. Performance

- **Virtualização:** `VirtualizedPlanList` usa `@tanstack/react-virtual`
  (`estimateSize: 120px`, `overscan: 5`, container de scroll próprio) para
  listas de 500+ planos — só os itens visíveis são montados.
- **Alvo de latência:** filtro → render **< 50 ms** (Task 8); a suíte de
  performance (`npm test`, suíte de perf) cobre filtro, virtualização, memória,
  layout shift, TTI < 200 ms e animação de 200 ms — 10/10 passando no report
  da Task 8.
- **Code splitting:** `React.lazy` para `PresetModal` dentro de
  `SavedFilterPresets.jsx:5` (com fallback p/ `window.PresetModal` quando o
  bundle IIFE já o carregou — IIFE usa `inlineDynamicImports`, sem chunk
  separado). O Vite root faz split de `vendor` (react/react-dom).
- **Debounce:** busca com 150 ms (`UnifiedSearchBar`) e URL sync com 300 ms.

## 7. Limitações conhecidas

1. **Bundle acima do alvo:** `public/static/js/filters.bundle.js` (Task 10) tem
   **85,29 kB raw / 23,21 kB gzip**, acima da constraint de **< 15 kB gzip**
   cumulativa dos briefs (Tasks 1–10). O bundle IIFE embute FilterContext +
   5 hooks + 9 componentes + PresetModal (`src/filters-entry.js`); reduzir
   exigiria splitting manual ou externalizar componentes.
2. **Dependência de CDN (bridge):** os entries estáticos
   (`index.html` raiz e `public/index.html`) carregam **3 scripts unpkg com SRI**
   (`@babel/standalone@8.0.5` + React/ReactDOM 18.3.1 UMD). Ambientes offline
   ou com CDN bloqueado **não conseguem dar boot** (a CSP em `vercel.json`
   libera `unpkg.com`).
3. **`public/` é gitignored** (`.gitignore:47`): é o build output/entry
   estático servido pela Vercel. Os 16 arquivos novos sob `public/static/js`
   precisaram de `git add -f`; qualquer rebuild futuro fica não-versionado
   sem force-add.
4. **Spec ausente:** o design spec referenciado no plano não está no repo —
   a fonte de verdade são o plano e os task reports.
5. **Testes E2E/a11y** dependem de app bootável (Playwright):
   `npm run test:e2e` e `npm run test:a11y` — ver report da Task 10 para o
   estado por fluxo (4 skips são por viewport, não regressões).

## 8. Testes

- `npm test` — baseline **622/626** (4 falhas pré-existentes em
  `__tests__/ai-settings-provider.test.js`, anteriores à Task 1).
- `npm run build-storybook` — valida que as stories compilam.
- `npx playwright test filters` — 22 passed / 4 skipped (Task 10).
