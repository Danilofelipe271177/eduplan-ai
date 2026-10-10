# Gemini Nano Obrigatório nos 5 Botões de Materiais de Apoio — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer os 5 botões de "Materiais de apoio ao professor" (Dever de casa, Mais opções, Avaliações formativas, Mais ganchos, Teste 10x5) usarem **obrigatoriamente** o Gemini Nano (Prompt API do Chrome), sem nenhum fallback para cloud/local/backend, com dica inline (sem toast) quando o modelo indisponível, e com os 3 botões de `lesson_plan` renderizando conteúdo legível no modal.

**Architecture:** `AIFactory.generateSupportMaterial()` trava a chain em `['chrome']` (`persist:false`); `handleGenerateSupportMaterial` chama **exclusivamente** esse método (sem fallback `generateMaterial`); `ChromeAIProvider.generateMaterial` ganha branch `lesson_plan` que mapeia `overview/activities/assessment` → `overview/timeline/formative_eval` (formato que o modal já renderiza); disponibilidade checkada no mount → `geminiNanoReady`/`geminiNanoMessage` → props `supportAiReady`/`supportAiMessage` desabilitam e explicam; produção (`public/static/`) sincronizada + bump de cache.

**Tech Stack:** React via `text/babel` (sem bundler), Jest + jsdom, mocks em `tests/mocks/chrome-ai.js`, FastAPI/Vercel servindo `public/`.

**Decisões validadas com o usuário (2026-10-09):**
1. Indisponibilidade → dica inline sob os botões + botões `disabled`; **sem** toast de erro no clique.
2. `material_type:'lesson_plan'` → corrigir mapeamento p/ campos do modal (não deixar JSON bruto).
3. Arquivos não relacionados no working tree (`Explorer.jsx`, `vercel.json`, `package.json`, `package-lock.json`, `api/index.py`, `LessonPlan.jsx` raiz exceto sync) **fora** deste trabalho — não commitar.

## Global Constraints

- Os 5 botões usam **somente** Gemini Nano; nunca `fetch` para `/api/ai/*`, nunca provider `cloud`/`local`, mesmo com preferência do usuário = `cloud`.
- Dica inline sem toast: quando `!supportAiReady`, mostrar mensagem sob os botões; no `catch` de geração, apenas `console.warn` (nenhum `showNotification` de erro).
- Disponibilidade avaliada no mount (+ recheck no evento `chromeai:progress`), não a cada clique.
- Não renomear `_withFallback` (nome estável, imports/testes dependem).
- Cópias byte-idênticas: `app/static/**` ⇄ `public/static/**` (runtime de produção) ⇄ raiz quando aplicável.
- Comentários e código em PT-BR (convenção do repo).
- Não commitar arquivos fora do escopo (ver Decisão 3 acima).

## Review Focus

- `fetch` nunca é chamado em nenhum cenário dos 5 botões (testes `fetch.mockClear` + asserts).
- `generateSupportMaterial` com `setProviderPreference('cloud')` ainda resolve `chrome` e **não** persiste a preferência.
- `handleGenerateSupportMaterial` não contém chamada a `factory.generateMaterial` nem `showNotification` de erro.
- Modal de `lesson_plan` recebe `overview`, `timeline[]`, `formative_eval` (não `content` vazio).
- `public/static/**` idêntico a `app/static/**` após sync (hash); `sw.js` com `CACHE_NAME` novo (bust do precache).

---

### Task 1: Baseline de testes (Integrador)

- [ ] Rodar `npx jest --verbose` e registrar falhas pré-existentes do WIP no ledger
- [ ] Separar falhas causadas pelo WIP (a corrigir) de falhas pré-existentes/rostas (a registrar)

---

### Task 2: Core AI — chain forçada (`ai-factory.js`)

**Files:** `app/static/js/services/ai-factory.js` (já contém `generateSupportMaterial` — verificar, ajustar se necessário)

**Interfaces:**
- Produz: `generateSupportMaterial(params)` → `_withFallback('generateMaterial', params, { chainNames: ['chrome'], persist: false })`
- Chain `['chrome']` com Nano ausente → `_resolveProviders` retorna `[]` → erro "Nenhum provedor de IA disponível" (lança; não tenta cloud/local)

- [ ] Confirmar que `_resolveProviders(names)` usa `names` quando fornecido (ignora `_providerPreference`)
- [ ] Confirmar que `_finishProviderChoice(..., {persist:false})` não grava `eduplan_ai_settings`
- [ ] Confirmar `DECISION_CHAINS.auto === ['chrome']` e `.chrome === ['chrome']`
- [ ] `node --check` não se aplica (ESM) — validar via `npx jest __tests__/gemini-nano-buttons.test.js`
- [ ] Commit: `feat(ai): generateSupportMaterial força chain chrome sem fallback`

---

### Task 3: Provider — mapeamento `lesson_plan` (`chrome-ai-provider.js`)

**Files:** `app/static/js/services/chrome-ai-provider.js` (método `generateMaterial`, após branch `summary`)

**Interfaces:**
- Consome: `LESSON_PLAN_SCHEMA` (já importado) → `{ title, overview, activities:[{titulo, visao_geral, descricao, diferenciacao}], assessment:{tarefa, resposta_exemplar}, durationMinutes, methodology }`
- Produz (formato que `app.jsx:1910-1921` renderiza):

