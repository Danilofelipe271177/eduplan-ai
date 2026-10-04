# Eval RAG — backend `corpus` (RagIndex corpus)

Golden: `tests/rag_golden.jsonl` (n=40) | k=5 | backend: `RagIndex.search (corpus data/rag_corpus/corpus_chunks.jsonl, 4270 chunks)`

## Resumo

- cat_hit@5 (categoria esperada no top-5): **0.875**
- kw_hit@5 (keyword esperada no top-5): **0.7**
- MRR (primeira keyword): **0.6396**
- precision@5 (fração do top-5 com keyword): **0.545**
- latência média por query: **66.59 ms**

## Por categoria esperada

| categoria | n | cat_hit@5 | kw_hit@5 | MRR |
|---|---|---|---|---|
| bncc-geral | 14 | 0.7857 | 0.6429 | 0.6429 |
| bncc-computacao | 8 | 0.875 | 0.875 | 0.7812 |
| rn-ef | 8 | 0.875 | 0.75 | 0.6042 |
| rn-computacao | 5 | 1.0 | 0.6 | 0.5 |
| rn-em | 5 | 1.0 | 0.6 | 0.6 |

## Por item

| id | query | esperado | cat_hit@5 | kw_hit@5 | MRR | P@5 | top1 (score/match) | top5 |
|---|---|---|---|---|---|---|---|---|
| t01 | fotossintese e cadeia alimentar 4 ano | bncc-geral | True | False | 0.0 | 0.0 | rn-em-c00095 (0.2712/semantic_similarity) | rn-em-c00095, rn-em-c00082, rn-em-c00214, bncc-geral-c00179, rn-ef-c00627 |
| t02 | algoritimo decomposicao e padroes 6 ano | bncc-computacao | False | False | 0.0 | 0.0 | rn-computacao-c00750 (0.2458/semantic_similarity) | rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730, rn-computacao-c00616, rn-computacao-c00607 |
| t03 | matamatica fracoes e numeros racionais | bncc-geral | True | False | 0.0 | 0.0 | rn-computacao-c00631 (0.1978/semantic_similarity) | rn-computacao-c00631, rn-computacao-c00656, rn-computacao-c00348, bncc-geral-c00295, rn-computacao-c00401 |
| t04 | revolucao industrial producao e circulacao de produtus | bncc-geral | False | True | 1.0 | 1.0 | rn-em-c00727 (0.107/semantic_similarity) | rn-em-c00727, rn-em-c00329, rn-em-c00259, rn-em-c00517, rn-em-c00260 |
| t05 | alfabetizacao conciecia fonologica leitura 1 ano | bncc-geral | True | True | 1.0 | 0.8 | bncc-geral-c00435 (0.1714/semantic_similarity) | bncc-geral-c00435, bncc-geral-c00445, bncc-geral-c00438, bncc-geral-c00403, rn-ef-c01091 |
| t06 | siklo da augua evaporacao estados fisicos | bncc-geral | False | False | 0.0 | 0.0 | rn-ef-c00083 (0.076/semantic_similarity) | rn-ef-c00083, rn-em-c00197, rn-ef-c00017, rn-ef-c00006, rn-ef-c00024 |
| t07 | corpo umano sistema digestorio nutricao | bncc-geral | True | True | 1.0 | 0.6 | bncc-geral-c00144 (0.176/semantic_similarity) | bncc-geral-c00144, bncc-geral-c00148, rn-computacao-c00684, bncc-geral-c00233, bncc-geral-c00235 |
| t08 | coleta de dadus tabelas e graficos | bncc-geral | True | True | 1.0 | 1.0 | rn-computacao-c00320 (0.0977/semantic_similarity) | rn-computacao-c00320, rn-computacao-c00675, rn-computacao-c00666, bncc-geral-c00710, bncc-geral-c00703 |
| t09 | itenerarios formativos projeto de vida ensino medio | rn-em | True | True | 1.0 | 1.0 | rn-em-c00208 (0.5722/semantic_similarity) | rn-em-c00208, rn-em-c00020, rn-em-c00224, rn-em-c00035, rn-em-c00028 |
| t10 | inteligencia artificial aprende com dadus 4 ano | rn-computacao | True | True | 0.5 | 0.6 | rn-computacao-c00014 (0.078/semantic_similarity) | rn-computacao-c00014, rn-ef-c00195, rn-computacao-c00134, rn-computacao-c00125, rn-computacao-c00220 |
| v01 | água | bncc-geral | False | True | 1.0 | 1.0 | rn-computacao-c00478 (0.4625/exact_phrase) | rn-computacao-c00478, rn-computacao-c00409, rn-computacao-c00630, rn-computacao-c00639, rn-computacao-c00633 |
| v02 | números | bncc-geral | True | True | 1.0 | 1.0 | rn-computacao-c00348 (0.5449/exact_phrase) | rn-computacao-c00348, bncc-geral-c00295, rn-computacao-c00401, rn-computacao-c00676, bncc-geral-c00296 |
| v03 | história | rn-ef | True | True | 1.0 | 1.0 | bncc-geral-c00019 (0.5783/exact_phrase) | bncc-geral-c00019, rn-ef-c00051, rn-ef-c00180, rn-computacao-c00683, rn-computacao-c00167 |
| v04 | corpo humano | bncc-geral | True | True | 1.0 | 0.8 | bncc-geral-c00144 (0.5795/exact_phrase) | bncc-geral-c00144, bncc-geral-c00148, rn-computacao-c00684, rn-computacao-c00678, rn-em-c00228 |
| v05 | mapas | bncc-geral | True | True | 1.0 | 1.0 | rn-computacao-c00531 (0.4598/exact_phrase) | rn-computacao-c00531, bncc-geral-c00894, bncc-geral-c00887, rn-computacao-c00558, rn-computacao-c00568 |
| v06 | frações | bncc-geral | True | False | 0.0 | 0.0 | rn-computacao-c00631 (0.2203/semantic_similarity) | rn-computacao-c00631, rn-computacao-c00656, rn-computacao-c00623, bncc-geral-c00156, rn-computacao-c00651 |
| v07 | alfabetização | bncc-geral | True | True | 1.0 | 1.0 | bncc-geral-c00403 (0.5047/exact_phrase) | bncc-geral-c00403, bncc-geral-c00375, rn-computacao-c00357, bncc-geral-c00404, rn-computacao-c00337 |
| v08 | algoritmos | bncc-computacao | True | True | 1.0 | 1.0 | rn-computacao-c00610 (0.5632/exact_phrase) | rn-computacao-c00610, rn-computacao-c00478, rn-computacao-c00619, rn-computacao-c00487, bncc-computacao-c00193 |
| v09 | juros percentuais | bncc-geral | True | False | 0.0 | 0.0 | rn-em-c00134 (0.0783/semantic_similarity) | rn-em-c00134, rn-em-c00101, rn-em-c00085, bncc-geral-c00054, rn-em-c00108 |
| v10 | caatinga | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.4449/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-ef-c00042, rn-computacao-c00081 |
| k01 | EF15CO02 algoritmo decomposição e padrões | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706 |
| k02 | ef15co02 algoritmo decomposicao | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00196 (1.0/exact_code) | bncc-computacao-c00196, bncc-computacao-c00193, rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706 |
| k03 | EF15CO pensamento computacional | bncc-computacao | True | True | 0.25 | 0.4 | bncc-computacao-c00208 (0.92/code_prefix) | bncc-computacao-c00208, bncc-computacao-c00207, bncc-computacao-c00204, bncc-computacao-c00196, bncc-computacao-c00193 |
| k04 | EI03CO01 padrão de repetição sons e movimentos | bncc-computacao | True | True | 1.0 | 1.0 | rn-computacao-c00235 (1.0/exact_code) | rn-computacao-c00235, rn-computacao-c00229, bncc-computacao-c00018, bncc-computacao-c00015, rn-computacao-c00237 |
| k05 | EM13CO05 limites da computação automatizado | bncc-computacao | True | True | 1.0 | 1.0 | bncc-computacao-c00351 (1.0/exact_code) | bncc-computacao-c00351, bncc-computacao-c00348, rn-computacao-c00750, rn-computacao-c00740, rn-computacao-c00730 |
| k06 | em13co13 dados formato tabular | bncc-computacao | True | True | 1.0 | 0.4 | bncc-computacao-c00375 (1.0/exact_code) | bncc-computacao-c00375, bncc-computacao-c00372, rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706 |
| k07 | EF01CO08RN objetos digitais ambiente real | rn-computacao | True | True | 1.0 | 0.4 | rn-computacao-c00203 (0.0968/semantic_similarity) | rn-computacao-c00203, rn-computacao-c00112, rn-ef-c01233, rn-ef-c01226, rn-ef-c01219 |
| k08 | ef04co09rn inteligência artificial dados | rn-computacao | True | False | 0.0 | 0.0 | rn-computacao-c00721 (0.2263/semantic_similarity) | rn-computacao-c00721, rn-computacao-c00714, rn-computacao-c00706, rn-computacao-c00698, rn-computacao-c00689 |
| k09 | RNHIST08 história local patrimônio | rn-ef | True | True | 1.0 | 0.4 | rn-em-c00185 (0.0784/semantic_similarity) | rn-em-c00185, rn-em-c00105, rn-computacao-c00044, rn-ef-c00180, rn-computacao-c00217 |
| k10 | rn-hist-08 história comunidade | rn-ef | True | True | 0.5 | 0.6 | rn-ef-c00105 (0.2429/semantic_similarity) | rn-ef-c00105, rn-ef-c00180, rn-em-c00103, rn-em-c00085, rn-ef-c00164 |
| m01 | potiguar ensino médio | rn-em | True | True | 1.0 | 1.0 | rn-em-c00035 (0.8795/hybrid) | rn-em-c00035, rn-em-c00030, rn-em-c00011, rn-em-c00009, rn-em-c00001 |
| m02 | computação anos iniciais | rn-computacao | True | True | 1.0 | 1.0 | rn-computacao-c00030 (0.334/hybrid) | rn-computacao-c00030, rn-computacao-c00597, rn-computacao-c00615, rn-computacao-c00720, rn-computacao-c00697 |
| m03 | caatinga rio grande do norte | rn-ef | True | True | 1.0 | 0.8 | rn-ef-c00010 (0.5261/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-ef-c00042, rn-computacao-c00081 |
| m04 | projeto de vida itinerários ensino médio potiguar | rn-em | True | True | 1.0 | 1.0 | rn-em-c00006 (0.4107/semantic_similarity) | rn-em-c00006, rn-em-c00208, rn-em-c00020, rn-em-c00038, rn-em-c00226 |
| m05 | domínios morfoclimáticos potiguares 8 ano | rn-ef | True | False | 0.0 | 0.0 | rn-ef-c00010 (0.3002/semantic_similarity) | rn-ef-c00010, rn-ef-c00014, rn-em-c00214, rn-ef-c00042, rn-computacao-c00081 |
| m06 | teias alimentares ecossistemas RN ensino médio | rn-em | True | False | 0.0 | 0.0 | rn-em-c00035 (0.1972/semantic_similarity) | rn-em-c00035, bncc-computacao-c00344, bncc-computacao-c00350, rn-ef-c00077, rn-em-c00030 |
| m07 | filosofia mito lógos grécia ensino médio potiguar | rn-em | True | False | 0.0 | 0.0 | rn-em-c00006 (0.3614/semantic_similarity) | rn-em-c00006, rn-em-c00000, rn-em-c00014, rn-em-c00035, rn-em-c00209 |
| m08 | realidade aumentada anos iniciais potiguar | rn-computacao | True | False | 0.0 | 0.0 | rn-computacao-c00030 (0.2071/semantic_similarity) | rn-computacao-c00030, bncc-geral-c00120, rn-computacao-c00073, rn-computacao-c00597, rn-computacao-c00697 |
| m09 | números decimais 5 ano potiguar | rn-ef | False | True | 1.0 | 0.8 | rn-computacao-c00656 (0.1448/semantic_similarity) | rn-computacao-c00656, rn-computacao-c00631, rn-computacao-c00651, rn-computacao-c00348, bncc-geral-c00114 |
| m10 | história local comunidade patrimônio RN | rn-ef | True | True | 0.3333 | 0.4 | rn-ef-c00105 (0.2383/semantic_similarity) | rn-ef-c00105, rn-em-c00103, rn-ef-c00110, rn-ef-c00118, rn-ef-c00115 |

> TODO índice novo: re-executar com o backend vetorial novo via `run_eval(search_fn=...)` e comparar deltas contra este baseline.
