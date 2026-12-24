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

## Mapas de Foco da BNCC

- **Fonte:** **Instituto Reúna** — Mapas de Foco da BNCC. Idealização e
  realização: Instituto Reúna e Fundação Itaú Social. Apoio: Fundação Lemann e
  Imaginable Futures. © 2020 Instituto Reúna.
  Site: https://www.institutoreuna.org.br/
- **Campos (prefixados com `mf_` e o indicador `em_foco`):** classificação,
  conhecimento prévio, objetivos de aprendizagem, competências relacionadas,
  habilidades relacionadas e comentários.
- **Condição:** material protegido. Os Termos de Uso do Instituto Reúna
  (cláusula 7.2) permitem uso **não comercial**, com **atribuição (autoria,
  fonte e logotipo do Instituto Reúna)**, sendo vedadas alteração e
  comercialização sem autorização prévia e expressa.
- **Autorização:** a inclusão da camada do Mapa de Foco neste projeto se dá
  mediante autorização do Instituto Reúna ao autor. Terceiros que reutilizem
  estes dados permanecem sujeitos aos termos do Instituto Reúna e devem buscar
  sua própria autorização para usos que extrapolem o uso não comercial com
  atribuição.

## Proveniência dos textos do Mapa de Foco (campo `mapa_foco.fonte`)

Os textos de *objetivos de aprendizagem* e de *comentários* exibidos para cada
habilidade têm duas origens possíveis, declaradas em `mapa_foco.fonte` e
mostradas ao usuário como rótulos distintos:

| `fonte` | Origem dos textos | Tratamento neste projeto |
| --- | --- | --- |
| `reuna` | Textos do Mapa de Foco Reúna (Instituto Reúna), já existentes no catálogo | **Preservados sem qualquer alteração.** A integridade é auditada por SHA-256 contra o backup pré-enriquecimento (`backup/mapa_foco_hashes_*.json`) no teste `tests/test_mapa_foco_coverage.py::test_reuna_texts_unchanged`. As condições de uso do Instituto Reúna continuam valendo (ver seção acima). |
| `eduplan_complementar` | Texto complementar produzido pelo próprio projeto | Gerado de forma **determinística e reproduzível** (sem modelo de linguagem, sem custo), no mesmo padrão estrutural do Mapa de Foco — bullets `•` nos objetivos, comentário pedagógico com etapa, componente e metodologias ativas — pelo script `scripts/enrich_general_mapa_foco.py`, que também grava `gerado_em` (data ISO) em cada registro. |

Regras aplicadas pelo script e verificadas pela suíte:

- nenhum registro com texto válido pré-existente teve objetivos ou comentários
  modificados — nesses casos o script apenas preenche `fonte`/`gerado_em`;
- registros sem texto recebem o complemento com `fonte="eduplan_complementar"`,
  nunca sobrescrevendo um texto já existente;
- a fonte é obrigatória e restrita a `reuna | eduplan_complementar`
  (`tests/test_mapa_foco_coverage.py::test_fonte_valida` e
  `ensure_mapa_foco_fonte` em `bncc_mcp/server.py`).

**Rótulo no modal** (`SkillDetailModal.jsx`, seções "Objetivos de Aprendizagem" e
"Comentários Pedagógicos"): `reuna` é apresentado como *"(Mapa de Foco Reúna)"*;
`eduplan_complementar` é apresentado como *"(Conteúdo complementar EduPlan —
padrão Mapa de Foco)"*, acompanhado do rodapé *"Texto complementar gerado no
padrão Mapa de Foco; o texto oficial da habilidade acima é da BNCC/MEC"*. Assim,
o usuário sempre sabe qual dos dois está lendo.

**Licença do complemento:** os textos com `fonte="eduplan_complementar"` são
obra deste projeto e estão sob a mesma licença MIT do código (`LICENSE`). Eles
não são textos do Instituto Reúna e não devem ser atribuídos a ele; a camada
original do Mapa de Foco permanece identificada pelo rótulo próprio.

**Auditoria amostral:** `python scripts/qa_sample_mapa_foco.py` sorteia 60
habilidades (20 por origem, com lote regional do RN) e confere o contrato
editorial dos dois tipos de texto.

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

> Dados da BNCC: Ministério da Educação (MEC). Camada de priorização: Mapas de
> Foco da BNCC © 2020 Instituto Reúna (institutoreuna.org.br), usados com
> autorização. Habilidades de Computação: complemento à BNCC (CNE/MEC),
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
