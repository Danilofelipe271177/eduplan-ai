# Plano — Ampliar "Recursos Digitais & Sugestões"

**Data:** 2026-09-30 | **Workspace:** BNCC (EduPlan AI)
**Escopo:** aumentar quantidade/variedade/qualidade dos recursos digitais sugeridos nos planos de aula.

## Metas

| Métrica | Antes | Depois |
|---|---|---|
| Itens no catálogo | 80 | ≥240 |
| Itens de Ensino Médio | 3 | ≥30 |
| Educação Infantil | 0 | ≥15 |
| Disciplinas (enum) | 8 | 17 |
| Habilidades BNCC cobertas (de 3.632) | 87 (2,4%) | ≥400 |
| Limite por plano | 5 | 8 (mix garantido: ≥1 vídeo + ≥1 app/ferramenta + ≥1 dica) |
| Participação de vídeo no catálogo | 50% | ≤45% |

## Ondas

| Onda | Agente | Trabalho | Status |
|---|---|---|---|
| 0 | orquestrador | commit baseline seletivo + este plano | ✅ |
| 1 | `contract-backend` | enum de disciplinas (17), faixa `educacao_infantil`, aliases (`Arte`/`Artes`, ciências naturais), scoring base | ✅ |
| 2 | `curador-ciencias`, `curador-humanas`, `curador-linguas`, `curador-stem` | 4 fragmentos novos em `data/recursos_fragments/` (~200 itens) | ✅ |
| 3 | `ai-backend` | limite 5→8 (prompt, fallback, `_apply_recursos_digitais`), anti-empate, mix de tipos | ✅ |
| 3 | `frontend-ui` | `selectRecursos` 5→8, dropdown do editor por ranking, schema `maxItems: 8`, espelhos `app/static`↔`public/static`, bump `?v=`/`sw.js` | ✅ |
| 4 | `qa-relatorio` | testes novos, suíte completa, `RELATORIO_RECURSOS_DIGITAIS.md` | ✅ |

## Regras da curadoria (Onda 2)

- Fontes reais e conhecidas (Khan Academy, PhET, GeoGebra, Wordwall, Toda Matéria, Brasil Escola, canais oficiais); `https://` obrigatório.
- Códigos BNCC conferidos contra `app/static/bncc_all_skills.json`.
- ≥40% dos itens de cada fragmento com `ensino_medio`.
- IDs slug com prefixo `yt-`/`app-`/`fer-`/`dic-`; nunca escrever no canônico/espelhos — rodar `python scripts/build_recursos_catalog.py`.

## Kit de verificação

```powershell
python scripts/build_recursos_catalog.py --check
python -m pytest tests/test_recursos_catalog.py tests/test_recursos_selecao.py tests/test_pdf_export.py -q -p no:cacheprovider
npx jest --silent
node --check app/static/js/services/recursos-selector.js
python -m py_compile app/services/recursos_catalog.py app/services/ai_engine.py
```

## Riscos

- URLs alucinadas → fontes fixas + `build --check` + revisão do QA.
- 3 árvores de frontend → só `app/static` e `public/static`; raiz é órfã (não editar).
- `tests/test_*.py` ignorados pelo `.gitignore` → `git add -f`.
- `test_output.txt` quebra a coleta do pytest → ignorado.
