# RELATÓRIO — Recursos Digitais & Sugestões ampliados (orquestração de subagentes)

**Data:** 2026-09-30 | **Workspace:** BNCC (`C:\Users\danil\OneDrive\Área de Trabalho\BNCC`)
**Escopo:** ampliar quantidade, variedade e qualidade dos recursos digitais sugeridos nos planos de aula (catálogo, enum de disciplinas, faixas, limite 5→8 com mix garantido, frontend/ranking) e fechar com testes novos + kit de verificação completo.

Plano de referência: `.opencode/plans/recursos-digitais-expansao.md` (baseline `4c5bce2`).

## 1. Diagnóstico inicial

Estado do catálogo e do contrato no baseline (apurado com `git show 4c5bce2:app/static/recursos_catalog.json`):

| Métrica | Antes (baseline 4c5bce2) |
|---|---|
| Itens no catálogo | 80 |
| Disciplinas no enum / presentes | 8 / 8 |
| Itens com `ensino_medio` | 3 |
| Itens com `educacao_infantil` | 0 (faixa inexistente) |
| Habilidades BNCC distintas (de 3.632) | 87 (2,4%) |
| Itens com `habilidades` não vazia | 80/80 (100%) |
| Distribuição de tipos | vídeo 40 (50,0%), app 12, ferramenta 12, dica 16 |
| Limite de recursos por plano | 5 (sem mix garantido, sem desempate estável) |

Problemas: catálogo pequeno e concentrado em anos iniciais/finais; sem Educação Infantil; sem Ensino Médio real; vídeo na metade exata do catálogo; a IA podia escolher 5 itens todos do mesmo tipo; dropdown do editor sem ranking; 3 árvores de frontend dessincronizadas.

## 2. Ondas executadas e equipe de subagentes

| Onda | Agente | Tarefa | Status |
|---|---|---|---|
| 0 | orquestrador | commit baseline seletivo + plano `.opencode/plans/recursos-digitais-expansao.md` | ✅ |
| 1 | `contract-backend` | enum de disciplinas 8→17, faixa `educacao_infantil`, aliases de disciplina no scoring, `SERIES` | ✅ |
| 2 | `curador-ciencias` | fragmento `data/recursos_fragments/curador_c.json` (55 itens) | ✅ |
| 2 | `curador-humanas` | fragmento `curador_d.json` (50 itens) | ✅ |
| 2 | `curador-linguas` | fragmento `curador_e.json` (50 itens) | ✅ |
| 2 | `curador-stem` | fragmento `curador_f.json` (50 itens) | ✅ |
| 4 | `enricher` | +204 códigos de habilidade nos 4 fragmentos novos (239 → **443** distintos) | ✅ |
| 4 | `qa-frontend` | `__tests__/recursos-selector.test.js` (18 testes Jest: limite 8, mix, faixas, determinismo) | ✅ |
| 3 | `ai-backend` | limite 5→8 (prompt "3 a 8 IDs", fallback, `_apply_recursos_digitais`), mix garantido, desempate estável SHA-1 | ✅ |
| 3 | `frontend-ui` | ranking no dropdown do editor + busca textual, `faixaDaSerie` (Educ. Infantil), schema `maxItems: 8`, espelhos `app/static`↔`public/static`, cache-bust `?v=` e bump de `sw.js` | ✅ |
| 4 | `qa-relatorio` | 6 testes novos em `tests/test_recursos_catalog.py`, kit completo, este relatório | ✅ |

Total de fragmentos de origem: **6** (`curador_a`…`curador_f`), 40+40+55+50+50+50 = **285 entradas** (todas válidas no contrato).

## 3. O que mudou (arquivos e comportamento)

**Dados / build**
- `data/recursos_fragments/curador_{a,b,c,d,e,f}.json` — fonte única dos itens (o canônico/espelhos nunca são editados à mão).
- `scripts/build_recursos_catalog.py` — enum `DISCIPLINAS` 8→17 (inclui Física, Química, Biologia, Filosofia, Sociologia, Língua Inglesa/Espanhola, Ciências da Natureza, Ensino Religioso, `Artes`→`Arte`), `SERIES` ganhou `educacao_infantil`.
- `app/static/recursos_catalog.json` + espelhos `public/static/` e `static/` — 80 → **285** itens, gerados pelo build e byte-idênticos entre si.

**Backend**
- `app/services/recursos_catalog.py` — scoring com aliases de disciplina, faixa Educação Infantil, ranking/`select_recursos` com mix garantido (≥1 vídeo + ≥1 app/ferramenta + ≥1 dica) e desempate estável por hash (SHA-1).
- `app/services/ai_engine.py` — limite por plano **5 → 8** no prompt ("Selecione de 3 a 8 IDs"), no fallback determinístico e no pós-processamento; IDs alucinados continuam descartados.

