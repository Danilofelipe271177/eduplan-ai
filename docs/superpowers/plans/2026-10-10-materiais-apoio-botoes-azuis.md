# Redesign dos 5 botões "Materiais de apoio ao professor" — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Os 5 botões de "Materiais de apoio ao professor" passam a uma única linha, na cor azul (`blue-600`), cantos retos e colados (sem gap), com divisor branco de 1px.

**Architecture:** Mudança puramente de `className` num único componente JSX (`LessonPlan.jsx`), espelhado na cópia byte-idêntica usada em produção (`public/`). **Zero regeneração de CSS**: todas as classes necessárias já existem no `tailwind.css` compilado e funcionam no CDN do `public/index.html`.

**Tech Stack:** React (Babel in-browser), Tailwind v3 compilado + CDN, Jest (testes estruturais).

**Spec:** Decisões confirmadas pelo usuário: azul `bg-blue-600`/`hover:bg-blue-700` com texto branco; divisor `border-r border-white/20` + `last:border-0`; telas estreitas com rolagem horizontal (`overflow-x-auto`).

## Global Constraints

- **Não alterar** a lógica: `disabled={!supportAiReady || supportLoadingId === b.id}`, `onClick`, `title`, array dos 5 ids (`dever_casa`, `mais_opcoes`, `avaliacoes_formativas`, `ganchos`, `teste_10x5`) — exigidos por `__tests__/gemini-nano-buttons-structural.test.js:18-28`.
- **Apenas classes já presentes** em `app/static/css/tailwind.css` (verificado: `flex-nowrap`, `flex-1`, `overflow-x-auto`, `rounded-none`, `bg-blue-600`, `hover:bg-blue-700`, `text-white`, `border-r`, `border-white/20`, `last:border-0`, `justify-center`, `whitespace-nowrap`, `focus-visible:ring-*`, `disabled:opacity-60`).
- `app/static/js/views/LessonPlan.jsx` e `public/static/js/views/LessonPlan.jsx` devem ficar **byte-idênticos** (estão hoje).
- Sem commits (não solicitados) — mudanças ficam na working tree.

## Review Focus

1. **Teste estrutural** falha se mexer no `disabled=` → passo de verificação roda o arquivo de teste logo após a edição.
2. **Classe nova ausente do CSS compilado** → QA confere cada classe nova por grep no `tailwind.css`.
3. **Cópia `public/` dessincronizada** (produção Vercel usa a cópia `public/`) → QA compara hashes SHA256 das 2 cópias.
4. **Contraste/acesse**: branco sobre `blue-600` = 5,27:1 (AA ✓); manter `min-h-[44px]` (alvo de toque) e adicionar anel de foco `focus-visible`.
5. **Overflow em telas estreitas**: `flex-nowrap` + `overflow-x-auto` garante 1 linha com rolagem; QA valida que não há `flex-wrap` restante no container.

---

### Equipe de subagentes

| Agente | Papel |
|---|---|
| **A1 — Designer UI (implementer)** | Aplica as 3 edições de classe e espelha o arquivo para `public/` |
| **A2 — Revisor UI/UX** | Confere diff contra a spec (linha única/azul/reto/colado), contraste, foco, alvo de toque, dark mode |
| **A3 — QA Verificador** | Roda Jest completo, hashes das cópias e grep das classes no CSS compilado |

---

### Task 1: Restilizar os botões (A1 — Designer UI)

**Files:**
- Modify: `app/static/js/views/LessonPlan.jsx:419` (container), `:433` (className do botão), `:435` (ícone)
- Copy → `public/static/js/views/LessonPlan.jsx`

**Interfaces:**
- Consome: props `supportAiReady`, `supportLoadingId`, `onGenerateSupportMaterial` (inalteradas)
- Produz: markup que mantém os 5 ids e o `disabled` exatos (contrato do teste estrutural)

- [ ] **Step 1: Editar container (linha 419)**
  De `className="flex flex-wrap gap-2"` para:
  ```jsx
  <div className="flex flex-nowrap w-full overflow-x-auto">
  ```
- [ ] **Step 2: Editar className do botão (linha 433)**
  De `px-3.5 py-2 rounded-full border border-border bg-background hover:bg-accent text-foreground ...` para:
  ```jsx
  className="flex-1 px-3.5 py-2 rounded-none bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer min-h-[44px] border-r border-white/20 last:border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
  ```
- [ ] **Step 3: Ícone branco (linha 435)** — trocar `text-primary` por `text-white` no span do ícone (spinner e ícone):
  ```jsx
  className={'material-symbols-outlined text-[16px] text-white' + (supportLoadingId === b.id ? ' animate-spin' : '')}
  ```
- [ ] **Step 4: Espelhar para produção**
  Copiar `app/static/js/views/LessonPlan.jsx` → `public/static/js/views/LessonPlan.jsx`
- [ ] **Step 5: Teste estrutural verde**
  Run: `npx jest __tests__/gemini-nano-buttons-structural.test.js --verbose` → **PASS** (todos os 12 testes)

### Task 2: Review de UI/UX (A2 — Revisor)

**Files:** diff de `app/static/js/views/LessonPlan.jsx` e `public/static/js/views/LessonPlan.jsx`

- [ ] **Step 1:** Conferir os 5 critérios da spec no diff: `flex-nowrap` (1 linha), `bg-blue-600` (azul), `rounded-none` (bordas retas), container sem `gap` + `flex-1` (colados), `border-r border-white/20 last:border-0` (divisor 1px).
- [ ] **Step 2:** Acessibilidade: contraste branco/`blue-600` ≥ 4,5:1; `min-h-[44px]` preservado; anel `focus-visible` adicionado; `disabled:opacity-60` preservado; nada quebrado em `.dark`.
- [ ] **Step 3:** Regressão de lógica: `disabled={!supportAiReady || supportLoadingId === b.id}`, `onClick`, `title` e os 5 ids intactos.

### Task 3: QA de verificação (A3 — QA)

- [ ] **Step 1:** Suite completa: `npm test` → **PASS** sem regressão.
- [ ] **Step 2:** Hashes: `(Get-FileHash app\...\LessonPlan.jsx).Hash` == `(Get-FileHash public\...\LessonPlan.jsx).Hash`.
- [ ] **Step 3:** Cada classe nova (`flex-nowrap`, `overflow-x-auto`, `bg-blue-600`, `hover:bg-blue-700`, `border-white/20`, `last:border-0`, `rounded-none`) grep-ada em `app/static/css/tailwind.css` → todas presentes (sem regenerar CSS, sem tocar no Service Worker).
