# RELATÓRIO QA CONSOLIDADO — EduPlan AI (A10 QA Lead Consolidator)

**Data:** 2026-09-17 (UTC) | **Workspace:** `C:\Users\danil\OneDrive\Área de Trabalho\BNCC`
**Escopo:** Consolidação dos workers A01–A09 + verificação independente A10. Nenhum código-fonte foi editado.

## 1. Verificação independente A10

Comandos executados nesta sessão:

1. `python -m pytest tests/test_server.py tests/test_text_utils.py tests/test_rate_limiter_unit.py -q`
   - **Resultado apurado: 72 passed in 0.41s** (sem falhas/erros).
2. `npx jest --listTests`
   - **6 arquivos listados:**
     - `__tests__/indexeddb.test.js`
     - `__tests__/plan-normalizer.test.js`
     - `__tests__/api.test.js`
     - `__tests__/json-parser.test.js`
     - `__tests__/semantic-search.test.js`
     - `__tests__/formatters.test.js`
3. Checagem adicional: `python -m pytest --collect-only -q` → **307 tests collected in 0.72s**.

Interpretação: o subconjunto rápido está verde; o total coletado (307) é consistente com a soma dos workers (~300+). Não foi executado o pytest full nesta passada para evitar os 2 hangs conhecidos do A04 (`generate-lesson-plan` / fallback IA 300s).

## 2. Resumo executivo

O sistema está funcional no happy-path (BNCC lookup, auth, export DOCX, frontend jest verde), mas há **divergências de dados, fail-opens de segurança e hangs de IA** que impedem release em produção. Prioridade é corrigir P0 de segurança (SSRF octal/hex, null-byte, DNS fail-open, auth fail-open) e P0 de confiabilidade (hang 300s sem short-circuit, SPA fallback 404, xlsx sem parser). Estimativa: ~40 bugs únicos (10 P0/P1 críticos + ~30 P2/P3). Cobertura boa em unit, fraca em E2E/offline/timeout/concorrência.

## 3. Tabela de status por área (A01–A09)

| Área | Foco | Veredito worker | Métrica apurada | Obs. A10 |
|------|------|-----------------|-----------------|----------|
| A01 BNCC/Data contract | `bncc_lookup/buscar/listar/mapa/estatisticas` PASS | PASS c/ 3 bugs | **12 passed** | Divergência de contagem 1739 vs 1772 confirma drift de fonte; paridade route vs MCP quebrada |
| A02 AI Engine/Ollama | `ai_status` PASS, `test_connection` FAIL | FAIL parcial | — (hang 300s) | Provider `ollama vs auto` + kwargs cloud descartadas + sem short-circuit = causa raiz dos hangs |
| A03 Auth/SSRF/Security | auth + url_validator + ssrf | PASS c/ ressalvas | **23 + 52 + 44 passed** (119); script bypass 17 BLOCKED / 6 PASSED | 6 bypasses ALLOW provam fail-open real; script fora do pytest é gap de CI |
| A04 RAG/Upload/Chunk | TTLDict/pdf/chunk | PASS c/ 2 hangs | **60 passed + 2 hang** (`generate-lesson-plan`) | xlsx/RAG/PDF-corrompido são P1 de integridade pedagógica |
| A05 Export/Rubricas | export+rubric+prerequisites | PASS lento | **10 passed** (8 export + rubric 79.6s + 2 prerequisites); DOCX 38KB PT-BR OK | 80s/chamada inviabiliza UX; rubrica descarta shapes reais |
| A06 Frontend Jest | jest unit | PASS | **54 passed jest** (54/54) | Verde mas cobertura 0% por eval + asserts fracos = falso-positivo |
| A07 Frontend Offline/IndexedDB | api/indexeddb/semantic | PASS c/ 13 bugs | **27 passed** | Maior densidade de bugs: sem auth/retry/timeout/offline, `putBulk` sem await, `window.window` |
| A08 Circuit breaker/Rate limit | resiliência | PASS | **108 passed** | `get_status` com efeito colateral + sem Lock + thundering herd = não thread/multi-worker safe |
| A09 Routes/E2E/Deploy | server+routes/health | PASS parcial | **41 passed**; health 200 total 1772 | SPA `/explorer` 404 + ps1 desatualizado + E2E trava sem Ollama + screenshots vazios |

Totais pytest apurados (conforme brief): A01 12, A03 119 (23+52+44), A04 60+2 hang, A05 10, A06 54 jest, A08 108, A09 41. Verificação A10: 72 passed no subset + 307 collected + 6 jest files.

