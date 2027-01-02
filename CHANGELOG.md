# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/).

## [Não publicado]

### Adicionado
- Página **Temas de atualidades** (2027-01-02, sem publicar): boletins
  versionados em `app/static/atualidades/` com status editorial —
  professor só vê boletim `aprovado` na revisão prévia (boletim de
  2026-12-30; 2026-12-31 a 2027-01-02 aguardando revisão), tema
  sensível mantém selo de revisão obrigatória, validade/expiração
  visíveis e botão "Usar no plano de aula" que põe a habilidade
  ligada na cesta e leva título/resumo/fonte citada ao contexto da
  geração existente, sem chamada extra de IA. Trava no CI valida
  códigos contra o catálogo de 2.330, fonte/link/data, domínios
  aprovados e expiração.

### Removido
- Camada do Mapa de Foco (escopo B, 2027-01-01): priorização (`em_foco`),
  textos do Instituto Reúna (1.765 registros), filtro/botão/selos/KPI,
  parâmetros `?foco=`/`?apenas_foco=` e tool MCP `bncc_mapa_de_foco`.
  Textos complementares do projeto ficam como `conteudo_complementar` (565).

## [0.3.0] - 2026-10-05

### Adicionado
- `FilterPopover` (EduPlan AI): painel de filtros **não-modal**
  (`role="dialog"`, `aria-label="Filtros de planos de aula"`) ancorado sob a
  barra de busca, aberto em telas ≥1024px; publica `window.FilterPopover` no
  bundle de filtros.

### Alterado
- **Filtros de "Meus Planos de Aula" agora abrem pela barra de busca**: a
  sidebar fixa do desktop e o drawer lateral do tablet foram removidos. Um
  **gatilho único** icon-only (ícone `filter_list`,
  `aria-label="Abrir filtros"` + badge de contagem — sem texto visível) passou
  a ficar dentro da `UnifiedSearchBar` (nova prop `filtersTrigger`) e roteia
  por breakpoint: ≥1024px abre o `FilterPopover`;
  ≤1023px (tablet e mobile) abre o bottom sheet `MobileFilterSheet`, que
  passou a valer também para o tablet. `FilterSidebar` ganhou a prop
  `variant="panel"` (raiz `<div>` sem `role`/`aria-label` — o nome acessível
  vem do diálogo); fluxo de dados, URL sync, presets e atalhos Alt+1–9
  inalterados. Suíte E2E/a11y: 24 passed / 0 failed / 4 skipped, axe-core com
  0 violações; `filters.bundle.js`: 23,21 → 23,58 kB gzip (+0,37 kB).

### Corrigido
- **"Limpar busca" não fica mais oculta sob o gatilho de filtros** em ≥640px:
  o rótulo visível "Filtros" foi removido (gatilho icon-only) — com ele o
  botão media ~87px e cobria a faixa `[56, 76]` ocupada pelo clear button.
- **Clicar no gatilho com o painel aberto fecha o popover** em vez de reabrir:
  o gatilho ganhou `data-filter-trigger` e o `FilterPopover` ignora o
  `mousedown`/`touchstart` originado nele.
- **Sheet aberta ao cruzar para desktop não deixa mais a página sem scroll**:
  o `useEffect` de `isDesktop` em `SavedPlans.jsx` fecha as duas superfícies
  (a sheet ficava montada sob `lg:hidden` com `body { overflow: hidden }`).

## [0.2.1] - 2026-07-24

### Corrigido
- Habilidades do Ensino Médio (`bncc_em.csv`) cujo enunciado trazia texto
  extraído **além da própria habilidade** — rodapés de página, cabeçalhos de
  área, blocos de comentário e marcadores de nota de rodapé. 76 habilidades
  reprocessadas contra o PDF oficial da BNCC-EM; nenhuma passa de ~800
  caracteres (antes, casos com dezenas de milhares). Corrigido também um
  artefato de hifenização ("pe la" → "pela") em EM13LP26.


## [0.2.0] - 2026-06-09

### Adicionado
- Dataset de **Computação** (complemento à BNCC, anexo ao Parecer CNE/CEB
  nº 2/2022): 141 habilidades (`bncc_comp.csv`) — 11 Educação Infantil,
  104 Ensino Fundamental, 26 Ensino Médio — com o campo `eixo` (Pensamento
  Computacional, Mundo Digital, Cultura Digital). Acervo total: 1717
  habilidades. Fonte: computacional.com.br (Prof. Christian Brackmann /
  IFFAR, CC BY-NC-SA 4.0) — ver `ATTRIBUTION.md`.

## [0.1.0] - 2026-05-29

### Adicionado
- Servidor MCP da BNCC com 5 tools: `bncc_lookup`, `bncc_buscar`,
  `bncc_listar`, `bncc_mapa_de_foco`, `bncc_estatisticas`.
- 1576 habilidades (1304 Ensino Fundamental, 93 Educação Infantil,
  179 Ensino Médio).
- Unidade temática + objeto de conhecimento em 100% das habilidades EF.
- Camada do Mapa de Foco (Instituto Reúna) para 396 habilidades selecionadas.
- Empacotamento instalável (`pip install`), console script `bncc-mcp`.
