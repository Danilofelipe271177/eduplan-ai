# Plano: Implantação e Teste da Prompt API (Gemini Nano)

Aprovado em 27/09/2026. Escopo: **completo** (produção + correções), **consolidar** `chrome-ai.js` como fonte de verdade, **remover** arquivos zumbis da raiz.

## Estado base (verificado)

- Modelo já presente: `OptGuideOnDeviceModel/2025.8.8.1141/weights.bin` ≈ 4,0 GB.
- `_qa_screenshots/reports/gemini-nano-download.json`: `availability=available`, offline prompt 157 ms, persistência após relaunch OK, `mostraProgresso: false` (bug), 0 erros.
- `_qa_screenshots/reports/gemini-preflight.json`: Chrome 154.0.8037.58, `languageModel: true`, ação `download` (RAM 15,8 GB < 16 GB; disco 16,5 GB < 22 GB → perfil de teste dedicado).
- Jest: 142 testes verdes.

## Equipe de subagentes

| # | Agente | Papel | Onda |
|---|--------|-------|------|
| A | `prod-wiring` | Ligar factory no entry de produção (Vercel `public/`) | 1 |
| B | `ui-settings` | Corrigir `AiSettingsModal` (provider, progresso, hardware) | 1 |
| C | `consolidation` | Consolidar Prompt API em `chrome-ai.js` + limpar zumbis | 2 |
| D | `test-engineer` | Ampliar cobertura Jest | 3 |
| E | `qa-runner` | Revalidação real (preflight, download, offline, UI) | 4 |
| F | `docs-reporter` | Relatório final de evidências | 5 |

## Onda 1 — Implantação e correções (A + B paralelos) ✅ CONCLUÍDA

### A: `prod-wiring` ✅
1. `public/static/index.html:258` — adicionado `<script type="module" src="./static/js/services/ai-bootstrap.js?v=7.0">`.
2. `public/static/app.jsx:683-767` — helpers `getEduPlanFactory()`, `refreshChromeAiStatus()`, `runChromeAiTest()` usando `window.__EduPlanAI__` com fallback backend.
3. `src/main.jsx:35,64-67` — entry Vite já importava `ai-bootstrap.js`.

### B: `ui-settings` ✅
1. `AiSettingsModal.jsx:96-98,157-158` — `normalizeProvider` exportada como função pura; respeita preferência salva (não força `'auto'`).
2. `AiSettingsModal.jsx:76-87` — listener de progresso anexado **antes** do `checkAvailability`; monotonicidade garantida.
3. `AiSettingsModal.jsx:307` — placeholder `~4,0 GB` (modelo) / `~22 GB` (disco) alinhado com `local-ai.js:70`.
4. `ai-factory.js:32` — `DECISION_META.local` corrigido; `ai-provider.js:79-83` — enum `AIProviderName.CHROME` adicionado; `ai-factory.js:276-280` — telemetria incrementa só o provider escolhido.
5. `app/static/js/components/` ≡ `public/static/js/components/` sincronizados.

## Onda 2 — Consolidação (C) ✅ CONCLUÍDA

1. `local-ai.js` — apenas fallback pedagógico determinístico (`modelAvailable: false`, sem `LanguageModel`).
2. `ai-factory.js:23-28` — cadeia `auto`/`chrome = ['chrome','cloud','local']` consolidada; `_instantiate` e telemetria ajustados.
3. Removidos 5 zumbis da raiz: `chrome-ai.js`, `AiSettingsModal.jsx`, `NovoPlano.jsx`, `SecondBrain.jsx`, `static/app.jsx`; `app/` ≡ `public/` sincronizados (58/58 idênticos).
4. `HardwareCheck.jsx`, `ModelDownloadBanner.jsx` — deletes staged.

## Onda 3 — Testes (D) ✅ CONCLUÍDA

- Novas suites: `local-ai.test.js` (23), `cloud-ai.test.js` (24), `ai-settings-provider.test.js` (7), `ai-bootstrap.test.js` (+4).
- `npm test` → **15 suites / 208 testes PASS**; `npx jest --coverage` → services 51.65% stmts; `pytest` subset rápido → 72 passed.

## Onda 4 — QA real (E) ✅ CONCLUÍDA

```powershell
node _qa_screenshots/qa_gemini_preflight.js
$env:GEMINI_PROFILE_DIR='C:\Users\danil\AppData\Local\Temp\gemini-qa-profile'
node _qa_screenshots/qa_gemini_nano_download.js
node _qa_screenshots/qa_gemini_ui_progress.js
```

**6/6 critérios PASS:** `available`; offline prompt **133 ms**; persistência pós-relaunch; modal OK; **progresso de download corrigido** (barramento `chromeai:progress`/`ChromeAI.onProgress`, download real 255 s, 91 amostras 0%→90%, `mostraProgresso=true`); 0 erros. Relatórios regravados em `_qa_screenshots/reports/`.

## Onda 5 — Documentação (F) ✅ CONCLUÍDA

- `RELATORIO_PROMPT_API.md` escrito na raiz (arquitetura, hardware real, comandos, evidências, cobertura, pendências).
- Verificação final: `npx jest` (15/208 ✅), `npx jest --coverage` (✅), `pytest` subset rápido (72 passed ✅).
- Cabeçalho do plano atualizado com resultado de cada onda.

## Riscos

- QA exige Chrome real + perfil dedicado (fora do CI).
- Deploy Vercel só verificável pós-deploy (validação local via `app/static/index.html` + harness).
- Cópias `app/` ≡ `public/` precisam ser sincronizadas a cada edição.
