# Eval RAG — backend `corpus` (RagIndex corpus)

Golden: `tests/rag_golden.jsonl` (n=25) | k=5 | backend: `RagIndex.search (corpus data/rag_corpus/corpus_chunks.jsonl, 4270 chunks)`

## Resumo

- cat_hit@5 (categoria esperada no top-5): **0.72**
- kw_hit@5 (keyword esperada no top-5): **0.28**
- MRR (primeira keyword): **0.23**
- precision@5 (fração do top-5 com keyword): **0.224**
- latência média por query: **94.2 ms**

## Por categoria esperada

| categoria | n | cat_hit@5 | kw_hit@5 | MRR |
|---|---|---|---|---|
| bncc-geral | 10 | 0.7 | 0.2 | 0.15 |
| bncc-computacao | 4 | 0.25 | 0.5 | 0.5 |
| rn-ef | 5 | 0.8 | 0.2 | 0.2 |
| rn-computacao | 3 | 1.0 | 0.0 | 0.0 |
| rn-em | 3 | 1.0 | 0.6667 | 0.4167 |

## Por item

| id | query | esperado | cat_hit@5 | kw_hit@5 | MRR | P@5 | top1 (score/match) | top5 |
|---|---|---|---|---|---|---|---|---|
| g01 | fotossíntese e cadeia alimentar no 4º ano | bncc-geral | True | False | 0.0 | 0.0 | rn-computacao-c00729 (0.2989/semantic_similarity) | rn-computacao-c00729, bncc-geral-c00577, rn-ef-c01024, rn-ef-c01010, rn-ef-c01002 |
| g02 | impactos da revolução industrial na produção e circulação de produtos | bncc-geral | False | True | 0.5 | 0.8 | rn-computacao-c00143 (0.1077/semantic_similarity) | rn-computacao-c00143, rn-em-c00727, rn-em-c00329, rn-em-c00259, rn-em-c00517 |
| g03 | situações de compra e venda e sistema monetário brasileiro no 4º ano | bncc-geral | True | False | 0.0 | 0.0 | rn-computacao-c00729 (0.341/semantic_similarity) | rn-computacao-c00729, bncc-geral-c00577, rn-ef-c01024, rn-ef-c01010, rn-ef-c01002 |
| g04 | frações e números racionais equivalência e comparação | bncc-geral | True | False | 0.0 | 0.0 | rn-computacao-c00631 (0.1718/semantic_similarity) | rn-computacao-c00631, rn-computacao-c00656, rn-computacao-c00348, bncc-geral-c00295, bncc-geral-c00281 |
| g05 | alfabetização consciência fonológica leitura e escrita no 1º ano | bncc-geral | True | False | 0.0 | 0.0 | rn-computacao-c00315 (0.1942/semantic_similarity) | rn-computacao-c00315, bncc-geral-c00416, rn-ef-c00425, rn-ef-c00414, rn-ef-c00402 |
| g06 | ciclo da água e estados físicos da matéria | bncc-geral | False | False | 0.0 | 0.0 | rn-em-c00095 (0.0793/semantic_similarity) | rn-em-c00095, rn-ef-c00083, rn-em-c00197, rn-ef-c00017, rn-ef-c00006 |
| g07 | corpo humano sistema digestório e nutrição | bncc-geral | True | True | 1.0 | 0.8 | bncc-geral-c00144 (0.1759/semantic_similarity) | bncc-geral-c00144, bncc-geral-c00148, rn-computacao-c00684, rn-computacao-c00678, bncc-geral-c00233 |
| g08 | coleta de dados tabelas e gráficos probabilidade nos anos iniciais | bncc-geral | False | False | 0.0 | 0.0 | rn-computacao-c00721 (0.126/semantic_similarity) | rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706, rn-computacao-c00698, rn-computacao-c00689 |
| g09 | porcentagens aplicação de percentuais e educação financeira | bncc-geral | True | False | 0.0 | 0.0 | rn-em-c00085 (0.0947/semantic_similarity) | rn-em-c00085, bncc-geral-c00054, rn-em-c00101, rn-em-c00108, rn-em-c00134 |
| g10 | lugares de vivência mapas e localização geográfica no 1º ano | bncc-geral | True | False | 0.0 | 0.0 | rn-computacao-c00315 (0.2604/semantic_similarity) | rn-computacao-c00315, bncc-geral-c00416, rn-ef-c00425, rn-ef-c00414, rn-ef-c00402 |
| r01 | domínios morfoclimáticos potiguares caatinga e litoral | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.2751/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-ef-c00042, rn-computacao-c00081 |
| r02 | ocupação territorial e formação socioespacial do Rio Grande do Norte | rn-ef | True | True | 1.0 | 0.8 | rn-ef-c00010 (0.4609/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-ef-c00042, rn-computacao-c00081 |
| r03 | operações com frações e decimais no 6º ano referencial potiguar | rn-ef | False | False | 0.0 | 0.0 | bncc-geral-c00708 (0.3028/semantic_similarity) | bncc-geral-c00708, bncc-geral-c00701, bncc-geral-c00755, bncc-geral-c00743, bncc-geral-c00729 |
| r04 | números decimais leitura escrita e comparação no 5º ano potiguar | rn-ef | True | False | 0.0 | 0.0 | bncc-geral-c00637 (0.201/semantic_similarity) | bncc-geral-c00637, rn-ef-c01231, rn-ef-c01218, rn-ef-c01210, rn-ef-c01203 |
| r05 | história local da comunidade patrimônio e memória no Rio Grande do Norte | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.4097/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-ef-c00042, rn-ef-c00105 |
| r06 | teias alimentares fluxos de matéria e energia nos ecossistemas do RN | rn-em | True | True | 0.25 | 0.2 | rn-em-c00095 (0.059/semantic_similarity) | rn-em-c00095, rn-em-c00057, bncc-geral-c00294, rn-ef-c00094, rn-ef-c00176 |
| r07 | filosofia passagem do mito ao lógos na grécia antiga ensino médio | rn-em | True | False | 0.0 | 0.0 | rn-em-c00035 (0.1371/semantic_similarity) | rn-em-c00035, bncc-computacao-c00344, bncc-computacao-c00350, rn-em-c00024, rn-em-c00030 |
| r08 | itinerários formativos projeto de vida ensino médio potiguar | rn-em | True | True | 1.0 | 1.0 | rn-em-c00208 (0.441/semantic_similarity) | rn-em-c00208, rn-em-c00020, rn-em-c00028, rn-em-c00226, rn-em-c00006 |
| c01 | pensamento computacional algoritmo decomposição e padrões 6º ano | bncc-computacao | False | False | 0.0 | 0.0 | rn-computacao-c00750 (0.3438/semantic_similarity) | rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730, rn-computacao-c00616, rn-computacao-c00607 |
| c02 | EI03CO01 padrão de repetição em sequência de sons e movimentos | bncc-computacao | True | True | 1.0 | 1.0 | rn-computacao-c00235 (1.0/exact_code) | rn-computacao-c00235, rn-computacao-c00229, bncc-computacao-c00018, bncc-computacao-c00015, rn-computacao-c00237 |
| c03 | representação e consulta a dados em formato tabular ensino médio | bncc-computacao | False | False | 0.0 | 0.0 | rn-computacao-c00721 (0.2215/semantic_similarity) | rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706, rn-computacao-c00698, rn-computacao-c00689 |
| c04 | limites da computação o que pode ou não ser automatizado | bncc-computacao | False | True | 1.0 | 1.0 | rn-computacao-c00750 (0.1965/semantic_similarity) | rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730, rn-computacao-c00616, rn-computacao-c00607 |
| c05 | imagens e objetos digitais que interagem com o ambiente real 1º ano | rn-computacao | True | False | 0.0 | 0.0 | rn-computacao-c00315 (0.2753/semantic_similarity) | rn-computacao-c00315, bncc-geral-c00416, rn-ef-c00425, rn-ef-c00414, rn-ef-c00402 |
| c06 | inteligência artificial aprende com dados 4º ano potiguar | rn-computacao | True | False | 0.0 | 0.0 | rn-computacao-c00729 (0.2742/semantic_similarity) | rn-computacao-c00729, bncc-geral-c00577, rn-ef-c01024, rn-ef-c01010, rn-ef-c01002 |
| c07 | experiências de realidade aumentada com mediação nos anos iniciais | rn-computacao | True | False | 0.0 | 0.0 | rn-computacao-c00030 (0.193/semantic_similarity) | rn-computacao-c00030, bncc-geral-c00120, rn-computacao-c00073, rn-computacao-c00597, rn-computacao-c00615 |

> TODO índice novo: re-executar com o backend vetorial novo via `run_eval(search_fn=...)` e comparar deltas contra este baseline.
