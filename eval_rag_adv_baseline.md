# Baseline RAG — BNCCSemanticEngine (TF-IDF em memória)

Golden: `tests/rag_golden.jsonl` (n=40) | k=5 | backend: `BNCCSemanticEngine.search (baseline, sem índice novo)`

## Resumo

- cat_hit@5 (categoria esperada no top-5): **0.875**
- kw_hit@5 (keyword esperada no top-5): **0.9**
- MRR (primeira keyword): **0.8258**
- precision@5 (fração do top-5 com keyword): **0.595**
- latência média por query: **193.11 ms**

## Por categoria esperada

| categoria | n | cat_hit@5 | kw_hit@5 | MRR |
|---|---|---|---|---|
| bncc-geral | 14 | 1.0 | 0.9286 | 0.8 |
| bncc-computacao | 8 | 1.0 | 0.875 | 0.875 |
| rn-ef | 8 | 0.5 | 1.0 | 0.8542 |
| rn-computacao | 5 | 0.8 | 0.8 | 0.8 |
| rn-em | 5 | 1.0 | 0.8 | 0.8 |

## Por item

| id | query | esperado | cat_hit@5 | kw_hit@5 | MRR | P@5 | top1 (score/match) | top5 |
|---|---|---|---|---|---|---|---|---|
| t01 | fotossintese e cadeia alimentar 4 ano | bncc-geral | True | True | 0.5 | 0.2 | RNCNBIO007 (0.1508/semantic_similarity) | RNCNBIO007, EF04CI04, EF04CI05, RNCNBIO004, RNCNBIO001 |
| t02 | algoritimo decomposicao e padroes 6 ano | bncc-computacao | True | True | 1.0 | 0.6 | RNMAT067 (0.182/semantic_similarity) | RNMAT067, EF01CO02, EF06MA23, EF06CO02, EF69CO02 |
| t03 | matamatica fracoes e numeros racionais | bncc-geral | True | True | 1.0 | 0.8 | EF06MA10 (0.129/semantic_similarity) | EF06MA10, EF06MA15, EF05MA05, EF07MA10, EF07MA08 |
| t04 | revolucao industrial producao e circulacao de produtus | bncc-geral | True | True | 1.0 | 1.0 | EF08HI03 (0.437/semantic_similarity) | EF08HI03, RNCHHIS027, RNLGART009, EF09GE10, EM13LGG101 |
| t05 | alfabetizacao conciecia fonologica leitura 1 ano | bncc-geral | True | True | 0.2 | 0.2 | EF04LP01 (0.1792/semantic_similarity) | EF04LP01, EF35LP13, EF05LP01, EF01LP02, EF02LP24-2ANO |
| t06 | siklo da augua evaporacao estados fisicos | bncc-geral | True | True | 0.5 | 0.2 | EF05CI02 (0.2226/semantic_similarity) | EF05CI02, RNLGESP044, EF04CI03, EF09CI01, RNCNBIO002 |
| t07 | corpo umano sistema digestorio nutricao | bncc-geral | True | False | 0.0 | 0.0 | EF06CI10-6ANO (0.12/semantic_similarity) | EF06CI10-6ANO, EF06CI03-6ANO, EF06CI13-6ANO, EF06CI06-6ANO, EF06CI12-6ANO |
| t08 | coleta de dadus tabelas e graficos | bncc-geral | True | True | 1.0 | 1.0 | RNMAT056 (0.1064/semantic_similarity) | RNMAT056, EF02MA23, EM13LP33, EF01MA21, EF07MA36 |
| t09 | itenerarios formativos projeto de vida ensino medio | rn-em | True | True | 1.0 | 0.4 | RNLGPOR023 (0.2201/semantic_similarity) | RNLGPOR023, RNLGEDF002, RNMAT065, EM13CO05, RNLGEDF003 |
| t10 | inteligencia artificial aprende com dadus 4 ano | rn-computacao | True | True | 1.0 | 1.0 | EF04CO09RN (0.318/semantic_similarity) | EF04CO09RN, EF07CO12RN, EF06CO11RN, RNCHSOC011, EF08CO12RN |
| v01 | água | bncc-geral | True | True | 1.0 | 1.0 | EF05CI02 (0.6039/exact_phrase) | EF05CI02, EF04CI03, RNCNBIO002, EF05CI03, RNCNQUI013 |
| v02 | números | bncc-geral | True | True | 1.0 | 1.0 | EF05MA27 (0.519/exact_phrase) | EF05MA27, EF05MA28, EF05MA15-5ANO, EF05MA22-5ANO, EF05MA08-5ANO |
| v03 | história | rn-ef | False | True | 1.0 | 1.0 | RNLGART011 (0.5286/exact_phrase) | RNLGART011, RNCHHIS022, EF03HI08-3ANO, EF03HI01-3ANO, EF03HI05-3ANO |
| v04 | corpo humano | bncc-geral | True | True | 1.0 | 1.0 | EF01CI02 (0.49/exact_phrase) | EF01CI02, EF01CI08, EF01CI07, EF01CI01-1ANO, EF01CI05-1ANO |
| v05 | mapas | bncc-geral | True | True | 1.0 | 1.0 | RNCHGEO020 (0.6043/exact_phrase) | RNCHGEO020, EF01GE09, EF01GE08, EF02GE09, EF02GE08 |
| v06 | frações | bncc-geral | True | True | 1.0 | 1.0 | EF07MA08 (0.5011/exact_phrase) | EF07MA08, EF05MA04, EF06MA07, EF06MA10, EF05MA03 |
| v07 | alfabetização | bncc-geral | True | True | 1.0 | 1.0 | EF02LP08 (0.3806/exact_phrase) | EF02LP08, EF01LP12, EF01LP07, EF01LP06, EF01LP09 |
| v08 | algoritmos | bncc-computacao | True | True | 1.0 | 1.0 | RNCHSOC022 (0.6095/exact_phrase) | RNCHSOC022, RNMAT067, EF08CO03, EM13CO03, EF06CO02 |
| v09 | juros percentuais | bncc-geral | True | True | 1.0 | 0.4 | EF09MA05 (0.1135/semantic_similarity) | EF09MA05, RNCHGEO010, RNMAT004, EF05CI05, RNMAT022 |
| v10 | caatinga | rn-ef | True | True | 1.0 | 0.6 | RN-GEO-08 (0.5785/exact_phrase) | RN-GEO-08, RNCNBIO003, EF07GE11, RNCNFIS009, RNCHHIS031 |
| k01 | EF15CO02 algoritmo decomposição e padrões | bncc-computacao | True | True | 1.0 | 0.2 | EF15CO02 (1.0/exact_code) | EF15CO02, EM13CO19, EM13CO21, RNLGESP045, EM13CO25 |
| k02 | ef15co02 algoritmo decomposicao | bncc-computacao | True | True | 1.0 | 0.2 | EF15CO02 (1.0/exact_code) | EF15CO02, EM13CO19, EM13CO21, RNLGESP045, EM13CO25 |
| k03 | EF15CO pensamento computacional | bncc-computacao | True | False | 0.0 | 0.0 | EF15CO14RN (0.92/code_prefix) | EF15CO14RN, EF15CO12RN, EF15CO11RN, EF15CO09, EF15CO08 |
| k04 | EI03CO01 padrão de repetição sons e movimentos | bncc-computacao | True | True | 1.0 | 0.6 | EI03CO01 (1.0/exact_code) | EI03CO01, RNLGPOR032, EF06CO02, EF69CO02, RNMAT055 |
| k05 | EM13CO05 limites da computação automatizado | bncc-computacao | True | True | 1.0 | 0.2 | EM13CO05 (1.0/exact_code) | EM13CO05, RNMAT067, EF01CO02, EF06MA23, EF06CO02 |
| k06 | em13co13 dados formato tabular | bncc-computacao | True | True | 1.0 | 0.6 | EM13CO13 (1.0/exact_code) | EM13CO13, RNLGING031, EF06CO11RN, EF04CO09RN, EF07CO12RN |
| k07 | EF01CO08RN objetos digitais ambiente real | rn-computacao | True | True | 1.0 | 0.2 | EF01CO08RN (1.0/exact_code) | EF01CO08RN, EF02CO07RN, EF07CO13RN, EF04CO10RN, EF06CO12RN |
| k08 | ef04co09rn inteligência artificial dados | rn-computacao | True | True | 1.0 | 0.8 | EF04CO09RN (1.0/exact_code) | EF04CO09RN, RNLGING031, EF06CO11RN, EF07CO12RN, EF08CO12RN |
| k09 | RNHIST08 história local patrimônio | rn-ef | False | True | 1.0 | 1.0 | EF02HI03-2ANO (0.1361/semantic_similarity) | EF02HI03-2ANO, EF03HI09-3ANO, EF03HI02-3ANO, EF02HI06-2ANO, EF02HI08-2ANO |
| k10 | rn-hist-08 história comunidade | rn-ef | True | True | 0.3333 | 0.6 | RN-HIST-08 (1.0/exact_code) | RN-HIST-08, RNLGING028, EF02HI06-2ANO, EF02HI09-2ANO, EF02HI02-2ANO |
| m01 | potiguar ensino médio | rn-em | True | False | 0.0 | 0.0 | RNMAT065 (0.1094/semantic_similarity) | RNMAT065, EM13CO05, EF06HI07, EF06HI06, EF06HI15 |
| m02 | computação anos iniciais | rn-computacao | False | False | 0.0 | 0.0 | RNMAT067 (0.1663/semantic_similarity) | RNMAT067, EF01CO02, RNMAT070, EF06MA23, EF06CO02 |
| m03 | caatinga rio grande do norte | rn-ef | True | True | 1.0 | 1.0 | RNCHHIS008 (0.253/semantic_similarity) | RNCHHIS008, RN-GEO-08, RN-HIST-08, EF05HI01-5ANO, EF05HI08-5ANO |
| m04 | projeto de vida itinerários ensino médio potiguar | rn-em | True | True | 1.0 | 0.6 | RNLGPOR023 (0.195/semantic_similarity) | RNLGPOR023, RNLGEDF002, RNLGESP034, RNMAT065, EM13CO05 |
| m05 | domínios morfoclimáticos potiguares 8 ano | rn-ef | True | True | 1.0 | 0.4 | RN-GEO-08 (0.246/semantic_similarity) | RN-GEO-08, RNCHGEO009, RNCNFIS009, RNCHHIS031, EF05HI01-5ANO |
| m06 | teias alimentares ecossistemas RN ensino médio | rn-em | True | True | 1.0 | 0.4 | RNCNBIO004 (0.3546/semantic_similarity) | RNCNBIO004, RNMAT065, EM13CO05, RNCNBIO007 |
| m07 | filosofia mito lógos grécia ensino médio potiguar | rn-em | True | True | 1.0 | 0.2 | RNCHFIL002 (0.4928/semantic_similarity) | RNCHFIL002, RNCHFIL001, RNCHFIL020, RNCHFIL008, RNCHFIL012 |
| m08 | realidade aumentada anos iniciais potiguar | rn-computacao | True | True | 1.0 | 1.0 | EF01CO08RN (0.1716/semantic_similarity) | EF01CO08RN, EF02CO07RN, EF07CO13RN, EF04CO10RN, EF06CO12RN |
| m09 | números decimais 5 ano potiguar | rn-ef | False | True | 1.0 | 0.8 | EF06MA10 (0.1257/semantic_similarity) | EF06MA10, EF05MA05, EF07MA10, EF06MA15, EF07MA08 |
| m10 | história local comunidade patrimônio RN | rn-ef | False | True | 0.5 | 0.6 | RNLGING028 (0.3275/semantic_similarity) | RNLGING028, EF03HI05-3ANO, RNLGPOR005, EF02HI06-2ANO, EF02HI09-2ANO |

> TODO índice novo: re-executar com o backend vetorial novo via `run_eval(search_fn=...)` e comparar deltas contra este baseline.
