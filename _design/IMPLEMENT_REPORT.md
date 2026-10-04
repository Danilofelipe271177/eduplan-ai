# IMPLEMENT_REPORT — SD6 UI Engineer

Arquivo editado: `public/static/js/views/SecondBrain.jsx` — **2264 linhas** (antes: 2312).
Escopo respeitado: apenas este arquivo. Nenhum `.css` alterado, nada em `app/static/`.

---

## 1. Constantes e handlers (linhas 125-176) — NOVO

- `NB_TABS` (125-132): ordem/ids/paneis/ícones/rótulos curtos (`Turmas`, `Diário`, `Cobertura BNCC`) e contagens (`classesList.length`, `journalEntries.length`, `null`).
- `KPI_LIST` (134-140): os 5 KPIs com os mesmos valores/rodapés que estavam hardcoded no JSX (1.739 / 1.580 / 110 / 49 / 396).
- `onTabKeyDown` (142-158): ArrowRight / ArrowLeft / Home / End com `preventDefault`, foco em `#sb-tab-*` e `scrollIntoView({block:'nearest', inline:'nearest'})` — LAYOUT §1.4.
- `openGraph(cls)` (160-164): extrai os 3 setters que antes eram repetidos em 2 lugares (`setSelectedGraphClass`, `setActiveGraphNode`, `setGraphFilterType('all')`) — lógica idêntica.
- `srOnlyStyle` (166-176): estilo de recorte para os textos descritivos dos modais (ver Riscos).

## 2. PageHero (182-204) — INTACTO

Mesmos props, mesmos botões "+ Nova Turma" e "+ Diário de Bordo".

## 3. Abas de caderno (206-233) — MIGRADO (LAYOUT §1.2/§1.4)

- Wrapper novo `<div className="nb-book">` (207) fecha em 597, colando tablist + painel ativo.
- Tablist 209-233: `role="tablist"` + `aria-label` mantido + `className="nb-tablist"` + `onKeyDown={onTabKeyDown}`; render em `NB_TABS.map` com `type="button"`, `id`, `aria-controls`, `aria-selected` booleano, roving `tabIndex` (0 só na ativa), `.nb-tab`, `.nb-tab__icon`, `.nb-tab__label`, `.nb-tab__count`.
- Removidas as 3 pills `rounded-full ... bg-primary` (antigo 154-202).

## 4. Painéis (237 / 334 / 406)

Os 3 `role="tabpanel"` mantêm `id`, `aria-labelledby` e `tabIndex={0}` e ganharam `nb-panel` + modificador (`nb-panel--turmas`, `nb-panel--diario`, `nb-stagger`, `nb-panel--cobertura`).

## 5. Aba Turmas (235-330) — MIGRADO (CARD_SPEC §12.2)

