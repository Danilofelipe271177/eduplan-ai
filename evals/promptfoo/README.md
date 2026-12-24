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
  (2.330 habilidades) e RAG TF-IDF do corpus oficial (`rag_bridge.py`,
  mesmo `search_fused` da API). Requer `python3` no PATH (ou
  `DOCENTEIA_PYTHON=/caminho/python`).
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
(`busca`/`plano`/`rag`/`validar`), `consulta` e `esperado`. Prefira
casos nascidos de erro real visto em produção, como os de 2026-12-22
(busca) e 2026-12-23 (RAG e catálogo).