## 4. Top 10 bugs P0/P1 (arquivo:linha + evidência)

| # | Sev | Título | Local | Evidência |
|---|-----|--------|-------|-----------|
| 1 | P0 | SSRF bypass octal/hex per-octeto ALLOW | `app/core/url_validator.py:91-151` | Script A03: 6/23 PASSED (ALLOW) em payloads `0x7f.0.0.1`, `0177.0.0.1`, misto; esperado BLOCKED |
| 2 | P0 | Provider fallback IA não short-circuit → hang 300s | `app/services/ai_engine.py:397` (`_execute_universal_ai`), `app/api/ai.py:123` | A02/A04: `generate-lesson-plan` trava 300s; `test_connection` FAIL `ollama vs auto`; kwargs cloud descartadas |
| 3 | P0 | Auth fail-open (falha libera acesso) | `app/*auth*` (cf. A03 BUG-P2-01 elevado a P0 por impacto) | A03 classifica P2, mas fail-open = bypass total; reclassificado P0 até prova de fail-closed |
| 4 | P0 | DNS fail-open `gaierror→ALLOWED` | `app/core/*ssrf*/dns*` (A08) | A08: exceção DNS retorna ALLOWED em vez de DENY; permite DNS-rebinding |
| 5 | P1 | `_ano_match` `69==69 False` (faixa 6–9 não casa ano 6/9) | `bncc_mcp/server.py:194` (def `_ano_match`; uso `:221`) | A01 BUG-01: `test_server.py:28-29` cobre mas lógica de faixa falha em borda |
| 6 | P1 | Paridade route vs MCP 38 vs 34 + contagem 1772 vs 1739/1739 vs 1772 | `bncc_mcp/curriculum.py:49`, `app/api/*bncc*`, health | A01 BUG-02/03 + A09: health 200 total 1772 vs contador 1739 = duas fontes de verdade |
| 7 | P1 | Null-byte strip vs reject | `app/core/url_validator.py` (sanitize) | A03 BUG-P1-02: `strip` mascara ataque `%00`; correto é reject |
| 8 | P1 | xlsx sem parser → lixo 16k chars no RAG | `app/services/*rag*/*upload*` (loader xlsx) | A04: `diretrizes-habilidades-rn.xlsx` ingerido como texto garbage; corrompe chunk/busca |
| 9 | P1 | RAG `max_chars` 300→1059 (estouro de chunk) | `app/services/*chunk*` | A04: chunk excede 3.5x o limite; degrada retrieval + custo LLM |
| 10 | P1 | SPA fallback ausente `/explorer` 404 + E2E trava sem Ollama | `vercel.json`, `api/index.py`, `test-integration.ps1` | A09: rota SPA 404 em prod; E2E sem mock/skip trava CI sem Ollama |

Menções honrosas P1 (fora do top 10 por limite): rubrica `teacher-guide` descartada (`app/services/docx_generator.py:109-128,475`); `get_status` com efeito colateral (`app/core/circuit_breaker.py:71`); `putBulk` sem await + `window.window` typo (A07); `needsLazyLoad` desconhecida True + polling sem timeout (A06); PDF corrompido 200 com lixo; `chrome-ai` sem fallback; exports duplicado `app.jsx`.

## 5. Gaps de cobertura

1. **Segurança:** sem teste pytest para octal/hex per-octeto, null-byte reject, redirect chain, DNS-rebinding, fail-closed auth. Script A03 fora do pytest/CI.
2. **IA/confiabilidade:** sem timeout/short-circuit/cancelamento; sem mock Ollama (E2E trava); sem teste de kwargs cloud; fallback rubrica 1dim vs 3dims não asserido.
3. **RAG/upload:** sem parser xlsx, sem teste PDF corrompido (esperado 4xx, obtido 200+lixo), sem asserção `max_chars`, sem regex RN hifenizado.
4. **Frontend:** cobertura 0% por `eval`; asserts fracos; sem testes offline/retry/timeout, IndexedDB erro/null vs `[]`, `putBulk` await, `window.window`, ficha/guia offline, rubric PDF `dimensions`.
5. **Resiliência/concorrência:** sem Lock/multi-worker, sem half-open thundering herd, `get_status` mutante não detectado.
6. **Deploy/E2E:** sem SPA fallback `/explorer`, `ps1` desatualizado, screenshots vazios sem assert, contagem BNCC sem contrato único.
7. **Performance:** sem budget (rubrica 80s, RAG 1059 chars); sem teste de regressão de latência.

