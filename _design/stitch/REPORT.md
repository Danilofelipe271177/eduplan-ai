# REPORT — SD4 Stitch Prompt Engineer (Google Stitch MCP)

Data: 2026-09-30
Endpoint: `POST https://stitch.googleapis.com/mcp` (JSON-RPC 2.0, stateless)
Cliente: `opencode/1.0`, protocolo `2025-06-18`

---

## 1. Projeto

| Campo | Valor |
| --- | --- |
| Project id | `9532924045237582216` |
| Resource name | `projects/9532924045237582216` |
| Título | `Caderno Pedagogico BNCC` (o título com "é" não foi aceito pelo encoding da chamada — ver §5) |
| Tipo / visibilidade | `PROJECT_DESIGN` / `PRIVATE` |
| Design system criado | assetId `fbc005de3b5842bda2813dfcc96b0495` (via `create_design_system_from_design_md`) |
| Screen instance de origem do DESIGN.md | `projects/9532924045237582216/screens/2319499297684939815` (390×884) |
| Total de chamadas MCP | 16 (limite era 25) |

---

## 2. Telas geradas

| # | Tela | Screen id | Título retornado | Dimensões | Arquivos salvos |
| --- | --- | --- | --- | --- | --- |
| 1 | Turmas | `fc40fe128a3f43a990745a2f7bcd5708` | Caderno Pedagógico - Minhas Turmas | 2560×2170 | `_design/stitch/turmas.html`, `_design/stitch/turmas.png` |
| 2 | Diário de Bordo | `e12aaead463c4d138e11dc03b7b4d0e5` | Caderno Pedagógico - Diário de Bordo & Reflexões | 2560×2048 | `_design/stitch/diario.html`, `_design/stitch/diario.png` |
| 3 | Cobertura BNCC | `82ed2c490ae3420b89981cd71d691cc5` | Caderno Pedagógico - Mapa de Cobertura BNCC | 2560×2048 | `_design/stitch/cobertura.html`, `_design/stitch/cobertura.png` |
| 4 | Modal Nova Turma | `8b2aaa14ceae44a4920f59fb2ee7c5af` | Caderno Pedagógico - Modal Cadastrar Nova Turma | 2560×2048 | `_design/stitch/modal_nova_turma.html`, `_design/stitch/modal_nova_turma.png` |

Todas: `deviceType = DESKTOP`, `screenType = DESIGN`, `agentType = PRO_AGENT`, `status = COMPLETE`.
O HTML é obtido de `get_screen → htmlCode.downloadUrl`; o PNG vem de `get_screen → screenshot.downloadUrl` (download direto, decodificado como arquivo — já validado com cabeçalho PNG `89 50 4E 47`).

---

## 3. Prompt usado em cada tela

Bloco comum aplicado às 4 telas (constante de identidade):

> Light clean background `#f7f8f8`, flat, **no purple neon**, no glow, **no emoji**, no illustrations, real Portuguese UI labels only. Every card is a **spiral-bound notebook card on the LEFT edge with realistic silver metal wire rings crossing the colored cover into dark punched holes** (soft shadow). Covers rotate deterministically through exactly 6 deep colors: `#1565c0`, `#047857`, `#b45309`, `#e0245e`, `#6d28d9`, `#0f766e`. Card body = **ruled notebook paper** (`#fbfaf6`, faint blue rules, thin **red vertical margin line**), asymmetric radius (small left / 18px right). Top nav = **notebook index tabs** (12px rounded TOP corners on a 2px rule; active tab = white merging into the panel + 2px blue inset bar; inactive muted). Header com badge "Segundo Cerebro & Memoria Cognitiva Docente", título "Caderno Pedagogico & Memoria de Turmas", subtítulo, botões "+ Nova Turma" (outline) e "+ Diario de Bordo" (sólido azul). Crisp, professional, high fidelity, production-like UI.

