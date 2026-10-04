# Baseline RAG — BNCCSemanticEngine (TF-IDF em memória)

Golden: `tests/rag_golden.jsonl` (n=25) | k=5 | backend: `BNCCSemanticEngine.search (baseline, sem índice novo)`

## Resumo

- cat_hit@5 (categoria esperada no top-5): **0.92**
- kw_hit@5 (keyword esperada no top-5): **0.88**
- MRR (primeira keyword): **0.83**
- precision@5 (fração do top-5 com keyword): **0.512**
- latência média por query: **225.36 ms**

## Por categoria esperada

| categoria | n | cat_hit@5 | kw_hit@5 | MRR |
|---|---|---|---|---|
| bncc-geral | 10 | 1.0 | 0.9 | 0.775 |
| bncc-computacao | 4 | 1.0 | 0.75 | 0.75 |
| rn-ef | 5 | 0.6 | 0.8 | 0.8 |
| rn-computacao | 3 | 1.0 | 1.0 | 1.0 |
| rn-em | 3 | 1.0 | 1.0 | 1.0 |

## Por item

| id | query | esperado | cat_hit@5 | kw_hit@5 | MRR | P@5 | top1 (score/match) | top5 |
|---|---|---|---|---|---|---|---|---|
| g01 | fotossíntese e cadeia alimentar no 4º ano | bncc-geral | True | True | 0.5 | 0.2 | RNCNBIO007 (0.1426/semantic_similarity) | RNCNBIO007, EF04CI04, EF04CI05, RNCNBIO004, RNCNBIO001 |
| g02 | impactos da revolução industrial na produção e circulação de produtos | bncc-geral | True | True | 1.0 | 1.0 | EF08HI03 (0.6104/hybrid) | EF08HI03, EF09GE10, RNCHHIS027, RNLGART009, EM13LGG101 |
| g03 | situações de compra e venda e sistema monetário brasileiro no 4º ano | bncc-geral | True | True | 1.0 | 1.0 | EF04MA25 (0.3046/semantic_similarity) | EF04MA25, EF01MA19, EF02MA20, EF04MA10, EF03MA24 |
| g04 | frações e números racionais equivalência e comparação | bncc-geral | True | True | 1.0 | 0.8 | EF06MA10 (0.2752/hybrid) | EF06MA10, EF05MA04, EF06MA08, EF05MA05, EF06MA15 |
| g05 | alfabetização consciência fonológica leitura e escrita no 1º ano | bncc-geral | True | True | 1.0 | 1.0 | RNLGPOR029 (0.0817/semantic_similarity) | RNLGPOR029, EF08LI13-8ANO, EF08LI06-8ANO, EF08LI16-8ANO, EF08LI09-8ANO |
| g06 | ciclo da água e estados físicos da matéria | bncc-geral | True | True | 0.25 | 0.2 | EF05CI02 (0.1459/semantic_similarity) | EF05CI02, RNCNBIO004, EF04CI05, RNLGESP044, EF04CI03 |
| g07 | corpo humano sistema digestório e nutrição | bncc-geral | True | False | 0.0 | 0.0 | RNLGEDF004 (0.1189/semantic_similarity) | RNLGEDF004, EF06CI10-6ANO, EF06CI03-6ANO, EF06CI13-6ANO, EF06CI06-6ANO |
| g08 | coleta de dados tabelas e gráficos probabilidade nos anos iniciais | bncc-geral | True | True | 1.0 | 1.0 | EF01MA21 (0.1177/semantic_similarity) | EF01MA21, EF02MA23, RNMAT056, EF03MA26, EF05MA24 |
| g09 | porcentagens aplicação de percentuais e educação financeira | bncc-geral | True | True | 1.0 | 0.2 | EF09MA05 (0.2937/hybrid) | EF09MA05, RNCHHIS050, EF04MA25, EF03MA24, RNCHGEO010 |
| g10 | lugares de vivência mapas e localização geográfica no 1º ano | bncc-geral | True | True | 1.0 | 1.0 | RNCHGEO020 (0.1748/semantic_similarity) | RNCHGEO020, EF01GE01, EF06GE01, EF01GE10, EF01MA11 |
| r01 | domínios morfoclimáticos potiguares caatinga e litoral | rn-ef | True | True | 1.0 | 0.4 | RN-GEO-08 (0.401/hybrid) | RN-GEO-08, RNCHGEO009, RNCNFIS009, RNCHHIS031, EF05HI01-5ANO |
| r02 | ocupação territorial e formação socioespacial do Rio Grande do Norte | rn-ef | True | True | 1.0 | 0.8 | RN-HIST-08 (0.2444/semantic_similarity) | RN-HIST-08, RNCHHIS008, EF05HI01-5ANO, EF05HI08-5ANO, RNCHGEO001 |
| r03 | operações com frações e decimais no 6º ano referencial potiguar | rn-ef | False | True | 1.0 | 0.6 | EF06MA10 (0.12/semantic_similarity) | EF06MA10, EF07MA10, EF06MA15, EF06MA11, EF05MA05 |
| r04 | números decimais leitura escrita e comparação no 5º ano potiguar | rn-ef | False | False | 0.0 | 0.0 | EI01EF08 (0.0764/semantic_similarity) | EI01EF08, EI03EF07, RNLGPOR032, EI02EF08, EF04LP01 |
| r05 | história local da comunidade patrimônio e memória no Rio Grande do Norte | rn-ef | True | True | 1.0 | 0.4 | EF05HI11 (0.1744/semantic_similarity) | EF05HI11, RNLGPOR005, EF05HI01-5ANO, EF05HI08-5ANO, EF05HI04-5ANO |
| r06 | teias alimentares fluxos de matéria e energia nos ecossistemas do RN | rn-em | True | True | 1.0 | 0.4 | RNCNBIO004 (0.8097/hybrid) | RNCNBIO004, EF05CI02, EF04CI05, RNLGESP044, EF04CI04 |
| r07 | filosofia passagem do mito ao lógos na grécia antiga ensino médio | rn-em | True | True | 1.0 | 0.2 | RNCHFIL002 (0.6293/semantic_similarity) | RNCHFIL002, RNCHFIL001, RNCHFIL020, RNCHFIL008 |
| r08 | itinerários formativos projeto de vida ensino médio potiguar | rn-em | True | True | 1.0 | 0.6 | RNLGPOR023 (0.195/semantic_similarity) | RNLGPOR023, RNLGEDF002, RNLGESP034, RNMAT065, EM13CO05 |
| c01 | pensamento computacional algoritmo decomposição e padrões 6º ano | bncc-computacao | True | False | 0.0 | 0.0 | EM13CO19 (0.1127/semantic_similarity) | EM13CO19, EM13CO21, EM13CO25, RNLGESP045, EM13CO13 |
| c02 | EI03CO01 padrão de repetição em sequência de sons e movimentos | bncc-computacao | True | True | 1.0 | 0.2 | EI03CO01 (1.0/exact_code) | EI03CO01 |
| c03 | representação e consulta a dados em formato tabular ensino médio | bncc-computacao | True | True | 1.0 | 0.6 | EM13CO13 (0.3311/semantic_similarity) | EM13CO13, RNLGING031, EF06CO11RN, EF04CO09RN, EF07CO12RN |
| c04 | limites da computação o que pode ou não ser automatizado | bncc-computacao | True | True | 1.0 | 0.2 | EM13CO05 (0.2461/hybrid) | EM13CO05, RNMAT067, EF01CO02, EF06MA23, EF06CO02 |
| c05 | imagens e objetos digitais que interagem com o ambiente real 1º ano | rn-computacao | True | True | 1.0 | 0.2 | EF01CO08RN (0.4107/semantic_similarity) | EF01CO08RN, EF02CO07RN, EF07CO13RN, EF04CO10RN, EF06CO12RN |
| c06 | inteligência artificial aprende com dados 4º ano potiguar | rn-computacao | True | True | 1.0 | 0.8 | EF04CO09RN (0.3636/semantic_similarity) | EF04CO09RN, EF07CO12RN, RNLGING031, EF06CO11RN, EF08CO12RN |
| c07 | experiências de realidade aumentada com mediação nos anos iniciais | rn-computacao | True | True | 1.0 | 1.0 | EF02CO07RN (0.2582/semantic_similarity) | EF02CO07RN, EF07CO13RN, EF01CO08RN, EF04CO10RN, EF06CO12RN |

> TODO índice novo: re-executar com o backend vetorial novo via `run_eval(search_fn=...)` e comparar deltas contra este baseline.