## 6. 15 testes novos prioritários

1. `test_ssrf_octal_hex_per_octet_blocked` — `0x7f/0177/2130706433` por octeto → DENY (pytest, não script).
2. `test_ssrf_nullbyte_reject` — `%00`/`\x00` → DENY, não strip.
3. `test_ssrf_redirect_dns_rebinding_deny` — redirect + DNS `gaierror` → DENY (fail-closed).
4. `test_auth_fail_closed` — backend auth down → 401/403, nunca 200.
5. `test_ai_shortcircuit_timeout` — Ollama down → fallback <5s, sem hang 300s; `provider auto` resolve.
6. `test_ai_kwargs_cloud_passthrough` — `_execute_universal_ai` preserva kwargs cloud (mock).
7. `test_ano_match_edges` — `server.py:194` faixas `6-9` × anos `6,9` + hifenizados RN.
8. `test_bncc_parity_route_vs_mcp` — mesma query route+MCP → 38==38; `test_bncc_count_single_source` 1772==1772.
9. `test_xlsx_parsed_not_garbage` — xlsx RN → linhas/células, <16k lixo.
10. `test_rag_chunk_max_chars` — `max_chars=300` nunca >330; `test_pdf_corrupt_4xx` e `test_rn_hyphen_regex`.
11. `test_rubrica_shapes_preserved` — `teacher-guide` 3 dims preservadas em DOCX (não 1dim).
12. `test_frontend_offline_retry_timeout` — `getSkill/stats/filters` com auth header, retry, timeout, offline queue; `putBulk` awaited; `window.window` ausente.
13. `test_breaker_get_status_pure_lock` — `get_status` sem mutação + Lock/thread-safe + half-open single-flight.
14. `test_spa_explorer_200` + `test_e2e_mock_ollama` — `/explorer` 200 via fallback; E2E com mock/skip sem Ollama.
15. `test_perf_budgets` — rubrica <15s (mock) / export <5s; RAG chunk ≤ limite; PDF válido.

## 7. Plano de correção por sprint

**Sprint 1 — P0 segurança + hangs (bloqueia release):**
- url_validator: bloqueio octal/hex/decimal per-octeto + inteiro 32-bit, null-byte reject, redirect DENY, DNS `gaierror→DENY`; migrar script A03 para `tests/test_ssrf_bypass.py` no CI.
- auth: fail-closed + testes; `ai_engine:397` + `ai.py:123`: short-circuit/timeout/cancelamento (<5s), passthrough kwargs cloud, `provider auto` default; E2E com mock Ollama.

**Sprint 2 — P1 dados/RAG/export:**
- `server.py:194` `_ano_match` + regex RN hifenizado; fonte única BNCC (resolver 1772 vs 1739; paridade `curriculum.py:49`).
- RAG: parser xlsx, `max_chars` enforced, PDF corrompido → 4xx; `docx_generator:109-128,475` preserva shapes rubrica; budget perf + teste.

**Sprint 3 — Hardening frontend/resiliência/deploy:**
- A07 (13 bugs): auth headers, retry/timeout/offline, IndexedDB erro/null→`[]`, `putBulk` await, `chrome-ai` fallback, dedup `app.jsx`, ficha/guia offline, rubric PDF `dimensions` guard, typo `window.window`.
- A06/A08/A09: `needsLazyLoad` default False, polling timeout, remover `eval` ou medir cobertura real, `get_status` puro + Lock + half-open single-flight, SPA fallback `/explorer`, `ps1` atualizado, screenshots com asserts.

## 8. Métricas (apuradas)

- A10 subset: **72 passed in 0.41s** (`test_server + test_text_utils + test_rate_limiter_unit`); collect-only **307 tests**; jest **6 arquivos** listados.
- Workers: A01 **12**, A03 **119** (23+52+44; bypass script 17 BLOCKED/6 PASSED), A04 **60+2 hang**, A05 **10** (rubrica 79.6s), A06 **54/54 jest**, A07 **27**, A08 **108**, A09 **41**.
- Bugs: ~10 P0/P1 top + ~30 P2/P3 (A07:13, A06:4, A04:4, A03:3×P2, A02:5, A05:2, A09:5).
- Riscos residuais: fail-opens + hangs + drift BNCC = **NO-GO prod** até Sprint 1 done.

*Gerado por A10 sem edição de código-fonte. Fontes: resumos A01–A09 + verificação `pytest -q`, `jest --listTests`, `pytest --collect-only`, grep `_ano_match/_execute_universal_ai/get_status`.*
