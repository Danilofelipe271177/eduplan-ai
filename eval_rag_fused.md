# Eval RAG — backend `fused` (RagIndex corpus)

Golden: `tests/rag_golden.jsonl` (n=25) | k=5 | backend: `RagIndex.search_fused (RRF corpus+baseline, skill_hint, boost rede/etapa)`

## Resumo

- cat_hit@5 (categoria esperada no top-5): **0.92**
- kw_hit@5 (keyword esperada no top-5): **0.36**
- MRR (primeira keyword): **0.36**
- precision@5 (fração do top-5 com keyword): **0.272**
- latência média por query: **318.39 ms**

## Por categoria esperada

| categoria | n | cat_hit@5 | kw_hit@5 | MRR |
|---|---|---|---|---|
| bncc-geral | 10 | 0.9 | 0.3 | 0.3 |
| bncc-computacao | 4 | 1.0 | 1.0 | 1.0 |
| rn-ef | 5 | 0.8 | 0.2 | 0.2 |
| rn-computacao | 3 | 1.0 | 0.0 | 0.0 |
| rn-em | 3 | 1.0 | 0.3333 | 0.3333 |

## Por item

| id | query | esperado | cat_hit@5 | kw_hit@5 | MRR | P@5 | top1 (score/match) | top5 |
|---|---|---|---|---|---|---|---|---|
| g01 | fotossíntese e cadeia alimentar no 4º ano | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00577 (0.6376/semantic_similarity) | bncc-geral-c00577, rn-computacao-c00729, rn-ef-c01024, rn-ef-c01010, rn-ef-c01002 |
| g02 | impactos da revolução industrial na produção e circulação de produtos | bncc-geral | True | True | 1.0 | 0.8 | bncc-geral-c00953 (0.4034/semantic_similarity) | bncc-geral-c00953, bncc-geral-c00949, rn-computacao-c00143, rn-em-c00727, rn-em-c00329 |
| g03 | situações de compra e venda e sistema monetário brasileiro no 4º ano | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00577 (0.6735/semantic_similarity) | bncc-geral-c00577, rn-computacao-c00729, rn-ef-c01024, rn-ef-c01010, rn-ef-c01002 |
| g04 | frações e números racionais equivalência e comparação | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00295 (0.408/semantic_similarity) | bncc-geral-c00295, bncc-geral-c00281, bncc-geral-c00653, bncc-geral-c00646, bncc-geral-c00296 |
| g05 | alfabetização consciência fonológica leitura e escrita no 1º ano | bncc-geral | True | True | 1.0 | 1.0 | rn-ef-c00283 (1.0/exact_code) | rn-ef-c00283, rn-ef-c00275, bncc-geral-c00418, bncc-geral-c00414, bncc-geral-c00411 |
| g06 | ciclo da água e estados físicos da matéria | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00034 (0.3904/semantic_similarity) | bncc-geral-c00034, bncc-geral-c00007, bncc-geral-c00022, bncc-geral-c00127, rn-em-c00095 |
| g07 | corpo humano sistema digestório e nutrição | bncc-geral | True | True | 1.0 | 0.4 | bncc-geral-c00144 (0.5259/semantic_similarity) | bncc-geral-c00144, bncc-geral-c00148, bncc-geral-c00233, bncc-geral-c00309, bncc-geral-c00235 |
| g08 | coleta de dados tabelas e gráficos probabilidade nos anos iniciais | bncc-geral | False | False | 0.0 | 0.0 | rn-computacao-c00721 (0.126/semantic_similarity) | rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706, rn-computacao-c00698, rn-computacao-c00689 |
| g09 | porcentagens aplicação de percentuais e educação financeira | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00054 (0.438/semantic_similarity) | bncc-geral-c00054, bncc-geral-c00161, bncc-geral-c00122, bncc-geral-c00067, rn-em-c00085 |
| g10 | lugares de vivência mapas e localização geográfica no 1º ano | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00416 (0.5964/semantic_similarity) | bncc-geral-c00416, rn-computacao-c00315, rn-ef-c00425, rn-ef-c00414, rn-ef-c00402 |
| r01 | domínios morfoclimáticos potiguares caatinga e litoral | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.4986/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-computacao-c00081, rn-ef-c00042 |
| r02 | ocupação territorial e formação socioespacial do Rio Grande do Norte | rn-ef | True | True | 1.0 | 0.8 | rn-ef-c00010 (0.7143/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-computacao-c00081, rn-ef-c00042 |
| r03 | operações com frações e decimais no 6º ano referencial potiguar | rn-ef | False | False | 0.0 | 0.0 | bncc-geral-c00708 (0.8028/semantic_similarity) | bncc-geral-c00708, bncc-geral-c00701, bncc-geral-c00755, bncc-geral-c00743, bncc-geral-c00729 |
| r04 | números decimais leitura escrita e comparação no 5º ano potiguar | rn-ef | True | False | 0.0 | 0.0 | bncc-geral-c00637 (0.701/semantic_similarity) | bncc-geral-c00637, rn-ef-c01231, rn-ef-c01218, rn-ef-c01210, rn-ef-c01203 |
| r05 | história local da comunidade patrimônio e memória no Rio Grande do Norte | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.6631/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-ef-c00105, rn-ef-c00042 |
| r06 | teias alimentares fluxos de matéria e energia nos ecossistemas do RN | rn-em | True | False | 0.0 | 0.0 | bncc-geral-c00294 (0.3925/semantic_similarity) | bncc-geral-c00294, bncc-geral-c00034, bncc-geral-c00287, rn-em-c00095, rn-em-c00057 |
| r07 | filosofia passagem do mito ao lógos na grécia antiga ensino médio | rn-em | True | False | 0.0 | 0.0 | rn-em-c00035 (0.1371/semantic_similarity) | rn-em-c00035, bncc-computacao-c00344, bncc-computacao-c00350, rn-em-c00024, rn-em-c00030 |
| r08 | itinerários formativos projeto de vida ensino médio potiguar | rn-em | True | True | 1.0 | 1.0 | rn-em-c00208 (0.841/semantic_similarity) | rn-em-c00208, rn-em-c00020, rn-em-c00028, rn-em-c00006, rn-em-c00027 |
| c01 | pensamento computacional algoritmo decomposição e padrões 6º ano | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730 |
| c02 | EI03CO01 padrão de repetição em sequência de sons e movimentos | bncc-computacao | True | True | 1.0 | 1.0 | rn-computacao-c00235 (1.0/exact_code) | rn-computacao-c00235, rn-computacao-c00229, bncc-computacao-c00018, bncc-computacao-c00015, bncc-geral-c00249 |
| c03 | representação e consulta a dados em formato tabular ensino médio | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00375 (1.0/exact_code) | bncc-computacao-c00375, bncc-computacao-c00372, rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706 |
| c04 | limites da computação o que pode ou não ser automatizado | bncc-computacao | True | True | 1.0 | 1.0 | bncc-computacao-c00351 (1.0/exact_code) | bncc-computacao-c00351, bncc-computacao-c00348, rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730 |
| c05 | imagens e objetos digitais que interagem com o ambiente real 1º ano | rn-computacao | True | False | 0.0 | 0.0 | bncc-geral-c00416 (0.6104/semantic_similarity) | bncc-geral-c00416, rn-computacao-c00315, rn-ef-c00425, rn-ef-c00414, rn-ef-c00402 |
| c06 | inteligência artificial aprende com dados 4º ano potiguar | rn-computacao | True | False | 0.0 | 0.0 | bncc-geral-c00577 (0.7639/semantic_similarity) | bncc-geral-c00577, rn-computacao-c00729, rn-ef-c01024, rn-ef-c01010, rn-ef-c01002 |
| c07 | experiências de realidade aumentada com mediação nos anos iniciais | rn-computacao | True | False | 0.0 | 0.0 | bncc-geral-c00120 (0.535/semantic_similarity) | bncc-geral-c00120, rn-computacao-c00030, rn-computacao-c00073, rn-computacao-c00597, rn-computacao-c00615 |

> TODO índice novo: re-executar com o backend vetorial novo via `run_eval(search_fn=...)` e comparar deltas contra este baseline.
