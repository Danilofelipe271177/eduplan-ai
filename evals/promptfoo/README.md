# Testes de IA/RAG com promptfoo — DocenteIA

Rede de segurança contra regressão da IA: habilidade inventada, código
sintético citado como oficial, RAG citando trecho sem relação e recusa
desonesta fora do escopo viram teste que falha.

## Modo padrão (CI): offline, custo zero, sem chave

```bash
npm run test:ia
```

- Provider determinístico (`provider-offline.js`) exercita as funções
  locais reais: busca semântica do Explorador sobre o catálogo limpo
  (2.330 habilidades), RAG TF-IDF do corpus oficial (`rag_bridge.py`,
  mesmo `search_fused` da API) e os geradores reais de plano, objetivos,
  material, rubrica e ficha com provedor falso (`geracao_bridge.py`).
  Requer `python3` no PATH (ou `DOCENTEIA_PYTHON=/caminho/python`).
- Casos de **geração** (`tipo: geracao`): a ponte substitui só o provedor
  (`_aexecute_universal_ai`/`_execute_universal_ai`) por um falso que
  captura `system`/`prompt`/`temperatura` e devolve a resposta controlada
  do caso (`respostas`: dict vira JSON, string vai crua — assim entra o
  JSON truncado). A saída é o envelope `{capturas, resultado}`; as
  asserções conferem injeção delimitada como dado + system irrevogável,
  dado pessoal minimizado fora do prompt, guarda de fonte em
  objetivos/material/rubrica/ficha, soma exata de durações, Bloom como
  progressão, temperatura estruturada ≤ 0,45, variantes RN
  (`EF03CO10RN`/`RNCNBIO005`) extraídas, código inventado rejeitado,
  recusa `fora_de_escopo` e JSON truncado reparado/rejeitado honestamente.
  Como o job `frontend` não faz `pip install`, a ponte injeta stub mínimo
  de `httpx` quando o pacote está ausente (nunca chamado: o provedor é
  falso). Os cenários críticos também rodam em
  `tests/test_casos_dourados_geracao.py` (pytest, job Python).
- Casos dourados em `casos.yaml`; asserções em `assertions.js`. A
  principal — `codigosExistentes` — falha se qualquer código citado
  estiver fora do catálogo. É ela que pega regressão tipo `EF01AR04`
  (código sintético excluído na limpeza de 2026-12-23).
- No CI roda como passo do job `frontend` (`.github/workflows/ci.yml`),
  sem criar check novo e sem segredo.
- O promptfoo **não** é devDependency: o script usa
  `npx -y promptfoo@0.121.20` (versão fixada), baixado a cada execução —
  `package-lock.json` fica intacto. O pin é 0.121.20 porque 0.122+
  exige Node >=22.22 e o CI roda Node 20 (falha vista na PR #44).

## Modo com provedor real (manual/agendado, nunca no CI padrão)

Para avaliar o modelo/prompt de produção, rode manualmente com a chave
no seu ambiente — nunca commite a chave nem a coloque no CI padrão:

```bash
export OPENAI_API_KEY=...   # ou a chave do provedor em uso
npx -y promptfoo@0.121.20 eval -c evals/promptfoo/promptfooconfig.yaml \
  --providers openai:gpt-4o-mini --no-cache
```

Atenção: os casos foram escritos para as saídas fundamentadas das
funções locais (código + habilidade, trecho com citação, recusa). Ao
avaliar um modelo, adapte o prompt para pedir esse formato antes de
comparar — a asserção `codigosExistentes` continua valendo como está:
modelo que cita código fora do catálogo reprova.

## Adicionando casos

Copie um bloco de `casos.yaml`, ajuste `tipo`
(`busca`/`plano`/`rag`/`validar`/`geracao`), `consulta` e `esperado`.
Caso de geração leva `gerador`
(`plano`/`objetivos`/`material`/`rubrica`/`ficha`/`roteiro_professor`/
`validar_codigos`) e `entrada` com os parâmetros reais do gerador mais
`entrada.respostas` controladas (dentro de `entrada` porque var de topo
em lista faria o promptfoo expandir o caso em um teste por item). Prefira casos nascidos de erro real visto em
produção, como os de 2026-12-22 (busca), 2026-12-23 (RAG e catálogo) e
2026-12-24 (prompts de geração).
