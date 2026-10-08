# Botões Exclusivos Gemini Nano (Chrome) — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer os 5 botões de materiais de apoio ao professor (Dever de casa, Mais opções, Avaliações formativas, Mais ganchos, Teste 10x5) funcionarem exclusivamente via Gemini Nano (Prompt API do Chrome), sem nenhum fallback (cloud/local/backend), falhando silenciosamente quando o modelo não estiver disponível.

**Architecture:** A cadeia de providers do `AIFactory` é reduzida a `['chrome']` para as preferências `auto` e `chrome`; o handler `handleGenerateSupportMaterial` perde o fallback para `/api/ai/generate-material`; uma verificação única de disponibilidade (via `ChromeAI.detectCapabilities`) roda no mount do app e alimenta uma prop `supportAiReady` que desabilita os 5 botões silenciosamente.

**Tech Stack:** React (window-based, sem bundler de módulos no runtime), Jest + jsdom, AIFactory com chain de providers.

**Spec:** `docs/superpowers/specs/` (decisões de requisito validadas com o usuário em 2026-10-08).

## Global Constraints

- Provedor padrão global: `chrome` (Gemini Nano). Nenhum fallback para cloud, local ou backend.
- Falha silenciosa: botões ficam `disabled` quando Gemini Nano indisponível; sem toast de erro, sem modal de erro.
- Verificação de disponibilidade: UMA única vez no carregamento do app (mount), não a cada clique.
- Idioma do código e comentários: PT-BR (convenção existente).
- Não renomear `_withFallback` (nome enganoso, mas estável; imports/testes dependem dele).

## Review Focus

- Gemini Nano indisponível + clique nos botões → nada acontece (disabled), sem chamada de rede. Teste: botões `disabled` quando `supportAiReady=false`.
- Gemini Nano disponível, mas geração falha (erro de sessão) → sem fallback para backend; `fetch` nunca é chamado. Teste: `fetch` não é chamado quando factory rejeita.
- Preferência salva `auto` no localStorage → ainda resolve apenas `chrome` (chain de 1). Teste: `DECISION_CHAINS.auto` tem tamanho 1.
- `checkAvailability` com chain vazia → retorna objeto `{available:'no', supported:false}` sem lançar.

---

### Task 1: Cadeia de providers chrome-only (`ai-factory.js`)

**Files:**
- Modify: `app/static/js/services/ai-factory.js:59-64` (DECISION_CHAINS)
- Modify: `app/static/js/services/ai-factory.js:1-3` (comentário de cabeçalho)

**Interfaces:**
- Produz: `DECISION_CHAINS = { auto: ['chrome'], chrome: ['chrome'], local: [LOCAL, CLOUD], cloud: [CLOUD] }`
- `_withFallback` itera a chain; com 1 elemento, falha lança `chrome falhou em todos os provedores — chrome: <erro>`.

- [ ] **Step 1: Alterar DECISION_CHAINS**

```js
const DECISION_CHAINS = {
  auto: ['chrome'],
  chrome: ['chrome'],
  local: [AIProviderName.LOCAL, AIProviderName.CLOUD],
  cloud: [AIProviderName.CLOUD],
};
```

- [ ] **Step 2: Atualizar comentário de cabeçalho** (linhas 1-3) para refletir: "Cadeia de providers de IA: chrome (Gemini Nano) — único provedor, sem fallback. local/cloud permanecem disponíveis apenas via preferência explícita do usuário."

- [ ] **Step 3: Verificar sintaxe**

Run: `node --check app/static/js/services/ai-factory.js` (o arquivo é ESM com import; se falhar, usar `npx jest __tests__/ai-factory.test.js --silent` apenas para checar carga do módulo)

- [ ] **Step 4: Commit**

```bash
git add app/static/js/services/ai-factory.js
git commit -m "feat(ai): cadeia chrome-only sem fallback para auto/chrome"
```

---

### Task 2: Configuração global + handler sem fallback (`app.jsx`)

