# Atribuição e proveniência dos dados

O código deste projeto está sob licença MIT (ver `LICENSE`). Os **dados**
embarcados em `bncc_mcp/data/` têm origem e condições próprias, descritas abaixo.

## Base Nacional Comum Curricular (BNCC)

- **Fonte:** Ministério da Educação (MEC) — BNCC, versão final homologada.
- **Campos:** código, etapa, ano/faixa, componente, campo de experiência,
  enunciado da habilidade, unidade temática, objeto de conhecimento.
- **Condição:** a BNCC é ato normativo oficial. No Brasil, textos de atos
  normativos não são protegidos por direito autoral (Lei nº 9.610/98, art. 8º,
  inciso IV), sendo de livre utilização.

## Auditoria e correção do catálogo (bncc-dados)

- **Fonte de conferência:** [bncc-dev/bncc-dados](https://github.com/bncc-dev/bncc-dados)
  (bncc.dev, mantido pela Profy), commit `9c26897`, versão `dados-2026.08`.
- **Uso (2026-12-23):** auditoria do catálogo contra as 1.721 aprendizagens
  oficiais (1.580 BNCC 2018 + 141 Computação 2022); exclusão de 1.302
  registros sintéticos etiquetados como BNCC; correção de 12 enunciados de
  Língua Portuguesa e do componente dos 54 registros `EM13LP`; snapshot de
  códigos oficiais versionado em `tests/fixtures/bncc_oficiais_snapshot.json`
  como trava de CI (sem dependência viva em produção).
- **Condição:** os dados do bncc-dados estão sob
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br) —
  crédito a **bncc.dev (mantido pela Profy)**, com link para o repositório.
  Os textos normativos da BNCC em si são atos oficiais de livre utilização
  (Lei nº 9.610/98, art. 8º, inciso IV); a licença cobre a compilação,
  estruturação e curadoria do bncc-dados.

## Conteúdo complementar da DocenteIA (campo `conteudo_complementar`)

- **Retirada (2027-01-01):** a camada de priorização do Mapa de Foco e os
  textos pedagógicos do Instituto Reúna (`fonte=reuna`, 1.765 registros)
  foram removidos do catálogo, da interface, da API e do MCP por decisão
  do mantenedor (escopo B). Nenhum texto do Instituto Reúna permanece nos
  dados embarcados; a trava é `tests/retirada_mapa_foco_test.py` e a
  regeneração é `scripts/retirar_mapa_foco.py`. Cópias em planos antigos
  salvos pelo professor não foram migradas.
- **O que fica:** 565 textos complementares produzidos pelo próprio
  projeto (`conteudo_complementar.fonte = "eduplan_complementar"`),
  gerados de forma determinística e reproduzível (sem modelo de
  linguagem, sem custo) — bullets `•` nos objetivos e comentário
  pedagógico com etapa, componente e metodologias ativas — com
  `gerado_em` (data ISO) em cada registro.
- **Rótulo no modal:** "(Conteúdo complementar DocenteIA)", com a nota de
  que o texto oficial da habilidade é o enunciado curricular. Habilidade
  sem conteúdo complementar não exibe as seções.
- **Licença do complemento:** obra deste projeto, sob a mesma licença
  MIT do código (`LICENSE`).

## Computação — complemento à BNCC

- **Fonte primária:** *"Computação — Complemento à BNCC"*, [anexo ao Parecer
  CNE/CEB nº 2/2022 (MEC)](https://portal.mec.gov.br/index.php?option=com_docman&view=download&alias=236791-anexo-ao-parecer-cneceb-n-2-2022-bncc-computacao&category_slug=fevereiro-2022-pdf&Itemid=30192).
  Como ato normativo, o texto da norma é de livre utilização (Lei nº
  9.610/98, art. 8º, inciso IV).
- **Transcrição/adaptação utilizada (`bncc_comp.csv`):** obtida em
  [computacional.com.br/bncc](https://www.computacional.com.br/bncc/), de
  autoria do **Prof. Christian Brackmann / Instituto Federal Farroupilha
  (IFFAR)**, com conteúdo sob licença
  [**CC BY-NC-SA 4.0**](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br).
- **Campos:** código, etapa, ano/faixa, componente, eixo (Pensamento
  Computacional, Mundo Digital, Cultura Digital), enunciado da habilidade.
- **Condição:** a licença CC BY-NC-SA 4.0 exige **atribuição**, restringe o
  uso a fins **não comerciais** e exige que obras derivadas sejam
  compartilhadas **sob a mesma licença** (ShareAlike).

## Como atribuir

Ao usar ou citar este projeto, mantenha o crédito:

> Dados da BNCC: Ministério da Educação (MEC). Habilidades de Computação:
> complemento à BNCC (CNE/MEC),
> transcrição de computacional.com.br — Prof. Christian Brackmann / IFFAR,
> sob licença CC BY-NC-SA 4.0.

## Bibliotecas vendorizadas no frontend

- **Dexie.js 4.0.11** (`app/static/js/vendor/dexie.min.js`) — wrapper de
  IndexedDB para o cache local e a fila de sincronização offline.
  Licença Apache-2.0. Fonte: https://github.com/dexie/Dexie.js
- **Orama 3.1.18** (`app/static/js/vendor/orama.bundle.js`) — busca
  híbrida do Explorador. Licença Apache-2.0.
  Fonte: https://github.com/oramasearch/orama
- **Paged.js 0.5.0** (`app/static/js/vendor/paged.min.js`) — paginação
  CSS Paged Media da prévia de impressão do plano (A4, cabeçalho/rodapé,
  página X de Y), carregado sob demanda. Licença MIT.
  Fonte: https://github.com/pagedjs/pagedjs
