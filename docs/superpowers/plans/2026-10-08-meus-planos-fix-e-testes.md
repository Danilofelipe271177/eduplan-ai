# Meus Planos White-Screen Fix + Testes P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar tela branca da view `saved_plans` (local + Vercel) e adicionar cobertura de testes para todas as funções P0 sem teste.

**Architecture:** Fase 1 isola o crash (guards + ErrorBoundary + Provider resiliente + boot API via TDD Red-Green); Fase 2 cobre gaps P0 frontend/backend. Cada task é independente por arquivo, verificável com `npm test` / `pytest`.

**Tech Stack:** Jest 29 + jsdom, pytest + TestClient(FastAPI), Playwright, Vite IIFE filters.bundle, @vercel/python + @vercel/static.

**Spec:** Diagnóstico em-chat aprovado 2026-10-08 (H1 PageHero sem fallback `SavedPlans.jsx:943`, H2 FilterProvider `loadRecentSearches` sem try/catch, H3 bundle commitado + `EDUPLAN_JWT_SECRET` fail-closed). Sem spec file separado — este plano é a autoridade.

## Global Constraints

- Não reestruturar roteamento SPA (`vercel.json` rotas intactas, apenas sync de requirements/env docs).
- `public/static/js/filters.bundle.js` deve ser regenerado via `npm run build:filters` e commitado (Vercel não roda build).
- Todo fix começa com teste failing (TDD Iron Law); sem teste não há código prod.
- Não alterar `dist/` (morto na Vercel).
- CSP em `vercel.json` + `SecurityHeadersMiddleware` devem permanecer sincronizadas se nova fonte for adicionada (neste plano: nenhuma fonte nova).

## Review Focus

- `window.PageHero === undefined` deve renderizar fallback, nunca throw (H1).
- `localStorage['eduplan:recent-searches'] = '{corrompido'` deve cair em `[]`, nunca throw no Provider (H2).
- Import `app.web_server` com `VERCEL=1` sem `EDUPLAN_JWT_SECRET` deve falhar com mensagem acionável, não 500 genérico.
- `validateUrlSecurity('http://169.254.169.254/')` deve bloquear (SSRF) — teste espelho backend.
- `fetchSkillsFromAPI` com payload `{results: [...]}` vs `{items: [...]}` deve normalizar ambos.

---

### Task 1: F1 — PageHero fallback + ErrorBoundary (H1)

**Files:**
- Modify: `app/static/js/views/SavedPlans.jsx:9-50,942-943`
- Modify: `app/static/app.jsx:1546-1563`
- Test: `__tests__/savedplans-pagehero-fallback.test.js` (create)
- Mirror: `public/static/js/views/SavedPlans.jsx` (copiar após fix, ver Task 4 nota)

**Interfaces:**
- Consumes: nada (primeira task).
- Produces: `PageHero` com fallback exportado via `window.PageHero` intacto; `SavedPlansErrorBoundary` (nome exato) envolvendo `<window.SavedPlans>` em `app.jsx`; garante `typeof window.PageHero === 'function'` ou fallback renderiza.