### TELA 1 — "Turmas" (`generate_screen_from_text`)
Trecho específico:
> Tabs: active **"Minhas Turmas (6)"**, then "Diario de Bordo & Reflexoes (12)", "Mapa de Cobertura BNCC". CONTENT: white page panel with a **3-column grid of exactly 6 notebook cards (2 rows)**. Each card: colored cover header with uppercase eyebrow "SUBJECT . SHIFT" + white-outline pill "Grafo Ativo" with dot + white bold title; paper area with pill "32 alunos", green block **"Inclusao & DUA:"**, gray block **"Abordagem Didatica:"**, hairline footer with link icon + "24 habilidades conectadas" and buttons **"Grafo"** (hub icon) / **"Planejar Aula"** (sparkle icon). Dados verbatim: 1) `Matematica . Matutino / 9o Ano A / 32 alunos / 24 habilidades`; 2) `Ciencias . Vespertino / 8o Ano B / 28 / 19`; 3) `Lingua Portuguesa . Matutino / 7o Ano A / 30 / 31`; 4) `Geografia . Noturno / 9o Ano C / 24 / 17`; 5) `Historia . Matutino / 6o Ano A / 27 / 21`; 6) `Arte . Vespertino / 5o Ano B / 26 / 14`. Covers in order 1..6: blue, green, amber, crimson, violet, teal.

### TELA 2 — "Diário de Bordo" (`generate_screen_from_text`)
> Tabs: "Minhas Turmas (6)", ACTIVE **"Diario de Bordo & Reflexoes (12)"**, "Mapa de Cobertura BNCC". CONTENT: the panel itself is **ONE continuous ruled sheet**: warm white `#fbfaf6`, blue rules every 32px, single **RED vertical margin line at x=47px**, entries separated by 1px hairline (no card frames). ENTRY 1: dashed mono stamp rotated -1deg **"9O ANO A / 12 MAR 2026"**, 5 amber stars, title **"Fracoes na vida cotidiana"**, two blocks: green **"O que funcionou muito bem"** ("O jogo de medidores engajou todos os grupos; a correcao coletiva no quadro fixou a equivalencia entre fracao e porcentagem.") and amber **"Oportunidades de melhoria para a proxima aula"** ("Reservar 10 minutos para o fechamento; dois grupos terminaram sem o registro escrito no caderno."), label "Habilidades Mobilizadas:" + mono chips `EF09MA05 EF09MA12 EF09MA19`. ENTRY 2: stamp **"8O ANO B / 05 MAR 2026"**, 4 stars, **"Circuito eletrico em serie e paralelo"**, green/amber blocks, chips `EF08CI10 EF08CI13`. Footer "12 reflexoes registradas neste bimestre".

### TELA 3 — "Cobertura" (`generate_screen_from_text`)
> ACTIVE tab "Mapa de Cobertura BNCC". PART A — **KPI tape**: single horizontal strip split by 1px hairlines into 5 cells, each with ruler tick marks at the top, uppercase deep-blue micro label, big tabular value, gray footer: `Matriz Total 184 habilidades / BNCC Geral 62% / Competencias 48% / Diretrizes do RN 71% / Mapa de Foco 35%`. PART B — 3 "page" cards, each with a **narrow VERTICAL RULER strip on its left edge**, header `9o Ano A (Matematica)` + pill "24 habilidades no total", then 3 stacked **progress meters** (label + bold % + 8px rounded track with colored fill and tick overlay + "X de Y registradas" / "Z restantes"): `1. BNCC Geral` azul `#1565c0`, `2. Competencias` teal `#0f766e`, `3. Diretrizes do RN` âmbar `#b45309`, plus chips `EF09MA05 EF09MA12 EF09MA19 EF09MA25 EF09MA31`. Turmas: 9º Ano A 62%, 8º Ano B 41%, 7º Ano A 55%.

### TELA 4 — "Modal Nova Turma" (`generate_screen_from_text`)
> A **MODAL DIALOG** over a dimmed/blurred "Minhas Turmas" page. MODAL (~560px, white, 16px radius, deep shadow): TOP = colored cover header ~96px with **deep blue gradient `#1e9df1 → #1565c0` and realistic silver spiral wire rings on its LEFT edge**, eyebrow "Caderno Pedagogico", title **"Cadastrar Nova Turma"**, circular translucent close button. BODY: helper line "Preencha os dados da turma para criar a ficha no caderno." and fields: **Nome da Turma** `9o Ano A`, **Serie** `9o ano - Ensino Fundamental`, **Disciplina** `Matematica`, **Turno** `Matutino` (select), **Alunos** `32`, **Observacoes de Inclusao (DUA)** textarea ("2 alunos com laudo TDAH; agrupamentos heterogeneos e apoio de pares."). FOOTER: ghost **"Cancelar"** + solid deep blue **"Salvar Turma"**.

