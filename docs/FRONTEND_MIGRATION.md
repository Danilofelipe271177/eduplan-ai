# Frontend Migration — Vite (Fase 3 prep)

> **Princípio: prod atual NÃO quebra.** `public/index.html` continua sendo o entry
> servido pela Vercel (`vercel.json` → `@vercel/static`, rota `/` → `/public/index.html`).
> Todo o prep Vite vive em paralelo: `index.html` raiz + `src/main.jsx` + `vite.config.js`.
> Nenhum `<script type="text/babel">` do `public/index.html` foi tocado nesta fase.

## 0. Leitura de contexto (17/09/2026)

| Arquivo | Tamanho / estado |
|---|---|
| `public/index.html` | 306 linhas. React 18.3.1 UMD + Babel standalone 8.0.5 + Tailwind CDN, tudo com SRI. 17 componentes + 11 views via `text/babel`, **todas eager**. `?v=5.x` como cache-buster manual |
| `public/static/app.jsx` | **104.087 bytes (~1.573 linhas)** — orquestrador `App()` global, `useState` para 10+ views |
| `public/static/js/views/SecondBrain.jsx` | **141.628 bytes (~2.232 linhas)** — maior view; header + tabs + modais + grafo. Candidata #1 a `React.lazy` |
| `public/static/js/components/RubricaView.jsx` | **53.826 bytes** — candidata #2 a `React.lazy` |
| `public/static/js/views/HelpCenter.jsx` | 53.225 bytes — candidata #3 |
| `public/static/js/utils/semantic-search.js` | 5.164 bytes / 140 linhas — `fuzzyMatchCodigo` + `calculateSemanticSimilarity`, roda na main thread por tecla |
| `public/static/js/views/Explorer.jsx` | 28.733 bytes / 449 linhas — `onChange` chama `setFilters` **por keystroke** (linhas 64–69), sem debounce |
| `public/static/js/utils/lazy-loader.js` | Já existe loader por `<script>` dinâmico (`window.useLazyScript`), mas `public/index.html` carrega tudo eager — o registry está morto na prática |
| `vercel.json` | Builds `api/index.py` + `public/**`; CSP permite `cdn.tailwindcss.com`, `unpkg.com`, `cdnjs.cloudflare.com` + `'unsafe-inline'`/`'unsafe-eval'` (exigidos por Babel/CDN) |
| `package.json` | Só Jest (`eduplan-ai-tests`). Sem Vite até este prep |
| `index.html` raiz | Entry Vite (`/src/main.jsx`). Estava "quebrado" só porque `src/main.jsx` não existia — **criado neste prep, agora válido**. Mantido |
| `public/static/app.js` | Vanilla antigo, 27.826 bytes / 728 linhas, `getElementById('search-input')` etc. **Zero referências** (grep em `public/index.html`, `sw.js`, `vercel.json`, `index.html`). Movido para `docs/legacy/` |
| `babel.min.js` raiz | 2,85 MB vendored, **ignorado pelo git** (`.gitignore: babel.min.js`) e **não referenciado** (só o CDN unpkg é usado). Não movido para não poluir o repo — ver §6 |

## 1. O que este prep criou (sem reescrever o app)

- `vite.config.js` — mínimo: `@vitejs/plugin-react`, `outDir: dist`, `manualChunks: { vendor }`, proxy `/api → localhost:8000`. Sem referência a views ainda não migradas (referência quebraria o build).
- `src/main.jsx` — monta `#root` (guarda `data-vite-mounted` contra duplo-mount). Shell Vite por padrão; `?legacy=1` injeta os scripts legados na ordem de `public/index.html` (bridge para teste lado a lado). Exemplos `React.lazy()` para SecondBrain/RubricaView comentados até virarem ESM.
- `package.json` — scripts `dev`/`build`/`preview` + `vite`, `@vitejs/plugin-react` em `devDependencies` (**só declarados, não instalados**).
- `public/static/js/utils/debounce.js` — `debounce(fn, wait, { leading, trailing })` + `.cancel()/.flush()/.pending()`, exposto como `window.debounce` e ESM. **Não injetado no Explorer** (decisão em §3).
- `docs/legacy/public-static-app.js` — `public/static/app.js` movido via `git mv` (histórico preservado).