- [ ] **Step 1: Write the failing test** em `__tests__/savedplans-pagehero-fallback.test.js`: deleta `window.PageHero`, renderiza `SavedPlansInner` com `savedPlans=[]`, espera `getByText(/Meus Planos de Aula/i)` sem throw. Espelhar padrão de `tests/savedplans-structural.test.js` para setup jsdom.
- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest __tests__/savedplans-pagehero-fallback.test.js -v`
Expected: FAIL com `Element type is invalid ... PageHero` ou throw.

- [ ] **Step 3: Implement fallback** em `app/static/js/views/SavedPlans.jsx`: `const PageHero = W.PageHero || function PageHeroFallback(props) {...}` (badge/title/subtitle mínimos com `saved-plans-title` id) e trocar `<window.PageHero` por `<PageHero`.
- [ ] **Step 4: Implement ErrorBoundary** em `app/static/app.jsx`: classe `SavedPlansErrorBoundary` com `getDerivedStateFromError` + fallback "Não foi possível carregar Meus Planos. [Tentar novamente]" (botão reseta state), envolver bloco `currentView==='saved_plans'`.
- [ ] **Step 5: Run test to verify it passes**

Run: `npx jest __tests__/savedplans-pagehero-fallback.test.js tests/savedplans-structural.test.js -v`
Expected: PASS, sem regressão.

- [ ] **Step 6: Commit**

```bash
git add __tests__/savedplans-pagehero-fallback.test.js app/static/js/views/SavedPlans.jsx app/static/app.jsx
git commit -m "fix(saved-plans): PageHero fallback + ErrorBoundary evita tela branca"
```

### Task 2: F2 — FilterProvider resiliente + rebuild bundle (H2)

**Files:**
- Modify: `app/static/js/context/FilterContext.jsx:160-167`
- Modify: `app/static/js/hooks/useRecentSearches.js`, `app/static/js/hooks/useFilterPresets.js` (se existirem como arquivos; senão o bloco equivalente no context)
- Test: `tests/context/FilterContext.corrupted-storage.test.js` (create)
- Build: `public/static/js/filters.bundle.js` + `app/static/js/filters.bundle.js` (regenerados)

**Interfaces:**
- Consumes: Task 1 (SavedPlans monta Provider dentro do Boundary).
- Produces: `loadRecentSearches()` e `loadFilterPresets()` nunca lançam (retornam `[]` em JSON corrompido); bundle regenerado contém o fix.

- [ ] **Step 1: Write the failing test** — seta `localStorage.setItem('eduplan:recent-searches','{bad json')` e `('eduplan:filter-presets','undefined')`, monta `<FilterProvider>`, espera render sem throw e `recentSearches === []`.
- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest tests/context/FilterContext.corrupted-storage.test.js -v`
Expected: FAIL com `SyntaxError ... in JSON` vindo de `FilterContext`.

- [ ] **Step 3: Implement try/catch** em loaders + initializer `useReducer` (fallback `[]`), sem mudar shape do state.
- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest tests/context tests/hooks -v`
Expected: PASS.

- [ ] **Step 5: Rebuild bundle**

Run: `npm run build:filters`
Expected: `public/static/js/filters.bundle.js` + `app/static/js/filters.bundle.js` atualizados, contém `loadRecentSearches` com try/catch (grep).

- [ ] **Step 6: Commit**

```bash
git add app/static/js/context/FilterContext.jsx app/static/js/hooks/ tests/context/ public/static/js/filters.bundle.js app/static/js/filters.bundle.js
git commit -m "fix(filters): Provider resiliente a localStorage corrompido + rebuild bundle"
```

### Task 3: F3 — Vercel/API boot (H3)

**Files:**
- Modify: `api/requirements.txt` (sync com raiz: adicionar `pdfplumber,openpyxl,httpx` se faltando)
- Create: `tests/test_vercel_boot.py`
- Modify: `app/core/auth.py` (mensagem de erro acionável se `EDUPLAN_JWT_SECRET` ausente em prod — sem mudar fail-closed)
- Create/Modify: `.env.example` (documentar `EDUPLAN_JWT_SECRET`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `CORS_ORIGINS`)

**Interfaces:**
- Consumes: nada de código frontend.
- Produces: `/api/health` importa sem `ModuleNotFound`; erro de secret diz exatamente qual env setar.

- [ ] **Step 1: Write the failing test** em `tests/test_vercel_boot.py`: `monkeypatch.delenv('EDUPLAN_JWT_SECRET')` + `monkeypatch.setenv('VERCEL','1')` → `import app.web_server` deve levantar `RuntimeError` com `EDUPLAN_JWT_SECRET` na mensagem; com secret fake forte → import OK + `TestClient(app).get('/api/health')` 200.
- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_vercel_boot.py -v`
Expected: FAIL (mensagem genérica ou ModuleNotFound em `documents/export`).

