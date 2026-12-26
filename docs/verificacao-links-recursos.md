# Verificação de links dos Recursos Digitais

Checagem periódica fora do caminho do professor:
`scripts/verificar_links_recursos.py` confere as URLs únicas do catálogo
curado e grava `app/static/recursos_link_status.json` (espelho em
`static/`). Link confirmado quebrado (404/410 em duas checagens seguidas;
YouTube privado/removido via oEmbed) sai da seleção de planos novos e
entra na fila de curadoria; inconclusivo (timeout, 403, 5xx, primeiro
404/410 aguardando segunda confirmação, ou 404/410 em recurso com
`confirmado_manual_em` — curadoria conferiu no navegador que está no ar,
como o Kaggle Learn em 26/12/2026) continua selecionável e não ganha
data nova. Nada é excluído do catálogo
automaticamente. Em plano salvo, recurso quebrado entra substituído por
equivalente vivo com aviso âmbar; sem equivalente, o card sai sem
derrubar o plano. A IA continua só escolhendo IDs do catálogo.

## Ativar a rotina semanal (1 minuto, uma vez)

O aplicativo do Muse no GitHub não tem permissão para criar arquivos em
`.github/workflows/` (403 confirmado), então este passo é manual:
no repositório, **Add file → Create new file**, nome
`.github/workflows/verificar-links-recursos.yml`, colar o conteúdo
abaixo e commitar na `main` (depois do merge desta PR). A rotina roda
segundas às 05:00 (America/Fortaleza), commita o status atualizado e
publica a fila de curadoria como artefato da execução.

```yaml
name: Verificar links dos recursos digitais

# Checagem semanal fora do caminho do professor: confere as URLs do
# catálogo curado, grava data/estado por recurso e publica a fila de
# curadoria como artefato. Link confirmado quebrado sai da seleção de
# planos novos; nada é excluído do catálogo automaticamente.
on:
  schedule:
    - cron: "0 8 * * 1" # segundas, 05:00 em America/Fortaleza (UTC-3)
  workflow_dispatch:

permissions:
  contents: write

jobs:
  verificar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - name: Verificar links do catálogo
        run: python scripts/verificar_links_recursos.py --report fila-curadoria-links.md
      - name: Publicar fila de curadoria
        uses: actions/upload-artifact@v4
        with:
          name: fila-curadoria-links
          path: fila-curadoria-links.md
      - name: Commitar status atualizado
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add app/static/recursos_link_status.json static/recursos_link_status.json
          if git diff --cached --quiet; then
            echo "Status sem mudança; nada a commitar."
          else
            git commit -m "chore(recursos): verificação semanal de links"
            git push
          fi
```

Sem a rotina ativa, a checagem roda à mão:
`python scripts/verificar_links_recursos.py --report fila.md`.

## Curadoria dos 3 links (26/12/2026)

- Kaggle Learn (`fer-computacao-ciencia-de-dados-kaggle`): falso positivo
  — 404 para o robô, página no ar no navegador. Restaurado como
  inconclusivo com `confirmado_manual_em` e `verificado_em` de 26/12/2026;
  a rotina semanal não o aposenta por 404 de robô.
- Estados físicos da matéria (`yt-ciencias-estados-da-materia`, vídeo
  removido): substituído pela página oficial do Portal NetEscola
  (Secretaria de Educação de Goiás), mesmo ID.
- Sistema digestório (`yt-ciencias-sistema-digestorio`, vídeo removido):
  substituído pela página oficial do Conexão Escola (SME Goiânia), mesmo
  ID, com escopo ampliado declarado — integra os sistemas digestório,
  respiratório, circulatório e excretor (EF05CI07), não é só o digestório.

## Verificação após a curadoria (26/12/2026)

# Fila de curadoria — links de recursos (2026-12-26)

Checados 239 recursos / 228 URLs únicas: 216 ok, 0 quebrados confirmados, 23 inconclusivos.

Quebrado confirmado (404/410 em duas checagens seguidas, ou vídeo privado/removido) sai da seleção de planos novos até a curadoria substituir/aposentar. Inconclusivo continua selecionável (pode ser bloqueio a robô, primeiro 404 aguardando segunda confirmação ou recurso confirmado manualmente) e não ganha data nova.