## 2. Passo-a-passo da migração real

### Passo 1 — Eliminar `text/babel` (runtime Babel → build-time)
1. Converter cada `window.X = function X()` em `export default function X()` (ou named export), começando pelas folhas: `Icon → Toast → ViewLoader → Dropdown → PageHero`.
2. Trocar `const { useState } = React` por `import { useState } from 'react'` por arquivo.
3. Remover query `?v=5.x` (Vite gera hash de conteúdo; manual vira ruído).
4. Remover `<script babel.min.js>` do futuro `index.html` de prod; deletar `window.__LOADED_SCRIPTS`/`useLazyScript` quando o último `text/babel` sumir.
5. Critério de pronto: `grep -r "text/babel" public/index.html` → zero; Lighthouse: menos ~500 ms de parse/compile no mobile.

### Passo 2 — Tailwind CDN → build
1. `npm i -D tailwindcss postcss autoprefixer && npx tailwindcss init -p`.
2. Mover o objeto `tailwind.config` inline (linhas 34–131 de `public/index.html`, cores `primary #3525cd`, fonts Inter/Plus Jakarta Sans) para `tailwind.config.js` com `content: ['./index.html', './src/**/*.{jsx,js}']`.
3. Substituir `<script src="https://cdn.tailwindcss.com">` por `import './index.css'` com `@tailwind base/components/utilities`.
4. Fechar a CSP: remover `cdn.tailwindcss.com`, `'unsafe-eval'` (Babel) e depois `'unsafe-inline'` de `script-src` em `vercel.json` (3 blocos: `/static/*.jsx|html`, `/*.jsx|html`, `/`).
5. Critério de pronto: CSS final < 60 KB gzip; nenhum warning `cdn.tailwindcss.com` no console; CSP sem `unsafe-eval`.

### Passo 3 — `React.lazy` para SecondBrain / RubricaView (+ HelpCenter)
1. Mover `public/static/js/views/SecondBrain.jsx` → `src/views/SecondBrain.jsx` como ESM; idem `RubricaView.jsx` → `src/components/RubricaView.jsx`.
2. No router/shell:
   ```jsx
   const SecondBrain = lazy(() => import('./views/SecondBrain.jsx'));
   const RubricaView = lazy(() => import('./components/RubricaView.jsx'));
   <Suspense fallback={<window.ViewLoader label="Carregando…" />}>…</Suspense>
   ```
3. Pré-carregar na rota provável: `<link rel="prefetch">` ou `import()` no hover do menu (o `VIEW_SCRIPTS` de `lazy-loader.js` pode ser reaproveitado como mapa de prefetch e depois removido).
4. Critério de pronto: bundle inicial −200 KB (SecondBrain 141 KB + Rubrica 53 KB fora do critical path); navegação para essas rotas < 300 ms em cache quente.

### Passo 4 — `semantic-search` para Worker
1. `semantic-search.js` hoje roda `calculateSemanticSimilarity` sobre ~1.739 skills **na main thread a cada keystroke** (combinado com falta de debounce no Explorer).
2. Criar `src/workers/semantic-search.worker.js` (Vite: `new Worker(new URL('./workers/semantic-search.worker.js', import.meta.url), { type: 'module' })`) exportando `rank(query, skills)`; mover `fuzzyMatchCodigo`/`calculateSemanticSimilarity` + dependências (`normalizeSemanticText`, `STOPWORDS_PT_SET`, `PEDAGOGICAL_CONCEPT_GRAPH` de `concepts.js`) para dentro.
3. No Explorer: `worker.postMessage({ query, skills })` → `onmessage` atualiza `skills` + `totalSkills`; manter fallback síncrono se `Worker` indisponível.
4. Critério de pronto: INP da busca < 200 ms no Moto G4 simulado; sem jank ao digitar.