- `article.nb-card.nb-cover-${(i%6)+1}` com `role="button"`, `tabIndex={0}`, `onClick`, `onKeyDown` (Enter/Espaço + `preventDefault`), `style={{'--index': i}}`.
- Filho `<span className="nb-spiral" aria-hidden="true" />` + `<div className="nb-paper">`.
- `.nb-head` (`.nb-meta`/`.nb-meta-l`/`.nb-subject`/`.nb-badge`+`.nb-dot`/`.nb-count`/`.nb-title`+`.nb-title-t`+`.nb-arrow`/`.nb-grade`).
- Blocos condicionais `.nb-block.nb-dua` e `.nb-block.nb-style` com `.nb-block-h`/`.nb-block-p`.
- `.nb-foot` com `.nb-skills`/`.nb-skills-t` e `.nb-actions` (`nb-btn nb-btn-graph`, `nb-btn nb-btn-plan`, ambos com `e.stopPropagation()` e os handlers originais intactos — `setNovoPlanoForm({...novoPlanoForm, ...})` + `setCurrentView('novo_plano')`).
- Grid: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 nb-stagger`.
- Removidos: `notebook-spiral`, `bg-card border ...`, `p-5 sm:p-6`, `space-y-3/-4`, `hover:-translate-y-1`, linha de acento `absolute top-0 ...`, estilos inline dos botões.
- Zero ocorrências de `notebook-spiral` no arquivo.

## 6. Aba Diário (332-402) — MIGRADO (LAYOUT §3.2)

- O painel virou a folha: `.nb-panel.nb-panel--diario.nb-stagger`; entradas são filhas diretas (removido o wrapper `space-y-4` e os cards emoldurados).
- `article.nb-entry` com `style={{'--index': i}}`, `.nb-entry__head`, `.nb-entry__stamp`, `.nb-entry__rating` (`role="img"` + `aria-label`), estrelas `.nb-entry__star` com `material-symbols-fill`, `.nb-entry__title`.
- Notas `.nb-note.nb-note--good` / `.nb-note--improve` com `.nb-note__label`; códigos com `badge-code`.
- Empty state novo (335-349): `.nb-empty` + `.nb-empty-ic` + `.nb-empty-t` + `.nb-empty-p` + botão `nb-btn nb-btn-plan` que abre o modal de diário (visível só quando `journalEntries.length === 0`).
- Todo o dado/handler original preservado (`j.what_worked`, `j.what_to_improve`, `j.bncc_codes`).

## 7. Aba Cobertura (404-596) — REFACTOR CONSERVADOR (LAYOUT §3.3)

- (a) Fita de KPIs (409-417): `.nb-tape.nb-stagger` + `.nb-kpi` com `--index`, `.nb-kpi__label/value/foot`, via `KPI_LIST.map`. Os 5 valores/rodapés são os antigos (ícones decorativos removidos, como no spec).
- (b) Progressão: o card externo `bg-white ... rounded-2xl border ... p-6` virou `<div className="space-y-6">` (420); cabeçalho da seção mantido (421-432).
- Cada turma (499-589): `.nb-page.nb-stagger` + `--index`, `.nb-page__ruler` (aria-hidden), `.nb-page__body`, `.nb-page__head`/`.nb-page__title` + `badge-focus`.
- Medidores (517-560): 3× `.nb-meter` com `data-tone="bncc"|"comp"|"rn"`, `.nb-meter__head` (label + `<strong>`), `.nb-meter__track`, `.nb-meter__fill` com `style={{'--pct': pct/100}}` (largura 100% vem do CSS, animação via `transform: scaleX()`), `.nb-meter__foot`.
- **Todas as `style={{ width: ... }}` + `transition-all duration-500` + `Math.max(4, pct)` foram eliminadas** (grep negativo confirmado).
- Lógica de dados intacta: `getStatsByDimension` (435-493) e os filtros `isRN`/`isComp` dos badges (567-585) não foram alterados; apenas `classesList.map((cls)` ganhou o índice `i`.
- Lista de páginas com `nb-stagger` no container (434).

## 8. Modal do Grafo (856-863) — SÓ CONTRATO DE DIÁLOGO

Painel ganhou `role="dialog"`, `aria-modal="true"` e `aria-label={Rede neural curricular da turma ${cls.name}}`. Nada mais foi reestruturado.

## 9. Modal Nova Turma (1879-2010) — MIGRADO (LAYOUT §4.2/§4.3)

- `<window.ModalBase onClose labelledBy="sb-modal-turma-title" describedBy="sb-modal-turma-desc" size="lg" panelClassName="nb-modal">`.
- Capa `.nb-modal__cover.nb-modal__cover--turma` com `.nb-modal__cover-icon`, `.nb-modal__cover-text`, `.nb-modal__eyebrow`, `.nb-modal__title` (id `sb-modal-turma-title`), `.nb-modal__close` (`aria-label="Fechar diálogo"`).
- Corpo `.nb-modal__body` com `<p id="sb-modal-turma-desc">`.
- Formulário, todos os campos, states e o `onSubmit` originais permanecem idênticos (1909-2006).
- Rodapé: `nb-btn-ghost` (Cancelar) + `btn-stitch-primary nb-btn-tall` (Salvar Turma).

## 10. Modal Novo Diário (2012-2259) — MIGRADO (LAYOUT §4.3)

Mesma estrutura com `nb-modal__cover--diario`, ícone `auto_stories`, ids `sb-modal-diario-title/desc`. Todo o bloco de planos/IA (`renderDiarioAiControls`, seletor filtrado, undo) preservado; rodapé `nb-btn-ghost` + `btn-stitch-primary nb-btn-tall`.

---

## Verificações executadas

1. `python -c "import io;io.open('public/static/js/views/SecondBrain.jsx',encoding='utf-8').read();print('utf8 ok')"` → **utf8 ok**.
2. Contagem de delimitadores: `()` 0, `{}` 0, `[]` 0.
3. Parse JSX real com o esbuild do projeto → **jsx parse ok**.
4. `check_syntax.py` da raiz: **não serve para este arquivo** — está hardcodado para `app/static/app.jsx`, `public/static/app.jsx` e `app/web_server.py`, é um contador ingênuo (acusa falso positivo de `(` em strings) e quebra com `UnicodeEncodeError` no console cp1252. Usei as verificações 2 e 3 como equivalente mais forte.
5. Grep de resíduos: `notebook-spiral` → 0; `rounded-2xl border` → apenas no modal do grafo (888, 1421, 1543, fora do escopo); `style={{ width:` e `Math.max(4,` → 0; pills antigas das abas → 0.

## Riscos conhecidos / pendências

1. **`sr-only` não existe em `styles.css`** (não há nenhuma ocorrência). Para não deixar o texto descritivo visível, os dois `<p id="sb-modal-*-desc">` usam `className="sr-only"` **mais** `style={srOnlyStyle}` (recorte inline). Quando o `.sr-only` for implementado, o `srOnlyStyle` pode ser removido.
2. **Nomenclatura do empty state**: adotei a do CARD_SPEC §11 (`.nb-empty-ic/-t/-p`). O LAYOUT §3.5 usa `__icon/__title/__text`. Se o CSS seguir o LAYOUT, basta renomear as 3 classes no bloco 336-339.
3. Empty state implementado **apenas** na aba Diário, conforme o escopo (Turmas e Cobertura continuam sem empty state).
4. `.nb-page` traz `nb-stagger` (literal do spec) e o container da lista também; como `--index` herda, o `ruler`/`body` animam com o mesmo delay da página (transform composto). Se o motion parecer duplicado, retirar `nb-stagger` do container (linha 434).
5. Rótulos das abas encurtados (spec §1.2); a contagem agora é o chip `.nb-tab__count` com `aria-label="N registros"`.
6. Ícones Material Symbols mantidos com tamanhos explícitos (`text-[14px]/[16px]/[18px]`) porque o CSS `.nb-*` do spec foi escrito para SVG inline.
7. Nenhuma classe nova foi criada por mim: `badge-code` e `badge-focus` (styles.css:343/354) e `material-symbols-fill` (index.html) já existiam; `nb-*` dependem do CSS em andamento.