```js
if (materialType === 'lesson_plan') {
  const activities = parsed.activities || [];
  return {
    status: 'success',
    type: 'lesson_plan',
    title: parsed.title || `${theme} — Complemento`,
    overview: parsed.overview || '',
    objective: (Array.isArray(parsed.objectives) && parsed.objectives[0] && parsed.objectives[0].descricao) || '',
    timeline: activities.map((a, i) => ({
      etapa: a.titulo || `Etapa ${i + 1}`,
      descricao: [a.visao_geral, a.descricao, a.diferenciacao].filter(Boolean).join(' — '),
    })),
    formative_eval: (parsed.assessment && (parsed.assessment.tarefa || '')) || '',
    ai_engine: CHROME_AI_ENGINE,
  };
}
```

- [ ] Inserir a branch `lesson_plan` antes do `return` genérico final
- [ ] Manter branches `exercises`/`summary` e o fallback genérico intactos
- [ ] Commit: `feat(chrome-ai): mapeamento lesson_plan para campos do modal de apoio`

---

### Task 4: App/UI — props, sem toast, sem fallback (`app.jsx` + `LessonPlan.jsx`)

**Files:** `app/static/app.jsx`, `app/static/js/views/LessonPlan.jsx`

**Interfaces:**
- Consome: `generateSupportMaterial` (Task 2), dica existente em `LessonPlan.jsx:440-444`

- [ ] **4.1** Passar `supportAiMessage={geminiNanoMessage}` no render de `<window.LessonPlan>` (~linha 1712)
- [ ] **4.2** No `catch` de `handleGenerateSupportMaterial` (~linha 1508): remover `showNotification('Não foi possível gerar o material agora...')`; manter `console.warn`
- [ ] **4.3** Trocar o fallback `await factory.generateMaterial(payload)` por chamada exclusiva:

```js
if (!factory || typeof factory.generateSupportMaterial !== 'function') {
  console.warn('[support-material] factory Gemini Nano indisponível.');
  return;
}
const data = await factory.generateSupportMaterial(payload);
```

- [ ] **4.4** Confirmar `LessonPlan.jsx`: assinatura com `supportAiReady, supportAiMessage`; `disabled={!supportAiReady || supportLoadingId === b.id}`; bloco de dica `{!supportAiReady && supportAiMessage && (...)}`
- [ ] Commit: `feat(ui): 5 botões exclusivos Gemini Nano com dica inline sem toast`

---

### Task 5: Testes (QA)

**Files:** `__tests__/gemini-nano-buttons.test.js`, `__tests__/chrome-ai-provider.test.js`, `__tests__/gemini-nano-buttons-structural.test.js`

- [ ] **5.1** `gemini-nano-buttons.test.js` — adicionar: `handleGenerateSupportMaterial`/caminho de materiais não gera notificação de erro (fonte não contém a string do toast); `generateSupportMaterial` é o único método usado pelo handler (fonte não contém `factory.generateMaterial`)
- [ ] **5.2** `chrome-ai-provider.test.js` — teste: `generateMaterial({material_type:'lesson_plan'})` retorna `status:'success'`, `overview` string, `timeline` array com `etapa`/`descricao`, `formative_eval` string, `ai_engine:'Gemini Nano (Local)'`
- [ ] **5.3** `gemini-nano-buttons-structural.test.js` — adicionar: `app.jsx` contém `supportAiMessage={geminiNanoMessage}`; `app.jsx` não contém `showNotification('Não foi possível gerar o material agora`
- [ ] **5.4** `npx jest --verbose` completo — todos PASS (falhas pré-existentes registradas na Task 1 permanecem documentadas, não bloqueiam)
- [ ] Commit: `test(gemini-nano): cobertura dos 5 botões exclusivos + mapeamento lesson_plan`

---

### Task 6: Sync de cópias + bump de cache (Integrador)

- [ ] Copiar para `public/static/` (byte-idêntico, conferir hash):
  - `app/static/app.jsx` → `public/static/app.jsx`
  - `app/static/js/views/LessonPlan.jsx` → `public/static/js/views/LessonPlan.jsx`
  - `app/static/js/services/ai-factory.js` → `public/static/js/services/ai-factory.js`
  - `app/static/js/services/chrome-ai-provider.js` → `public/static/js/services/chrome-ai-provider.js`
  - `app/static/js/schemas/pedagogical-schemas.js` → `public/static/js/schemas/pedagogical-schemas.js`
- [ ] Sincronizar `LessonPlan.jsx` da raiz com `app/static/js/views/LessonPlan.jsx` (byte-idêntico)
- [ ] Bump versões em `app/static/index.html`: `LessonPlan.jsx?v=6.0` → `v=7.0`; `app.jsx?v=6.4` → `v=7.0` (`public/index.html` já está v7.0)
- [ ] Bump `CACHE_NAME` `docenteia-pwa-v1.9.0` → `docenteia-pwa-v1.9.1` em `public/sw.js` E `app/static/sw.js`
- [ ] Commit: `chore: sincroniza public/ + bump cache v1.9.1 para Gemini Nano nos materiais de apoio`

---

### Task 7: Verificação final + review (Integrador)

- [ ] `npx jest --verbose` — suite completa
- [ ] `git status` — nenhum arquivo fora do escopo stageado (Decisão 3)
- [ ] Diff final revisado; ledger de rulings consolidado

---

## Equipe de subagentes

| Subagente | Responsabilidade | Tasks |
|-----------|-----------------|-------|
| **Agente A — Core AI** | Chain forçada `['chrome']`, sem vazamento cloud | Task 2 |
| **Agente B — Provider** | Mapeamento `lesson_plan` → campos do modal | Task 3 |
| **Agente C — App/UI** | Props, sem toast, sem fallback `generateMaterial` | Task 4 |
| **Agente D — QA** | Cobertura de testes + suite completa | Task 5 |
| **Integrador** | Baseline, sync de cópias, bumps, commits, review final | Tasks 1, 6, 7 |

Sequencial (uma task por vez, review entre elas) — interfaces travadas neste plano.