### Passo 5 — Paginação server-side
1. Hoje `Explorer.jsx` recebe `allLocalSkills` (~3,2 MB `bncc_all_skills.json`) e pagina no cliente (`currentPage/totalPages` via props do `App`).
2. Estender `api/index.py` (`/api/skills?q=&etapa=&componente=&ano=&page=&per_page=`) reutilizando o filtro que já alimenta `stats`; retornar `{ items, total, page, per_page, total_pages }`.
3. No Explorer: `useEffect([filters, currentPage])` → `fetch('/api/skills?…')`; skeletons já existem (`SkeletonCard`).
4. Cache: manter `Cache-Control: public, max-age=3600, s-maxage=86400` da rota `/api/(skills|…)` no `vercel.json`; invalidar só em deploy de dados.
5. Critério de pronto: download inicial sem `bncc_all_skills.json` (página < 300 KB); `totalSkills` vindo do servidor.

## 3. Debounce no Explorer — por que só documentado

- O input de busca (`Explorer.jsx:61–72`) chama `setFilters` + `setActiveQuickChip('')` + `setCurrentPage(1)` **síncronos por keystroke**. O anti-padrão é real, mas o arquivo é `text/babel` global sem imports: injetar `window.debounce` ali exigiria transformar o input em estado local + efeito com cleanup (`useEffect` + `debounced.cancel()` no unmount) — trivial em ESM, **frágil em script global** (risco de estado obsoleto `stale closure` sobre `filters` e de dupla fonte de verdade `filters.q` vs. valor do input).
- Padrão seguro (aplicar **após** o Passo 1, quando Explorer for ESM):
  ```jsx
  import { useMemo, useEffect, useState } from 'react';
  import { debounce } from '../utils/debounce.js';
  const [draft, setDraft] = useState(filters.q);
  const commit = useMemo(() => debounce((v) => {
    setFilters((p) => ({ ...p, q: v })); setActiveQuickChip(''); setCurrentPage(1);
  }, 250), [setFilters, setActiveQuickChip, setCurrentPage]);
  useEffect(() => () => commit.cancel(), [commit]);
  <input value={draft} onChange={(e) => { setDraft(e.target.value); commit(e.target.value); }} />
  ```
- `window.debounce` já está disponível para qualquer script legado que queira adesão incremental sem esse refactor.

## 4. Como validar este prep (sem instalar nada)

```powershell
node --check vite.config.js
node --check public/static/js/utils/debounce.js
python -m py_compile check_syntax.py  # se tocou Python (este prep não tocou)
npx --yes vite --version              # opcional, baixa o Vite sem instalar no repo
npm run dev -- --open                 # após `npm install`; usa index.html raiz + src/main.jsx
```

## 5. Rollback

- Deletar `vite.config.js`, `src/`, `docs/FRONTEND_MIGRATION.md` e reverter `package.json` → prod volta ao estado anterior (nenhum desses arquivos é referenciado por `public/index.html` ou `vercel.json`).
- `git mv docs/legacy/public-static-app.js public/static/app.js` restaura o zumbi (não necessário — não referenciado).

## 6. Arquivos zumbis — decisão

| Arquivo | Referenciado? | Ação |
|---|---|---|
| `public/static/app.js` (vanilla, 27 KB) | Não (grep vazio; `sw.js` só pré-cacheia `app.jsx`) | **Movido** → `docs/legacy/public-static-app.js` via `git mv` |
| `babel.min.js` raiz (2,85 MB) | Não (só CDN unpkg usado; arquivo é `!!` ignorado no git) | **Mantido no disco, fora do git**. Mover para `docs/legacy/` o tornaria rastreado e poluiria o repo. Remoção local opcional: `Remove-Item babel.min.js` |
| `index.html` raiz (`/src/main.jsx`) | Sim — pelo próprio prep Vite | **Mantido**. Deixou de ser "quebrado" ao criar `src/main.jsx`. Movê-lo quebraria `npm run dev/build` |