- [ ] **Step 3: Implement** — sync `api/requirements.txt`, melhorar mensagem em `auth.py`, documentar envs.
- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_vercel_boot.py tests/test_auth_security.py tests/test_server.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add api/requirements.txt tests/test_vercel_boot.py app/core/auth.py .env.example
git commit -m "fix(api): boot Vercel resiliente, requirements sync, env docs"
```

### Task 4: T1 — Testes P0 frontend (segurança + api + exports + debounce)

**Files:**
- Create: `__tests__/url-validator.test.js`
- Modify: `__tests__/api.test.js` (estender)
- Create: `__tests__/exports-resolve.test.js`
- Create: `__tests__/debounce.test.js`

**Interfaces:**
- Consumes: Tasks 1-2 (base estável).
- Produces: cobertura P0 JS sem mudar código prod (salvo bug revelado por teste → novo commit fix separado).

- [ ] **Step 1: url-validator** — casos: null-byte, double-encode `%252e`, IP decimal/octal/hex, IPv6-mapped `::ffff:169.254.169.254`, `BLOCKED_PORTS`, `allowLocalhost` true/false, `safeFetch` com `body.url` malicioso. Espelhar `tests/test_url_validator.py`.
- [ ] **Step 2: api** — `fetchSkillsFromAPI` normaliza `{results}` e `{items}`, fallback `?q=`; `generateMaterial`/`refineField` shape; `exportDocx` fallback `.doc`; `EduAuth` 401 → evento `eduplan:unauthorized`.
- [ ] **Step 3: exports** — `escapeExportHtml` XSS (`<script>` escapado), `resolveComponenteDoPlano`/`linhaAuditoriaHabilidades` com plano sem `habilidades`.
- [ ] **Step 4: debounce** — `leading/trailing/cancel/flush/pending`, `TypeError` se `fn` não função, `delay<0` tratado como 0.
- [ ] **Step 5: Run**

Run: `npx jest __tests__/url-validator.test.js __tests__/api.test.js __tests__/exports-resolve.test.js __tests__/debounce.test.js -v`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add __tests__/
git commit -m "test(frontend): cobertura P0 url-validator, api, exports, debounce"
```

### Task 5: T2 — Testes P0 backend (store + plan_fields + rotas)

**Files:**
- Create: `tests/test_store.py`
- Create: `tests/test_plan_fields.py`
- Modify: `tests/test_ai_production_qa.py` ou novo `tests/test_ai_refine_material.py` (estender `refine-field`/`generate-material` 401/422)

**Interfaces:**
- Consumes: Task 3 (boot estável).
- Produces: persistência e guarda de componente cobertas; sem mudar SQL/schema.

- [ ] **Step 1: test_store** — sqlite temp: `save_job/get_job/update_job_status`, `save_plan/list_plans`, `set_cache/get_cache` com TTL expirado, `invalidate_cache`.
- [ ] **Step 2: test_plan_fields** — `derive_componente`/`resolve_serie_componente`/`audit_line_skills` espelhando `plan-normalizer.js` (casos EI/EM, `disciplinaTouched` override).
- [ ] **Step 3: rotas ai** — `refine-field` sem token → 401, com payload sem `field` → 422; `generate-material` idem.
- [ ] **Step 4: Run**

Run: `pytest tests/test_store.py tests/test_plan_fields.py tests/test_ai_production_qa.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/test_store.py tests/test_plan_fields.py tests/test_ai_refine_material.py
git commit -m "test(backend): cobertura P0 store, plan_fields, refine/material"
```

## Nota de espelhamento legado

`SavedPlans.jsx` raiz, `PageHero.jsx` etc. são cópias de `app/static/` para compat. Após Tasks 1-2, copiar arquivos alterados para `C:\...\BNCC\<Nome>.jsx` raiz e `public/static/js/...` equivalentes se os testes estruturais os referenciarem — o implementer deve checar `tests/savedplans-structural.test.js` imports antes de decidir.