**Files:**
- Modify: `app/static/app.jsx:9-14` (normalizeAiProvider)
- Modify: `app/static/app.jsx:1337-1341` (estado supportLoadingId — adicionar geminiNanoReady)
- Modify: `app/static/app.jsx:1384-1421` (handleGenerateSupportMaterial)
- Modify: `app/static/app.jsx:1610-1619` (render de LessonPlan — nova prop)

**Interfaces:**
- Consome: `DECISION_CHAINS` da Task 1 (chain chrome-only).
- Produz: estado `geminiNanoReady` (booleano), prop `supportAiReady` passada a `window.LessonPlan`.

- [ ] **Step 1: normalizeAiProvider retorna 'chrome' por padrão**

```js
const normalizeAiProvider = (value) => {
  const raw = (value || '').toString().trim().toLowerCase();
  if (AI_PROVIDERS.indexOf(raw) !== -1) return raw;
  if (raw === 'ollama') return 'local';
  return 'chrome';
};
```

- [ ] **Step 2: Estado + verificação única no mount**

Ao lado de `const [supportLoadingId, setSupportLoadingId] = useState(null);` (linha 1338), adicionar:

```js
const [geminiNanoReady, setGeminiNanoReady] = useState(false);

useEffect(() => {
  let cancelled = false;
  (async () => {
    try {
      const chrome = typeof window !== 'undefined' ? window.ChromeAI : null;
      if (chrome && typeof chrome.detectCapabilities === 'function') {
        const caps = await chrome.detectCapabilities();
        if (!cancelled) {
          setGeminiNanoReady(
            !!(caps && caps.supported && caps.prompt && caps.prompt.availability === 'available')
          );
        }
      } else if (typeof window !== 'undefined' && typeof window.checkChromeAICapabilities === 'function') {
        const caps = await window.checkChromeAICapabilities();
        if (!cancelled) {
          setGeminiNanoReady(!!(caps && caps.supported && caps.available === 'readily'));
        }
      }
    } catch (err) {
      if (!cancelled) setGeminiNanoReady(false);
    }
  })();
  return () => { cancelled = true; };
}, []);
```

- [ ] **Step 3: handleGenerateSupportMaterial sem fallback backend**

Substituir o corpo da função (linhas 1384-1421) por:

```js
const handleGenerateSupportMaterial = async (presetId, planOverride) => {
  const preset = SUPPORT_PRESETS[presetId];
  if (!preset) return;
  const plan = planOverride || activePlanView;
  if (!plan) { showNotification('Gere um plano antes de criar materiais de apoio.'); return; }
  setSupportLoadingId(presetId);
  setSupportPreset({ id: presetId, ...preset });
  try {
    const payload = buildSupportPayload(presetId, plan);
    const factory = await getEduPlanFactory();
    if (!factory || typeof factory.generateMaterial !== 'function') {
      console.warn('[support-material] factory Gemini Nano indisponível.');
      return;
    }
    const data = await factory.generateMaterial(payload);
    setSupportMaterial(data);
    setIsSupportOpen(true);
    showNotification(`Material "${preset.label}" gerado via ${data.ai_engine || 'Gemini Nano'}!`);
  } catch (err) {
    // Falha silenciosa: Gemini Nano é o único provedor; sem fallback para backend.
    console.warn('[support-material] Gemini Nano indisponível ou falhou:', err);
  } finally {
    setSupportLoadingId(null);
  }
};
```

- [ ] **Step 4: Passar supportAiReady ao LessonPlan**

Na renderização (linha 1617), adicionar a prop:

```jsx
onGenerateSupportMaterial={handleGenerateSupportMaterial} supportLoadingId={supportLoadingId}
supportAiReady={geminiNanoReady}
```

- [ ] **Step 5: Commit**

```bash
git add app/static/app.jsx
git commit -m "feat(ai): provider global chrome + gerador de materiais sem fallback backend"
```

---

### Task 3: Botões desabilitados silenciosamente (`LessonPlan.jsx`)

**Files:**
- Modify: `app/static/js/views/LessonPlan.jsx:1-6` (assinatura — nova prop)
- Modify: `app/static/js/views/LessonPlan.jsx:419-439` (seção dos 5 botões)

**Interfaces:**
- Consome: prop `supportAiReady` (booleano) da Task 2.

- [ ] **Step 1: Adicionar supportAiReady à assinatura**

