# Eval RAG — backend `fused` (RagIndex corpus)

Golden: `tests/rag_golden.jsonl` (n=40) | k=5 | backend: `RagIndex.search_fused (RRF corpus+baseline, skill_hint, boost rede/etapa)`

## Resumo

- cat_hit@5 (categoria esperada no top-5): **0.95**
- kw_hit@5 (keyword esperada no top-5): **0.725**
- MRR (primeira keyword): **0.6792**
- precision@5 (fração do top-5 com keyword): **0.54**
- latência média por query: **254.19 ms**

## Por categoria esperada

| categoria | n | cat_hit@5 | kw_hit@5 | MRR |
|---|---|---|---|---|
| bncc-geral | 14 | 1.0 | 0.6429 | 0.5952 |
| bncc-computacao | 8 | 1.0 | 1.0 | 1.0 |
| rn-ef | 8 | 0.75 | 0.75 | 0.6667 |
| rn-computacao | 5 | 1.0 | 0.6 | 0.5 |
| rn-em | 5 | 1.0 | 0.6 | 0.6 |

## Por item

| id | query | esperado | cat_hit@5 | kw_hit@5 | MRR | P@5 | top1 (score/match) | top5 |
|---|---|---|---|---|---|---|---|---|
| t01 | fotossintese e cadeia alimentar 4 ano | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00179 (0.402/semantic_similarity) | bncc-geral-c00179, bncc-geral-c00050, bncc-geral-c00842, bncc-geral-c00835, rn-em-c00095 |
| t02 | algoritimo decomposicao e padroes 6 ano | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730 |
| t03 | matamatica fracoes e numeros racionais | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00295 (0.4167/semantic_similarity) | bncc-geral-c00295, bncc-geral-c00296, bncc-geral-c00114, bncc-geral-c00153, rn-computacao-c00631 |
| t04 | revolucao industrial producao e circulacao de produtus | bncc-geral | True | True | 1.0 | 1.0 | bncc-geral-c00953 (0.4289/semantic_similarity) | bncc-geral-c00953, bncc-geral-c00949, rn-em-c00727, rn-em-c00329, rn-em-c00259 |
| t05 | alfabetizacao conciecia fonologica leitura 1 ano | bncc-geral | True | True | 1.0 | 1.0 | rn-ef-c00283 (1.0/exact_code) | rn-ef-c00283, rn-ef-c00275, bncc-geral-c00418, bncc-geral-c00414, bncc-geral-c00411 |
| t06 | siklo da augua evaporacao estados fisicos | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00007 (0.4032/semantic_similarity) | bncc-geral-c00007, bncc-geral-c00127, bncc-geral-c00064, bncc-geral-c00049, bncc-geral-c00062 |
| t07 | corpo umano sistema digestorio nutricao | bncc-geral | True | True | 1.0 | 0.4 | bncc-geral-c00144 (0.526/semantic_similarity) | bncc-geral-c00144, bncc-geral-c00148, bncc-geral-c00233, bncc-geral-c00235, bncc-geral-c00309 |
| t08 | coleta de dadus tabelas e graficos | bncc-geral | True | True | 1.0 | 1.0 | bncc-geral-c00710 (0.4176/semantic_similarity) | bncc-geral-c00710, bncc-geral-c00703, bncc-geral-c00706, rn-computacao-c00320, rn-computacao-c00675 |
| t09 | itenerarios formativos projeto de vida ensino medio | rn-em | True | True | 1.0 | 1.0 | rn-em-c00208 (0.5722/semantic_similarity) | rn-em-c00208, rn-em-c00020, rn-em-c00224, rn-em-c00035, rn-em-c00028 |
| t10 | inteligencia artificial aprende com dadus 4 ano | rn-computacao | True | True | 0.5 | 0.6 | rn-computacao-c00014 (0.078/semantic_similarity) | rn-computacao-c00014, rn-ef-c00195, rn-computacao-c00134, rn-computacao-c00125, rn-computacao-c00220 |
| v01 | água | bncc-geral | True | True | 0.3333 | 0.6 | bncc-geral-c00007 (0.3974/semantic_similarity) | bncc-geral-c00007, rn-ef-c00083, rn-computacao-c00478, rn-computacao-c00409, rn-computacao-c00630 |
| v02 | números | bncc-geral | True | True | 1.0 | 1.0 | bncc-geral-c00295 (0.4812/semantic_similarity) | bncc-geral-c00295, bncc-geral-c00296, bncc-geral-c00114, bncc-geral-c00153, bncc-geral-c00287 |
| v03 | história | rn-ef | False | True | 1.0 | 1.0 | bncc-geral-c00019 (0.6694/hybrid) | bncc-geral-c00019, bncc-geral-c00263, bncc-geral-c00294, bncc-geral-c00817, bncc-geral-c00811 |
| v04 | corpo humano | bncc-geral | True | True | 1.0 | 0.4 | bncc-geral-c00144 (0.5295/semantic_similarity) | bncc-geral-c00144, bncc-geral-c00148, bncc-geral-c00233, bncc-geral-c00309, bncc-geral-c00235 |
| v05 | mapas | bncc-geral | True | True | 1.0 | 1.0 | bncc-geral-c00894 (0.399/semantic_similarity) | bncc-geral-c00894, bncc-geral-c00887, bncc-geral-c00789, bncc-geral-c00782, bncc-geral-c00890 |
| v06 | frações | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00156 (0.3973/semantic_similarity) | bncc-geral-c00156, bncc-geral-c00295, bncc-geral-c00296, rn-computacao-c00631, rn-computacao-c00656 |
| v07 | alfabetização | bncc-geral | True | True | 1.0 | 1.0 | rn-ef-c00283 (1.0/exact_code) | rn-ef-c00283, rn-ef-c00275, bncc-geral-c00418, bncc-geral-c00414, bncc-geral-c00411 |
| v08 | algoritmos | bncc-computacao | True | True | 1.0 | 1.0 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, rn-computacao-c00610, rn-computacao-c00478, rn-computacao-c00619 |
| v09 | juros percentuais | bncc-geral | True | False | 0.0 | 0.0 | bncc-geral-c00054 (0.412/semantic_similarity) | bncc-geral-c00054, bncc-geral-c00051, bncc-geral-c00161, bncc-geral-c00035, rn-em-c00134 |
| v10 | caatinga | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.5956/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-computacao-c00081, rn-ef-c00042 |
| k01 | EF15CO02 algoritmo decomposição e padrões | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706 |
| k02 | ef15co02 algoritmo decomposicao | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706 |
| k03 | EF15CO pensamento computacional | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, bncc-computacao-c00208, bncc-computacao-c00207, bncc-computacao-c00204 |
| k04 | EI03CO01 padrão de repetição sons e movimentos | bncc-computacao | True | True | 1.0 | 1.0 | rn-computacao-c00235 (1.0/exact_code) | rn-computacao-c00235, rn-computacao-c00229, bncc-computacao-c00018, bncc-computacao-c00015, bncc-geral-c00249 |
| k05 | EM13CO05 limites da computação automatizado | bncc-computacao | True | True | 1.0 | 1.0 | bncc-computacao-c00351 (1.0/exact_code) | bncc-computacao-c00351, bncc-computacao-c00348, rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730 |
| k06 | em13co13 dados formato tabular | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00375 (1.0/exact_code) | bncc-computacao-c00375, bncc-computacao-c00372, rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706 |
| k07 | EF01CO08RN objetos digitais ambiente real | rn-computacao | True | True | 1.0 | 0.4 | rn-computacao-c00203 (0.0968/semantic_similarity) | rn-computacao-c00203, rn-computacao-c00112, rn-ef-c01233, rn-ef-c01226, rn-ef-c01219 |
| k08 | ef04co09rn inteligência artificial dados | rn-computacao | True | False | 0.0 | 0.0 | rn-computacao-c00721 (0.2263/semantic_similarity) | rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706, rn-computacao-c00698, rn-computacao-c00689 |
| k09 | RNHIST08 história local patrimônio | rn-ef | True | True | 1.0 | 0.4 | rn-em-c00185 (0.328/semantic_similarity) | rn-em-c00185, rn-computacao-c00044, rn-em-c00105, rn-ef-c00180, rn-computacao-c00217 |
| k10 | rn-hist-08 história comunidade | rn-ef | True | True | 1.0 | 0.6 | bncc-geral-c00294 (0.5453/hybrid) | bncc-geral-c00294, bncc-geral-c00287, rn-ef-c00105, rn-ef-c00180, rn-em-c00103 |
| m01 | potiguar ensino médio | rn-em | True | True | 1.0 | 1.0 | rn-em-c00035 (1.0/semantic_similarity) | rn-em-c00035, rn-em-c00030, rn-em-c00011, rn-em-c00009, rn-em-c00001 |
| m02 | computação anos iniciais | rn-computacao | True | True | 1.0 | 1.0 | rn-computacao-c00750 (0.2397/semantic_similarity) | rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730, rn-computacao-c00616, rn-computacao-c00607 |
| m03 | caatinga rio grande do norte | rn-ef | True | True | 1.0 | 0.8 | rn-ef-c00010 (0.7247/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-computacao-c00081, rn-ef-c00042 |
| m04 | projeto de vida itinerários ensino médio potiguar | rn-em | True | True | 1.0 | 1.0 | rn-em-c00006 (0.8107/semantic_similarity) | rn-em-c00006, rn-em-c00208, rn-em-c00020, rn-em-c00000, rn-em-c00224 |
| m05 | domínios morfoclimáticos potiguares 8 ano | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.5158/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-computacao-c00081, rn-ef-c00042 |
| m06 | teias alimentares ecossistemas RN ensino médio | rn-em | True | False | 0.0 | 0.0 | rn-em-c00035 (0.5972/semantic_similarity) | rn-em-c00035, rn-em-c00030, rn-em-c00011, rn-em-c00009, rn-em-c00001 |
| m07 | filosofia mito lógos grécia ensino médio potiguar | rn-em | True | False | 0.0 | 0.0 | rn-em-c00006 (0.7614/semantic_similarity) | rn-em-c00006, rn-em-c00000, rn-em-c00014, rn-em-c00035, rn-em-c00209 |
| m08 | realidade aumentada anos iniciais potiguar | rn-computacao | True | False | 0.0 | 0.0 | bncc-geral-c00120 (0.6985/semantic_similarity) | bncc-geral-c00120, rn-computacao-c00030, rn-computacao-c00073, rn-computacao-c00597, rn-computacao-c00697 |
| m09 | números decimais 5 ano potiguar | rn-ef | False | True | 1.0 | 1.0 | bncc-geral-c00114 (0.4117/semantic_similarity) | bncc-geral-c00114, bncc-geral-c00295, bncc-geral-c00153, bncc-geral-c00287, bncc-geral-c00296 |
| m10 | história local comunidade patrimônio RN | rn-ef | True | True | 0.3333 | 0.4 | rn-ef-c00105 (0.494/semantic_similarity) | rn-ef-c00105, rn-em-c00103, rn-ef-c00110, rn-ef-c00118, rn-ef-c00115 |

> TODO índice novo: re-executar com o backend vetorial novo via `run_eval(search_fn=...)` e comparar deltas contra este baseline.