- [inconclusivo] `app-artes-wordwall-historia-da-arte` — Wordwall: torne a história da arte em atividades interativas (Wordwall) — HTTP 403 — https://www.wordwall.net/pt-br
- [inconclusivo] `app-educacao-fisica-wordwall-exercicios` — Wordwall: sequências de exercícios e modalidades (Wordwall) — HTTP 403 — https://www.wordwall.net/pt-br
- [inconclusivo] `app-lingua-inglesa-readtheory` — Read Theory: compreensão leitora em inglês no nível do aluno (Read Theory) — HTTP 403 — https://www.readtheory.org/
- [inconclusivo] `app-lingua-portuguesa-wordwall` — Wordwall: quiz e arrasta para praticar gramática (Wordwall) — HTTP 403 — https://wordwall.net/pt-br
- [inconclusivo] `dic-artes-tarsila-brasil-escola` — Tarsila do Amaral: vídeo e texto sobre a obra da artista (Brasil Escola) — HTTP sem resposta — https://brasilescola.uol.com.br/videos/tarsila-do-amaral.htm
- [inconclusivo] `dic-biologia-debate-lamarck-e-darwin` — Debate em sala: Lamarck e Darwin com textos científicos (Mundo Educação) — HTTP sem resposta — https://mundoeducacao.uol.com.br/biologia/
- [inconclusivo] `dic-biologia-imunizacao-na-escola` — Vacinação na escola: ler e discutir dados de saúde pública (Mundo Educação) — HTTP sem resposta — https://mundoeducacao.uol.com.br/biologia/
- [inconclusivo] `dic-educacao-fisica-filme-inclusao-esportiva` — Filme sobre atletas paralímpicos para debater inclusão (DIVERSA) — HTTP 403 — https://diversa.org.br/noticias/filme-sobre-atletas-paralimpicos-leva-debate-sobre-esporte-e-inclusao-para-sala-de-aula
- [inconclusivo] `dic-lingua-portuguesa-operadores-argumentativos` — Operadores argumentativos do 7º ano à redação do EM (Mundo Educação) — HTTP sem resposta — https://mundoeducacao.uol.com.br/redacao/texto-dissertativo-argumentativo.htm
- [inconclusivo] `dic-matematica-bhaskara-brasil-escola` — Passo a passo da fórmula de Bhaskara na Brasil Escola (Brasil Escola) — HTTP sem resposta — https://brasilescola.uol.com.br/matematica/formula-bhaskara.htm
- [inconclusivo] `dic-matematica-estudo-dos-sinais` — Estudo dos sinais para montar e resolver equações (Brasil Escola) — HTTP sem resposta — https://brasilescola.uol.com.br/matematica/estudo-dos-sinais.htm
- [inconclusivo] `dic-matematica-media-mediana-moda-brasil-escola` — Média, mediana e moda com exemplos do cotidiano (Brasil Escola) — HTTP sem resposta — https://brasilescola.uol.com.br/matematica/moda-media-mediana.htm
- [inconclusivo] `fer-computacao-ciencia-de-dados-kaggle` — Kaggle Learn: cursos gratuitos de ciência de dados (Kaggle) — HTTP 404 — https://www.kaggle.com/learn
- [inconclusivo] `fer-computacao-csunplugged` — CS Unplugged: atividades de computação sem computador (CS Unplugged) — HTTP 503 — https://csunplugged.org/
- [inconclusivo] `fer-educacao-fisica-treinamento-fisico-usp` — e-Aulas USP: princípios do treinamento físico (e-Aulas USP) — HTTP sem resposta — https://eaulas.usp.br/portal/video.action?idPlaylist=7864&idVideoVersion=9912
- [inconclusivo] `fer-ensino-religioso-constituicao-e-leis` — Planalto: Constituição e leis sobre liberdade de consciência (Presidência da República — Planalto) — HTTP sem resposta — https://www.planalto.gov.br/
- [inconclusivo] `fer-geografia-ibge-cidades` — IBGE: dados oficiais de população e território (IBGE) — HTTP sem resposta — https://www.ibge.gov.br/
- [inconclusivo] `fer-historia-cpdoc` — CPDOC/FGV: acervo digital de história contemporânea (CPDOC/FGV) — HTTP sem resposta — https://cpdoc.fgv.br/
- [inconclusivo] `fer-historia-wayback-machine` — Wayback Machine: acompanhar a web ao longo do tempo (Internet Archive) — HTTP sem resposta — https://web.archive.org/
- [inconclusivo] `fer-quimica-tabela-periodica-interativa` — Tabela periódica interativa com dados de todos os elementos (Periodic Table (periodictable.com)) — HTTP sem resposta — https://www.periodictable.com/
- [inconclusivo] `fer-sociologia-atlas-desenvolvimento-humano` — Atlas do Desenvolvimento Humano no Brasil (Atlas FGV/PNUD) — HTTP sem resposta — https://atlas.fgv.br/
- [inconclusivo] `yt-lingua-portuguesa-videoaula-concordancia` — Videoaula: regra geral de concordância verbal (Brasil Escola) — HTTP sem resposta — https://brasilescola.uol.com.br/videos/concordancia-verbal.htm
- [inconclusivo] `yt-lingua-portuguesa-videoaula-dissertativo` — Videoaula: características do texto dissertativo-argumentativo (Brasil Escola) — HTTP sem resposta — https://brasilescola.uol.com.br/videos/texto-dissertativo-argumentativo.htm