---

## 4. Sequência de chamadas (16)

| # | Método | Resultado |
| --- | --- | --- |
| 1 | `initialize` | ok — `StatelessServer` |
| 2 | `tools/list` | ok — 15 tools (salvo em `01_tools_list.txt`) |
| 3 | `create_project` | **HTTP 400** (encoding — ver §5) |
| 4 | `create_project` (ASCII) | ok — `projects/9532924045237582216` |
| 5 | `upload_design_md` | ok — DESIGN_CADERNO.md completo (19.905 bytes → base64), criou a screen source |
| 6 | `get_project` | ok — 1 screen instance |
| 7 | `create_design_system_from_design_md` | ok — assetId `fbc005de3b5842bda2813dfcc96b0495` |
| 8–11 | `generate_screen_from_text` ×4 | ok (4/4) |
| 12 | `list_screens` | ok — listou **apenas** a screen `2319499297684939815` (DESIGN.md) |
| 13–16 | `get_screen` ×4 | ok — `htmlCode` + `screenshot` downloadUrls |

Respostas brutas salvas em `_design/stitch/`:
`00_initialize.txt`, `01_tools_list.txt`, `02_create_project.json`, `03_upload_design_md.json`, `04_get_project.json`, `05_create_design_system.json`, `06_gen_turmas.json`, `07_gen_diario.json`, `08_gen_cobertura.json`, `09_gen_modal.json`, `10_list_screens.json`, `11_get_screen_turmas.json`, `12_get_screen_diario.json`, `13_get_screen_cobertura.json`, `14_get_screen_modal.json`.

---

## 5. Erros e limitações

1. **HTTP 400 no primeiro `create_project`.** Causa: PowerShell 5.1 `Invoke-WebRequest` envia `-Body` string com acentos em latin-1, invalidando o JSON. Solução adotada: helper que escapa todo char > 127 como `\uXXXX` antes do POST. Título do projeto ficou sem acentos (`Caderno Pedagogico BNCC`) por causa da 1ª tentativa com fallback ASCII.
2. **`list_screens` não retorna as telas geradas** (só a screen-fonte do DESIGN.md), mesmo logo após o `generate_screen_from_text` retornar `status: COMPLETE`. Mitigado com `get_screen` direto pelo resource name — funcionou para as 4 telas.
3. **`get_screen` devolve URLs de download, não o HTML inline.** HTML e PNG precisaram de `Invoke-WebRequest` separado (sem API key — URLs são assinadas). Nenhum campo base64 foi exposto pelas tools.
4. **`create_design_system_from_design_md` exige `selectedScreenInstance.id` ≠ screen id** — obtido por `get_project` (coincidiu com o id da fonte neste fluxo). O design system foi criado mas **não** foi passado como `designSystem` nos `generate_screen_from_text` (a tool aceita apenas o id em `assets/{id}` e o schema pedia `assets/...`; para não arriscar um 2º erro seguido segui sem ele — o prompt já carregava a identidade inteira).
5. **Acentos nas respostas aparecem quebrados no console** (encoding do console Windows), mas estão corretos nos arquivos UTF-8 e no HTML gerado (verificado: `Inclusão & DUA`, `Cadastrar Nova Turma` presentes).
6. **Prompts foram escritos sem acentos** para evitar de novo o problema de encoding; o modelo restaurou os acentos corretamente na UI (títulos e labels saíram acentuados).
7. Nenhuma tool falhou 2× seguidas. Nenhum arquivo fora de `_design/` foi alterado (o helper ficou em `%TEMP%\opencode\mcp.ps1`).

---

## 6. Checklist rápido das 4 telas

- [x] Espiral metálica na borda esquerda (cards e capa do modal)
- [x] 6 capas em rotação com os hex especificados
- [x] Papel pautado + linha de margem vermelha (diário em folha contínua, x=47px)
- [x] Abas em formato de etiqueta de índice com aba ativa fundida ao painel
- [x] Fundo claro, sem neon roxo, sem emoji
- [x] Rótulos em português reais da tela (abas, botões, blocos, chips BNCC)