**Frontend**
- `app/static/js/services/recursos-selector.js` — ranking sempre aplicado no dropdown do editor, busca textual, `faixaDaSerie` para Educação Infantil (espelhado em `public/static/js/...`).
- `app/static/js/views/EditPlan.jsx` — limite 8 no seletor; `app/static/js/schemas/pedagogical-schemas.js` — `maxItems: 8`.
- `app/static/app.jsx`, `app/static/index.html`, `app/static/sw.js` (+ espelhos e `public/sw.js`) — cache-bust `?v=` e bump de versão do service worker.
- `app/static/sw.js`, `public/sw.js`, `public/static/sw.js` — **erro de sintaxe corrigido** (`font-family:'Open Sans'` quebrava a string JS na linha 32); os 3 passam em `node --check`.
- `src/main.jsx` — `recursos-selector.js` adicionado à lista `LEGACY_SCRIPTS`.

**Testes**
- `tests/test_recursos_catalog.py` — **+6 testes** de metas (volume, disciplinas, faixas, equilíbrio de tipos, habilidades distintas, % com habilidade); nenhum teste existente alterado.
- `tests/test_recursos_selecao.py` — blocos de faixa 3–8, mix de tipos e desempate variável (Onda 3).
- `__tests__/recursos-selector.test.js` (não rastreado ainda) — 18 testes Jest do seletor de frontend.

## 4. Métricas finais (antes → depois)

| Métrica | Antes | Depois (apurado) | Meta do plano |
|---|---|---|---|
| Itens no catálogo | 80 | **285** | ≥240 ✅ |
| Disciplinas no enum | 8 | **17** | 17 ✅ |
| Disciplinas com ≥1 item | 8 | **17** | ≥15 ✅ |
| Itens com `ensino_medio` | 3 | **126** | ≥30 ✅ |
| Itens com `educacao_infantil` | 0 | **22** | ≥15 ✅ |
| Itens com `anos_iniciais` / `anos_finais` | 40 / 56 | **70 / 190** | — |
| Habilidades BNCC distintas (de 3.632) | 87 (2,4%) | **443 (12,2%)** | ≥400 ✅ |
| Itens com `habilidades` não vazia | 80 (100%) | **273 (95,8%)** | ≥90% ✅ |
| Vídeo no catálogo | 40 (50,0%) | **115 (40,4%)** | ≤45% ✅ |
| App / ferramenta / dica | 12 / 12 / 16 | **46 / 57 / 67** | ≥40 / ≥50 / ≥60 ✅ |
| Limite por plano | 5 | **8** (mix obrigatório ≥1 vídeo + ≥1 app/ferramenta + ≥1 dica) | 8 ✅ |
| Códigos BNCC inválidos no catálogo | 0 | **0** | 0 ✅ |

## 5. Comandos executados nesta sessão

Kit do plano (PowerShell 5.1, `PYTHONDONTWRITEBYTECODE=1`), com saída real capturada:

1. `python scripts/build_recursos_catalog.py --check` → **exit 0**
   ```
   OK: 6 fragmento(s), 285 recurso(s) válido(s)
   OK: canônico e espelhos válidos e sincronizados
   ```

2. `python -m pytest tests/test_recursos_catalog.py tests/test_recursos_selecao.py tests/test_pdf_export.py -q -p no:cacheprovider` → **exit 0**
   ```
   .............................................................            [100%]
   61 passed in 5.06s
   ```

3. `npx jest --silent` → **exit 0**
   ```
   Test Suites: 20 passed, 20 total
   Tests:       277 passed, 277 total
   Snapshots:   0 total
   Time:        21.064 s
   ```

4. `node --check app/static/js/services/recursos-selector.js` → **exit 0** (sem saída — sintaxe válida)

5. `python -m py_compile app/services/recursos_catalog.py app/services/ai_engine.py scripts/build_recursos_catalog.py` → **exit 0** (sem saída)

6. Verificação de espelhos **byte a byte (MD5)** entre `app/static` e `public/static` (script PowerShell próprio):

   | Arquivo | MD5 (`app/static`) | MD5 (`public/static`) | Resultado |
   |---|---|---|---|
   | `app.jsx` | `AFBDD2C1AA07247D56AD5B7B2D2F5BD9` | `AFBDD2C1AA07247D56AD5B7B2D2F5BD9` | IGUAL |
   | `index.html` | `332F01B1FBD3374088DC5F057EC54E64` | `332F01B1FBD3374088DC5F057EC54E64` | IGUAL |
   | `sw.js` | `64276DDB48E197BE61F6D0254C642FCE` | `64276DDB48E197BE61F6D0254C642FCE` | IGUAL |
   | `js/**` (45 arquivos em cada lado) | — | — | **44 iguais, 1 divergente** |

   - Divergente: `js/views/SecondBrain.jsx` → **dessincronia PRÉ-EXISTENTE** (fora do escopo, não corrigida).
   - `styles.css` → `app=0959C369969744846174301B769EE6A1` vs `public=764788E41C6005891118F85C7D91D39D` → **dessincronia PRÉ-EXISTENTE** (fora do escopo, não corrigida).
   - Nenhum arquivo fora de `tests/` foi alterado por este subagente.

Nenhum teste falhou; nenhuma correção foi necessária.

## 6. Testes

**Python (pytest)** — total da rodada do kit: **61 passed** (0 falhas, 0 erros, ~5s)