```jsx
window.LessonPlan = function LessonPlan({
  setCurrentView, activePlanView, normalizePlanData, allLocalSkills,
  exportStudentWorksheetDocx, exportTeacherGuideDocx, exportPlanToA4PDF,
  exportPlanToDocx, handleOpenEditPlan,
  onGenerateSupportMaterial, supportLoadingId, supportAiReady
}) {
```

- [ ] **Step 2: Desabilitar os 5 botões quando !supportAiReady**

No `onClick`/`disabled` do botão (linha ~431), trocar:

```jsx
disabled={supportLoadingId === b.id}
```

por:

```jsx
disabled={!supportAiReady || supportLoadingId === b.id}
```

Sem outras mudanças visuais ou mensagens (falha silenciosa).

- [ ] **Step 3: Commit**

```bash
git add app/static/js/views/LessonPlan.jsx
git commit -m "feat(ui): botões de materiais de apoio desabilitados sem Gemini Nano"
```

---

### Task 4: Testes de não-fallback e estado desabilitado

**Files:**
- Modify: `__tests__/ai-factory.test.js` (atualizar testes que assumem fallback)
- Create: `__tests__/gemini-nano-exclusive.test.js` (cobertura nova)

**Interfaces:**
- Consome: cadeia chrome-only (Task 1), handler sem fallback (Task 2), prop supportAiReady (Task 3).

- [ ] **Step 1: Atualizar testes existentes em `__tests__/ai-factory.test.js`**

Testes que assumem fallback e devem ser atualizados para a nova realidade (chain de 1 elemento):

- `prompt unavailable cai para o próximo provider da cadeia` (linha 124) → agora `getProvider()` **rejeita** com /Nenhum provedor de IA disponível/.
- `sem nenhum provider local disponível não lança exceção` (linha 165) → `checkAvailability()` retorna `{available:'no', status:'unavailable', supported:false, message:'Nenhum provedor de IA disponível neste ambiente.'}`; `fetch` **não** é chamado; `caps.provider` é `undefined`.
- `fallback pedagógico local (último recurso)` (linhas 181-218) → `generateObjectives`/`refineField` agora **rejeitam**.
- `quando todos os providers falham` (linhas 220-240) → mensagem de erro contém `/chrome/` (não `/cloud/`).
- `preferência chrome com fallback` (linha 263) → `getProvider()` **rejeita**.

- [ ] **Step 2: Criar `__tests__/gemini-nano-exclusive.test.js`**

Cobertura nova (usando os mocks existentes de `tests/mocks/chrome-ai.js`):

```js
// 1. DECISION_CHAINS.auto e .chrome têm exatamente 1 elemento ('chrome')
// 2. getProvider() resolve ChromeAIProvider quando prompt disponível
// 3. getProvider() rejeita quando prompt unavailable (sem tentar cloud/local)
// 4. generateMaterial rejeita e fetch (backend) nunca é chamado quando Gemini Nano indisponível
// 5. decisionHistory nunca contém 'cloud' nem 'local' quando preferência é 'chrome'/'auto'
```

- [ ] **Step 3: Rodar a suite completa**

Run: `npx jest --verbose`
Expected: todos os testes PASS (incluindo os atualizados).

- [ ] **Step 4: Commit**

```bash
git add __tests__/ai-factory.test.js __tests__/gemini-nano-exclusive.test.js
git commit -m "test(ai): cobertura de cadeia chrome-only sem fallback"
```

---

## Equipe de subagentes

| Subagente | Responsabilidade | Arquivos |
|-----------|-----------------|----------|
| **Agent A — Core AI** | Cadeia chrome-only no factory | `ai-factory.js` (Task 1) |
| **Agent B — App State** | provider global, verificação única, handler sem fallback | `app.jsx` (Task 2) |
| **Agent C — UI Buttons** | Botões desabilitados silenciosamente | `LessonPlan.jsx` (Task 3) |
| **Agent D — QA/Tests** | Atualizar e criar testes, rodar suite | `__tests__/` (Task 4) |

Dependências: A, B e C são independentes por arquivo (interfaces travadas neste plano); D executa após A+B+C e valida tudo.