| Arquivo | Testes | Observação |
|---|---|---|
| `tests/test_recursos_catalog.py` | **14** (8 existentes + **6 novos**) | novos: `test_catalogo_alcancou_volume_minimo`, `test_catalogo_cobre_todas_as_disciplinas_do_enum`, `test_cobertura_de_faixas`, `test_video_nao_domina_o_catalogo`, `test_habilidades_distintas_acima_da_meta`, `test_quase_todo_item_tem_habilidade` |
| `tests/test_recursos_selecao.py` | **31** | inclui bloco 6 (faixa 3–8, mix, desempate) da Onda 3 |
| `tests/test_pdf_export.py` | **16** | regressão de exportação (links de recursos clicáveis, metadados) |

**Jest (frontend)** — **20 suítes / 277 testes**, todos verdes, incluindo:

| Suíte | Testes |
|---|---|
| `__tests__/recursos-selector.test.js` | 18 (limite 8, mix em 3/5/8, faixa da série, determinismo) |
| `__tests__/recursos-digitais.test.js` | 8 (resolução de IDs, normalização, numeração das seções no DOCX) |
| demais 18 suítes | 251 (api, cloud-ai, local-ai, chrome-ai, indexeddb, pdf-export, skill-match, e2e-component, …) |

## 7. Riscos / desvios conhecidos

1. **Códigos regionais `RN*` não passam no `HABILIDADE_RE`** — `bncc_all_skills.json` tem 454 códigos `RN*` (ex.: `RNCHFIL001`), enquanto o regex do build exige `EF|EI|EM` + dígitos ou `XX##XX##`. Consequência: **12 itens (4,2%) ficaram sem `habilidades`** — 7 de Filosofia e 5 de Sociologia (todos em `curador_d.json`). Itens de **Língua Espanhola estão cobertos** (usam `EM13LP*`). É o que derruba a razão "itens com habilidade" de 100% (antes) para 95,8% (agora) — ainda acima da meta de 90%.
2. **`js/views/SecondBrain.jsx` dessincronizado** entre `app/static` e `public/static` (MD5 divergente) — **pré-existente**, fora do escopo, não corrigido.
3. **`styles.css` dessincronizado** entre `app/static` e `public/static` (MD5 divergente) — **pré-existente**, fora do escopo, não corrigido.
4. ~~**`sw.js` com erro de sintaxe pré-existente**~~ — **CORRIGIDO nesta sessão**: aspas não escapadas em `font-family:'Open Sans'` na linha 32 quebravam o parse; os 3 `sw.js` (`app/static`, `public/`, `public/static`) agora passam em `node --check`.
5. **Nenhum commit foi feito** — 24 arquivos modificados + fragmentos `curador_{c,d,e,f}.json`, `__tests__/recursos-selector.test.js` e este relatório ainda não rastreados.
6. **`tests/test_*.py` está no `.gitignore`** — os testes novos exigem `git add -f tests/test_recursos_catalog.py` para não se perderem.
7. **Validação de conteúdo vs. formato** — o `--check` garante contrato, unicidade de IDs e sincronia de espelhos, mas **não valida se as URLs são reais/não alucinadas**; a curadoria 205 itens novos confiou em fontes fixas (Khan Academy, PhET, GeoGebra, Toda Matéria, etc.).
8. **Árvore `static/` na raiz é órfã** — só o `recursos_catalog.json` dela é espelho oficial; `js/`, `app.jsx`, `index.html` e `sw.js` da raiz não são sincronizados (3ª árvore de frontend, fora do escopo).

## 8. Próximos passos sugeridos

1. **Commit da onda 4**: `git add -f tests/test_recursos_catalog.py` + `git add RELATORIO_RECURSOS_DIGITAIS.md` e commitar junto com os artefatos das ondas 1–3 (fragmentos, espelhos, `__tests__/recursos-selector.test.js`).
2. **Fechar o gap `RN*`**: estender `HABILIDADE_RE`/`validate_entry` para códigos regionais (`RNCHFIL001`) **ou** mapear `RN*`→códigos EM equivalentes, e então preencher as habilidades dos 12 itens de Filosofia/Sociologia (meta: 100% dos itens com habilidade).
3. **Sincronizar as dessincronias pré-existentes** (`SecondBrain.jsx`, `styles.css`) — melhor em um commit separado, para não misturar com a feature. (O `sw.js` já foi corrigido nesta sessão.)
4. **Auditoria de URLs** dos 205 itens novos (amostragem manual + checagem HTTP 200) e, se possível, teste automatizado de sanidade de URL fora do caminho crítico do pytest.
5. **Levar o kit ao CI**: `build --check` + os 3 arquivos pytest + `jest --silent` + `node --check` do `recursos-selector.js` como gate de merge.
6. **Aproveitar o novo teto**: validar em uso real que a IA devolve 3–8 IDs com mix completo (hoje coberto por teste de unidade, falta observação em produção).

*Gerado pelo subagente `qa-relatorio` (Onda 4). Somente `tests/test_recursos_catalog.py` e este arquivo foram editados; nenhum commit foi criado.*
