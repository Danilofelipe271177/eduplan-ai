# SD3 — Layout & Interaction Designer
## Especificação de Layout e Interação: "Caderno Pedagógico & Memória de Turmas"

| Campo | Valor |
| --- | --- |
| Tela | SecondBrain (`public/static/js/views/SecondBrain.jsx`) |
| View raiz | container `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-8 animate-fade-in` (linha 126) |
| Componentes reutilizáveis | `window.PageHero` (`js/components/PageHero.jsx`), `window.ModalBase` (`js/components/ModalBase.jsx`) |
| Tokens e utilitários | `public/static/styles.css` (tokens 7-160, utilitários 264-1380, espiral 1387-1423) |
| Escopo deste documento | especificação executável (HTML/classes exatas) para a fase de implementação |
| Restrição | este arquivo é a única escrita autorizada; nenhum arquivo de código é alterado nesta fase |

---

## 0. Premissas e achados de código (baseline)

Todo o spec abaixo parte destes fatos verificados no repositório:

1. **Tablist atual = pílulas** (linhas 154-202): `role="tablist"` com 3 `<button role="tab">` em `rounded-full`. **Não existe** `tabIndex` roving, **não existe** `onKeyDown` (setas/Home/End) e **não existe** `tabIndex={0}` nos `tabpanel` (linhas 206, 312, 373).
2. **Espiral com dois defeitos estruturais** (`styles.css:1390-1423`):
   - `.notebook-spiral { border-left: 28px solid ... }` tem especificidade igual à da utilitária `.border` (1px) do Tailwind CDN (ambas 0,1,0). O vencedor depende da ordem: o `<script>` do CDN está em `index.html:32` e o `<link>` de `styles.css` em `index.html:173`. Risco real de a faixa de 28px ser sobrescrita para 1px.
   - `.notebook-spiral::before { left: -22px }` posiciona os anéis **na área da borda**, ou seja, **fora da padding box**. O card (linha 216) usa `overflow-hidden`; conforme MDN e W3C, `overflow: hidden` recorta **na padding box**. Consequência: os anéis são recortados e não aparecem — só a faixa lisa da borda é visível.
3. **Animações mortas**: `.animate-fade-in` (linhas 126, 1962, 2079) e `.animate-slide-up` (`ModalBase.jsx:51`) são usadas mas **não existem** em `styles.css` nem em `index.html`. Hoje não há animação de entrada de página nem de modal (existe `@keyframes fadeInUp` em `styles.css:768`, mas nenhuma classe o referencia).
4. **3 modais inline, sem `ModalBase`**: Nova Turma (linhas 1961-2075), Novo Diário (linhas 2078-2308) e modal imersivo do Grafo (linha 941). Todos sem `role="dialog"`, sem Escape, sem scroll-lock, sem devolução de foco ao gatilho.
5. **Os três painéis têm a mesma carimbo visual**: turmas (linha 216), diário (linha 315) e cobertura (linhas 379 e 486) usam `rounded-2xl + border + bg-card/bg-white + shadow-xs`.
6. **Tokens já prontos**: `--motion-spring: cubic-bezier(0.22,1,0.36,1)` e `--motion-stagger: 80ms` (`styles.css:876-877`); `@keyframes staggerIn` (598); `:focus-visible` global (879); bloco `prefers-reduced-motion` global (959); `.skeleton` (910); `.badge-code/.badge-focus/.badge-tech` (343-372); `.btn-stitch-primary` (449); `.ui-card` (264).
7. **Escala de espaçamento do Tailwind modificada** no `tailwind.config` (`index.html:134-143`): `xs=4px`, `sm=12px`, `base=8px`, `md=24px`, `lg=40px`, `xl=64px`, `gutter=24px`. Os passos numéricos (`px-4=16px`, `px-6=24px`, `px-8=32px`, `gap-6=24px`, `max-w-7xl=1280px`) seguem a escala padrão e são os usados neste documento.
8. **Ações do PageHero** (linhas 136-149) têm altura ~38px (`py-2.5` + `text-xs/sm`), abaixo do alvo de toque de 44px.

---

## 1. Abas como abas de caderno (etiquetas de índice)

### 1.1 Princípio visual

Substituir as pílulas por **etiquetas de índice** assentadas numa fita horizontal de 2px. Cada aba é um retângulo com cantos superiores arredondados (`12px 12px 0 0`). A aba ativa assume o mesmo fundo da página abaixo dela e **interrompe** a fita, formando a continuidade etiqueta -> página; ainda ganha uma barra interna de 2px no topo (`inset 0 2px 0`) como marca de "aba corrente".

O `role="tablist"`, o `aria-selected` e a navegação por setas são **obrigatórios e permanecem**. O que muda é a pele, os rótulos e a semântica de foco (roving tabindex).

### 1.2 HTML/JSX exato

```jsx
{/* Livro = abas + painel colados (nenhum gap entre eles) */}
<div className="nb-book">

  <div
    role="tablist"
    aria-label="Seções do Caderno Pedagógico"
    className="nb-tablist"
    onKeyDown={onTabKeyDown}
  >
    {NB_TABS.map((t) => (
      <button
        key={t.key}
        type="button"
        role="tab"
        id={t.id}
        aria-selected={secondBrainTab === t.key}
        aria-controls={t.panel}
        tabIndex={secondBrainTab === t.key ? 0 : -1}
        onClick={() => setSecondBrainTab(t.key)}
        className="nb-tab"
      >
        <span aria-hidden="true" className="material-symbols-outlined nb-tab__icon">{t.icon}</span>
        <span className="nb-tab__label">{t.label}</span>
        {t.count !== null && <span className="nb-tab__count">{t.count}</span>}
      </button>
    ))}
  </div>

  {secondBrainTab === 'turmas' && (
    <div role="tabpanel" id="sb-panel-turmas" aria-labelledby="sb-tab-turmas" tabIndex={0}
         className="nb-panel nb-panel--turmas">
      {/* conteúdo seção 2 e 3 */}
    </div>
  )}
  {/* idem para sb-panel-diario e sb-panel-cobertura */}
</div>
```

Constante de abas (centraliza ordem de teclado e evita JSX repetido):

```js
const NB_TABS = [
  { key: 'turmas',    id: 'sb-tab-turmas',    panel: 'sb-panel-turmas',
    icon: 'groups',       label: 'Turmas',         count: classesList.length },
  { key: 'diario',    id: 'sb-tab-diario',    panel: 'sb-panel-diario',
    icon: 'auto_stories', label: 'Diário',         count: journalEntries.length },
  { key: 'cobertura', id: 'sb-tab-cobertura', panel: 'sb-panel-cobertura',
    icon: 'analytics',    label: 'Cobertura BNCC', count: null }
];
```

Justificativa dos rótulos curtos: os rótulos atuais ("Diário de Bordo & Reflexões (12)", "Mapa de Cobertura BNCC") somam cerca de 760px; com a sidebar de 280px aberta e gutters de 32px, sobram ~440px em telas de 768px. A contagem passa a chip `.nb-tab__count`; o total permanece legível por tecnologia assistiva via `aria-label` no chip quando necessário (`aria-label={`${t.label}: ${t.count} registros`}`).

### 1.3 CSS exato (bloco `/* SD3-1 */` a acrescentar em styles.css na fase de implementação)

```css
/* ── SD3-1.3 — Abas de caderno (etiquetas de índice) ── */
.nb-book {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.nb-tablist {
  display: flex;
  align-items: flex-end;
  gap: 0;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  scroll-snap-type: x proximity;
}
.nb-tablist::-webkit-scrollbar { display: none; }

/* fita: fecha a largura que as abas não cobrem */
.nb-tablist::after {
  content: '';
  flex: 1 0 24px;
  min-width: 24px;
  border-bottom: 2px solid var(--border-strong);
}

.nb-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 16px 12px;
  font-family: var(--font-body);
  font-size: 0.8125rem;
  line-height: 1.125rem;
  font-weight: 700;
  color: var(--text-secondary);
  white-space: nowrap;
  background-color: transparent;
  border: 1px solid transparent;
  border-bottom: 2px solid var(--border-strong);
  border-radius: 12px 12px 0 0;
  scroll-snap-align: start;
  cursor: pointer;
  transition:
    transform 180ms var(--motion-spring),
    background-color 160ms ease,
    color 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.nb-tab:hover {
  color: var(--foreground);
  background-color: rgba(30, 157, 241, 0.06);
}

.nb-tab[aria-selected='true'] {
  color: var(--foreground);
  background-color: var(--bg-surface);
  border-color: var(--border);
  border-bottom-color: var(--bg-surface);
  box-shadow: inset 0 2px 0 var(--primary-strong);
  z-index: 1;
}

.nb-tab__icon  { font-size: 18px; }
.nb-tab__label { letter-spacing: -0.01em; }

.nb-tab__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 9999px;
  background-color: var(--accent);
  color: var(--accent-foreground);
  font-size: 0.6875rem;
  font-weight: 700;
}
.nb-tab[aria-selected='true'] .nb-tab__count {
  background-color: var(--primary-strong);
  color: #ffffff;
}

/* painel = página do livro, colada na fita */
.nb-panel {
  background-color: var(--bg-surface);
  border: 1px solid var(--border);
  border-top: none;
  border-radius: 0 0 var(--r-lg) var(--r-lg);
  padding: var(--nb-page-pad);
  overflow: hidden;
  animation: nbPageIn 220ms var(--motion-spring) both;
}

@keyframes nbPageIn {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}
```

Decisões que sustentam a marcação:

- **Sem margens negativas**: nada sai da caixa de rolagem da tablist, portanto a fita nunca é recortada por `overflow-x: auto` no mobile (recorde: `overflow: hidden/auto` recorta na padding box).
- **A fita é desenhada por aba (border-bottom de 2px) + `::after` preenchedor**: funciona mesmo com a tablist rolável; a linha é interrompida apenas sob a aba ativa, exatamente como uma divisória de caderno.
- `gap: 0` entre abas elimina buracos de 6px na fita; a aba ativa ganha `border-color` lateral para se destacar.
- A estilização responde **somente** a `[aria-selected='true']`; nada depende de classes de estado duplicadas.

### 1.4 Teclado e ARIA (ativação automática)

```js
const onTabKeyDown = (e) => {
  const order = NB_TABS.map(t => t.key);
  const i = order.indexOf(secondBrainTab);
  let next = null;
  if (e.key === 'ArrowRight')      next = order[(i + 1) % order.length];
  else if (e.key === 'ArrowLeft')  next = order[(i - 1 + order.length) % order.length];
  else if (e.key === 'Home')       next = order[0];
  else if (e.key === 'End')        next = order[order.length - 1];
  if (!next) return;
  e.preventDefault();
  setSecondBrainTab(next);
  const el = document.getElementById(`sb-tab-${next}`);
  if (el) {
    el.focus();
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
};
```

Contrato ARIA:

| Regra | Como é atendido |
| --- | --- |
| Um único tabstop no tablist | `tabIndex={0}` só na aba ativa, `-1` nas demais (roving tabindex) |
| Estado | `aria-selected` booleano, nunca string |
| Associação | `aria-controls` no tab; `aria-labelledby` no tabpanel |
| Painel focável | `tabIndex={0}` em cada `tabpanel` |
| Ativação | automática (troca imediata na seta) — aceitável porque os painéis são baratos de renderizar |
| Semântica | apenas 1 `role="tablist"` na página; os botões do PageHero continuam `button` comuns, fora do tablist |
| Descritivo | `aria-label="Seções do Caderno Pedagógico"` mantido no tablist |

---

## 2. Grid e ritmo

### 2.1 Container, largura máxima e padding

| Nível | Classe/token | Valor |
| --- | --- | --- |
| Página | `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` (linha 126) | max 1280px; gutter 16 / 24 / 32px |
| PageHero -> livro | `space-y-8` (linha 126) | 32px |
| Livro (`.nb-book`) | — | 100% do conteúdo do container, com `min-width: 0` |
| Painel (`.nb-panel`) | `--nb-page-pad` | 24px desktop, 16px abaixo de 768px |
| Card de turma | `--nb-card-pad` | 20px desktop, 16px abaixo de 768px |
| Blocos dentro do painel | `space-y-6` | 24px |
| Cards do grid | `gap` | 24px desktop, 16px abaixo de 768px |
| KPIs (fita métrica) | `gap-px` sobre fundo `--border` | hairline de 1px |

### 2.2 Colunas por breakpoint (contrato de grid)

| Bloco | < 640px | 640-767px | 768-1023px (md) | >= 1024px (lg) |
| --- | --- | --- | --- | --- |
| Turmas (fichas com espiral) | 1 coluna | 1 coluna | 2 colunas | 3 colunas |
| KPIs (fita métrica) | 1 coluna | 2 colunas | 2 colunas | 5 colunas |
| Barras de progressão por turma | 1 coluna | 1 coluna | 1 coluna | 3 colunas |
| Diário: blocos "funcionou / melhorar" | 1 coluna | 1 coluna | 2 colunas | 2 colunas |
| Diário: entrada (folha pautada) | largura total | largura total | largura total | largura total |

Classes exatas que implementam a tabela (preservando os breakpoints já usados no código):

```jsx
{/* ABA TURMAS */}
<div className="nb-grid nb-grid--turmas nb-stagger">...</div>

{/* ABA COBERTURA - KPIs */}
<div className="nb-tape nb-stagger">...</div>

{/* ABA COBERTURA - barras por turma (hoje: linha 579) */}
<div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">...</div>

{/* ABA DIARIO - blocos internos (hoje: linha 335) */}
<div className="grid grid-cols-1 md:grid-cols-2 gap-4">...</div>
```

### 2.3 Espiral: tokens e compensação no grid

**Diagnóstico.** `.notebook-spiral` usa `border-left: 28px` dentro de `box-sizing: border-box`, portanto a caixa externa do card **não cresce** — o grid não precisa de ajuste de largura. O desequilíbrio é interno: o conteúdo de cada card começa `28px + padding` à direita da borda, criando duas linhas de texto diferentes dentro do mesmo painel (título do painel x título do card) e deslocando o bloco de conteúdo para a direita em relação à coluna.

**Tokens (a acrescentar em `:root`):**

```css
:root {
  --nb-spiral: 28px;     /* fita da espiral */
  --nb-card-pad: 20px;   /* padding interno das fichas */
  --nb-page-pad: 24px;   /* padding do painel */
  --nb-inset: calc(var(--nb-spiral) + var(--nb-card-pad));  /* 48px desktop */
}
@media (max-width: 767px) {
  :root {
    --nb-spiral: 20px;
    --nb-card-pad: 16px;
    --nb-page-pad: 16px;
    --nb-inset: calc(var(--nb-spiral) + var(--nb-card-pad)); /* 36px mobile */
  }
}
```

**Plano A - recomendado (alinhamento óptico por margem negativa).** O grid é puxado para a esquerda exatamente pelo inset; a fita da espiral encosta na borda do painel (vira a lombada da página) e **todo texto do painel cai numa única linha vertical**.

```css
.nb-panel--turmas {
  padding-left: var(--nb-inset);        /* títulos do painel em x = 48 */
  padding-right: var(--nb-page-pad);
}

.nb-grid--turmas {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  margin-left: calc(-1 * var(--nb-inset));  /* coluna 1 colada na borda do painel */
}
@media (min-width: 768px) {
  .nb-grid--turmas { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
}
@media (min-width: 1024px) {
  .nb-grid--turmas { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

.nb-card-spiral {
  padding: var(--nb-card-pad);
}
```

Matemática verificada (desktop, Plano A):

| Medida | Cálculo | Valor |
| --- | --- | --- |
| Linha de texto do painel | `--nb-inset` | 48px a partir da borda do painel |
| Linha de texto do card 1 | -48 (margem) + 28 (fita) + 20 (pad) | 48px — idêntica |
| Borda esquerda do card 1 | 48 - 48 | 0 — encosta na borda do painel |
| Borda direita do grid | content-right do painel | recuo de 24px (padding direito) — recuo intencional da lombada |
| Saída do painel | — | nenhuma; `overflow: hidden` no painel recorta os cantos arredondados |

**Plano B - fallback (sem margem negativa).** Se a margem negativa causar qualquer problema de render, manter o padding padrão do painel e aplicar o mesmo inset só nos títulos internos:

```jsx
<div className="nb-panel nb-panel--turmas">
  <h3 className="nb-inset-title">Minhas Turmas</h3>
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">...</div>
</div>
```

```css
.nb-inset-title { padding-left: calc(var(--nb-inset) - var(--nb-page-pad)); }
```

Nesse plano a fita fica 24px dentro da borda do painel e a linha de texto dos cards permanece em 68px: o alinhamento entre títulos e cards é preservado, com o custo de a lombada não encostar na borda.

**Não fazer:** compensar com `gap` negativo, com `transform` no grid ou aumentando a `width` dos cards. Qualquer uma dessas opções quebra `minmax(0,1fr)` e pode gerar `overflow-x` no mobile.

### 2.4 Correção estrutural obrigatória da espiral (pré-requisito do Plano A)

Para a fita e os anéis renderizarem de forma determinística (independente da ordem de injeção do Tailwind CDN) e não serem recortados pelo `overflow`:

```css
/* substitui styles.css:1390-1423 */
.notebook-spiral.notebook-spiral {      /* (0,2,0) vence .border e .p-* do Tailwind */
  position: relative;
  box-sizing: border-box;
  padding-left: calc(var(--nb-card-pad) + var(--nb-spiral));
  background-color: var(--card);
  background-image: linear-gradient(to right,
      var(--nb-spiral-bg) 0 var(--nb-spiral),
      transparent var(--nb-spiral));
  border-radius: 4px 16px 16px 4px;
}

/* anéis DENTRO da padding box (left >= 0): nunca recortados por overflow */
.notebook-spiral.notebook-spiral::before {
  content: '';
  position: absolute;
  top: 14px;
  bottom: 14px;
  left: 6px;
  width: calc(var(--nb-spiral) - 12px);
  background-image:
    radial-gradient(circle, #0b1120 35%, transparent 40%),
    linear-gradient(to right, transparent 10%, #94a3b8 20%, #cbd5e1 50%, #94a3b8 80%, transparent 90%);
  background-size: 16px 26px, 16px 26px;
  background-repeat: repeat-y;
  background-position: center top;
  opacity: 0.9;
  z-index: 1;
  pointer-events: none;
  filter: drop-shadow(1px 2px 2px rgba(0, 0, 0, 0.15));
}

:root { --nb-spiral-bg: #f1f5f9; }
.dark  { --nb-spiral-bg: #0b1120; }
.dark .notebook-spiral.notebook-spiral::before {
  background-image:
    radial-gradient(circle, #020617 35%, transparent 40%),
    linear-gradient(to right, transparent 10%, #334155 20%, #64748b 50%, #334155 80%, transparent 90%);
  filter: drop-shadow(1px 2px 3px rgba(0, 0, 0, 0.4));
}
```

Efeito colateral benéfico: `border-left` deixa de existir, então desaparece o conflito com `.border` (Tailwind) e a faixa passa a ser `background-image`, visível inclusive em impressão.

### 2.5 Ritmo vertical

| Onde | Classe | Passo |
| --- | --- | --- |
| PageHero -> livro | `space-y-8` | 32px |
| Abas -> conteúdo | `.nb-panel` `padding-top` | 24px (a fita faz a transição) |
| Blocos dentro do painel | `space-y-6` | 24px |
| Cards do grid | `gap` | 24px |
| Título -> subtítulo do card | `space-y-3` | 12px |
| Fichas de KPI | `gap-px` + fundo `--border` | 1px |

---

## 3. Hierarquia dos 3 painéis

Objetivo: os três são "caderno", mas com **três papéis de papel diferentes**. Nenhum volta a usar `rounded-2xl + border + shadow-xs` como identidade principal.

### 3.1 Aba Turmas — fichas de capa com espiral (identidade: encadernação)

- Superfície: ficha com `.notebook-spiral` (fita + anéis) e cantos `4px 16px 16px 4px`.
- Faixa de cor por disciplina no topo (2px, já existente na linha 219): manter, sempre acompanhada de rótulo textual (`Geografia • Vespertino`) — a cor nunca informa sozinha.
- Cabeçalho: etiqueta `text-xs font-bold uppercase tracking-wider text-primary-strong`, nome da turma em `text-lg font-bold` e chip de alunos à direita.
- Rodapé: divisor `border-t` + ações com alvo de toque de 44px (seção 6.2).
- A espiral é exclusiva desta aba: **não** aplicar `.notebook-spiral` em diário, cobertura, KPIs nem no corpo dos modais (nos modais, só na capa — seção 4.3).

```jsx
<article
  className="notebook-spiral nb-card-spiral nb-card-cap group"
  style={{ '--index': i }}
  onClick={() => { /* abre grafo */ }}
>
  <div className="nb-card-cap__accent" aria-hidden="true" />
  ...
</article>
```

```css
.nb-card-cap {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border);
  box-shadow: var(--s-sm);
  cursor: pointer;
  transition:
    transform 160ms var(--motion-spring),
    border-color 160ms ease,
    box-shadow 160ms ease;
}
.nb-card-cap:hover {
  transform: translateY(-2px);
  border-color: rgba(30, 157, 241, 0.5);
  box-shadow: var(--s-md);
}
.nb-card-cap:active { transform: translateY(0); }

.nb-card-cap__accent {
  position: absolute;
  top: 0;
  left: var(--nb-spiral);
  right: 0;
  height: 2px;
  background-color: var(--primary);
  opacity: 0;
  transition: opacity 160ms ease;
}
.nb-card-cap:hover .nb-card-cap__accent,
.nb-card-cap:focus-within .nb-card-cap__accent { opacity: 1; }
```

### 3.2 Aba Diário — folha pautada com margem vermelha (identidade: papel pautado)

O próprio painel vira a folha: sem cards emoldurados. As entradas são blocos de texto separados por filete, sobre pauta azul clara, com a margem vermelha vertical correndo pela página inteira.

```jsx
<div role="tabpanel" id="sb-panel-diario" aria-labelledby="sb-tab-diario" tabIndex={0}
     className="nb-panel nb-panel--diario nb-stagger">
  {journalEntries.map((j, i) => (
    <article key={j.id} className="nb-entry" style={{ '--index': i }}>
      <header className="nb-entry__head">
        <span className="nb-entry__stamp">{j.class_name} / {j.date}</span>
        <span
          className="nb-entry__rating"
          role="img"
          aria-label={`Avaliação da aula: ${j.rating || 5} de 5`}
        >
          {Array.from({ length: j.rating || 5 }).map((_, k) => (
            <span key={k} aria-hidden="true"
                  className="material-symbols-outlined material-symbols-fill nb-entry__star">star</span>
          ))}
        </span>
        <h3 className="nb-entry__title">{j.theme}</h3>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="nb-note nb-note--good">
          <div className="nb-note__label">
            <span aria-hidden="true" className="material-symbols-outlined">thumb_up</span>
            <span>O que funcionou muito bem</span>
          </div>
          <p>{j.what_worked}</p>
        </div>
        <div className="nb-note nb-note--improve">
          <div className="nb-note__label">
            <span aria-hidden="true" className="material-symbols-outlined">psychology</span>
            <span>O que ajustar na próxima aula</span>
          </div>
          <p>{j.what_to_improve}</p>
        </div>
      </div>

      {j.bncc_codes && j.bncc_codes.length > 0 && (
        <div className="flex items-center gap-2 pt-2">
          <span className="text-xs font-semibold text-slate-500">Habilidades mobilizadas:</span>
          <div className="flex flex-wrap gap-1.5">
            {j.bncc_codes.map((c, idx) => <span key={idx} className="badge-code">{c}</span>)}
          </div>
        </div>
      )}
    </article>
  ))}
</div>
```

```css
/* ── SD3-3.2 — Folha pautada (o painel É a folha) ── */
:root {
  --nb-rule: rgba(30, 157, 241, 0.14);
  --nb-rule-step: 32px;
  --nb-margin-color: rgba(244, 33, 46, 0.55);
  --nb-margin-x: 47px;
}
@media (max-width: 767px) {
  :root { --nb-rule-step: 28px; --nb-margin-x: 27px; }
}

.nb-panel--diario {
  padding: var(--nb-page-pad);
  padding-left: calc(var(--nb-margin-x) + 20px);
  background-color: var(--bg-surface);
  background-image:
    linear-gradient(to right,
      transparent 0 calc(var(--nb-margin-x) - 1px),
      var(--nb-margin-color) calc(var(--nb-margin-x) - 1px) var(--nb-margin-x),
      transparent var(--nb-margin-x)),
    repeating-linear-gradient(to bottom,
      transparent 0 calc(var(--nb-rule-step) - 1px),
      var(--nb-rule) calc(var(--nb-rule-step) - 1px) var(--nb-rule-step));
  background-position: 0 0, 0 var(--nb-page-pad);
  background-repeat: no-repeat, repeat;
}

.nb-entry {
  padding: 4px 0 24px;
  border-bottom: 1px solid var(--border-strong);
}
.nb-entry:last-child { border-bottom: none; padding-bottom: 0; }

.nb-entry__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 8px;
}
.nb-entry__stamp {
  display: inline-block;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-secondary);
  border: 1px dashed var(--border-strong);
  border-radius: 6px;
  padding: 2px 8px;
  transform: rotate(-1deg);   /* transform estático: não custa layout */
}
.nb-entry__title {
  flex: 1 1 100%;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--foreground);
}
.nb-entry__star { font-size: 18px; color: var(--accent-warning); }

/* fitas adesivas no lugar dos dois cards coloridos (linhas 336 e 344) */
.nb-note {
  border-left: 3px solid currentColor;
  background-color: transparent;
  padding: 12px 16px;
  border-radius: 0 var(--r-md) var(--r-md) 0;
}
.nb-note__label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  font-weight: 700;
}
.nb-note p { color: var(--foreground); font-size: 0.8125rem; line-height: 1.5rem; }
.nb-note--good    { color: #047857; background-color: rgba(4, 120, 87, 0.06); }
.nb-note--improve { color: #b45309; background-color: rgba(180, 83, 9, 0.06); }
```

Regras da folha pautada:

- Pauta e margem são **decorativas** (`background-image`), com traço de pauta a 14% de opacidade — não reduzem o contraste do texto (que segue sobre `--bg-surface`).
- Passo de 32px, iniciando no `padding-top` do painel. O texto não precisa bater linha a linha (é papel, não editor), mas o filete de separação entre entradas (1px `--border-strong`) é obrigatório para dar ritmo de "página seguinte".
- Texto das fitas adesivas usa `#047857` e `#b45309` (>= 4.8:1 sobre branco), não `emerald-600`/`amber-600` (ver 7.1).
- Reutilizar `.badge-code` (styles.css:343) para os códigos de habilidade, em vez dos `rounded text-xs font-mono` atuais.

### 3.3 Aba Cobertura — páginas com régua e medidor (identidade: instrumento de medida)

**(a) Fita métrica de KPIs** — as 5 fichas deixam de ser 5 cards soltos e viram uma tira única dividida por hairlines, com régua de ticks no topo:

```jsx
<div className="nb-tape nb-stagger">
  {KPI_LIST.map((k, i) => (
    <div key={k.label} className="nb-kpi" style={{ '--index': i }}>
      <span className="nb-kpi__label">{k.label}</span>
      <span className="nb-kpi__value">{k.value} <small>{k.unit}</small></span>
      <span className="nb-kpi__foot">{k.foot}</span>
    </div>
  ))}
</div>
```

```css
.nb-tape {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1px;
  background-color: var(--border);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  overflow: hidden;
}
@media (min-width: 640px)  { .nb-tape { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .nb-tape { grid-template-columns: repeat(5, minmax(0, 1fr)); } }

.nb-kpi {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background-color: var(--bg-surface);
  padding: 16px 16px 14px;
}
.nb-kpi::before {                       /* régua: ticks de 8px no topo */
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 8px;
  background-image: repeating-linear-gradient(to right,
    var(--border-strong) 0 1px, transparent 1px 8px);
  opacity: 0.8;
}
.nb-kpi__label {
  font-size: 0.6875rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--primary-strong);
}
.nb-kpi__value {
  font-size: 1.25rem;
  font-weight: 900;
  color: var(--foreground);
  font-variant-numeric: tabular-nums;
}
.nb-kpi__value small { font-size: 0.75rem; font-weight: 600; color: var(--text-secondary); }
.nb-kpi__foot {
  font-size: 0.75rem;
  color: var(--text-secondary);
  border-top: 1px solid var(--border);
  padding-top: 8px;
}
```

**(b) Página de progressão por turma** — cada turma vira uma "página" com régua vertical à esquerda e barras lidas como medidores:

```jsx
<div className="nb-page nb-stagger" style={{ '--index': i }}>
  <div className="nb-page__ruler" aria-hidden="true" />
  <div className="nb-page__body">
    <header className="nb-page__head">
      <span className="nb-page__title">
        <span aria-hidden="true" className="material-symbols-outlined">school</span>
        <span>{cls.name} ({cls.subject})</span>
      </span>
      <span className="badge-focus">{cls.taught_skills?.length || 0} habilidades no total</span>
    </header>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
      <div className="nb-meter" data-tone="bncc">
        <div className="nb-meter__head">
          <span>1. BNCC Geral</span><strong>{stats.pctBncc.toFixed(1)}%</strong>
        </div>
        <div className="nb-meter__track">
          <div className="nb-meter__fill" style={{ '--pct': stats.pctBncc / 100 }} />
        </div>
        <div className="nb-meter__foot">
          <span>{stats.taughtBncc} de {stats.totalBncc} registradas</span>
          <span>{Math.max(0, stats.totalBncc - stats.taughtBncc)} restantes</span>
        </div>
      </div>
      {/* idem data-tone="comp" e data-tone="rn" */}
    </div>

    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border">
      <span className="text-xs font-bold text-slate-500 mr-1">Habilidades conectadas:</span>
      {cls.taught_skills?.map((code) => (
        <span key={code} className={`badge-code ${code.startsWith('RN-') ? 'badge-code--rn' : ''}`}>
          {code}
        </span>
      ))}
    </div>
  </div>
</div>
```

```css
.nb-page {
  position: relative;
  display: flex;
  gap: 20px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  padding: 20px;
  padding-left: 12px;
}
.nb-page__ruler {
  flex: 0 0 24px;
  align-self: stretch;
  background-image:
    repeating-linear-gradient(to bottom, var(--border-strong) 0 1px, transparent 1px 8px),
    linear-gradient(to right, transparent 11px, var(--border) 11px 12px, transparent 12px);
  background-size: 8px 100%, 24px 100%;
  background-repeat: no-repeat, no-repeat;
  border-radius: 4px;
}
.nb-page__body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.nb-page__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}
.nb-page__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1rem;
  font-weight: 800;
  color: var(--foreground);
}
.nb-page__title .material-symbols-outlined { color: var(--primary-strong); }

.nb-meter { display: flex; flex-direction: column; gap: 8px; padding: 14px; border: 1px solid var(--border); border-radius: var(--r-md); background-color: var(--bg-surface); }
.nb-meter__head, .nb-meter__foot {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.75rem;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}
.nb-meter__head strong { font-weight: 800; color: var(--foreground); }
.nb-meter__track {
  position: relative;
  height: 8px;
  border-radius: 9999px;
  background-color: var(--muted);
  overflow: hidden;
}
.nb-meter__track::after {               /* ticks do medidor sobre a trilha */
  content: '';
  position: absolute;
  inset: 0;
  background-image: repeating-linear-gradient(to right,
    rgba(15, 20, 25, 0.18) 0 1px, transparent 1px 10%);
  pointer-events: none;
}
.nb-meter__fill {
  height: 100%;
  width: 100%;
  border-radius: 9999px;
  transform: scaleX(var(--pct, 0));
  transform-origin: left center;
  transition: transform 500ms var(--motion-spring);
}
.nb-meter[data-tone='bncc'] .nb-meter__fill { background-color: var(--chart-1); }
.nb-meter[data-tone='comp'] .nb-meter__fill { background-color: var(--accent-tech); }
.nb-meter[data-tone='rn']   .nb-meter__fill { background-color: var(--accent-warning); }
```

Mudança obrigatória de implementação: as barras atuais animam `width` (linhas 595, 616 e 640). `width` é propriedade de layout e força recalculo a cada frame. Trocar para `transform: scaleX()` com largura fixa em 100% — mesma leitura visual, animação em compositor (seção 5).

### 3.4 Matriz de diferenciação (resumo)

| Elemento | Turmas | Diário | Cobertura |
| --- | --- | --- | --- |
| Superfície do painel | página lisa `--bg-surface` | folha pautada + margem vermelha | página lisa `--bg-surface` |
| Unidade de conteúdo | ficha de capa com espiral | entrada com filete separador | fita métrica + página com régua |
| Moldura | `border` + cantos `4 16 16 4` | sem moldura; filete 1px | hairline 1px (`gap-px`) e `border` 1px |
| Sinal de identidade | faixa de cor da disciplina no topo | margem vermelha vertical | ticks de régua e cores de medidor |
| Tipografia dominante | `text-lg` bold no nome da turma | `text-lg` bold no tema + mono no carimbo | `text-xl` black tabular nos valores |
| Movimento de entrada | stagger de fichas | stagger de entradas | stagger de fichas KPI e páginas |
| Hover | elevação de 2px + filete de cor | filete da entrada fica `--border-strong` | borda do medidor/página fica `--primary` |

### 3.5 Empty states ilustrados

Hoje as três abas simplesmente renderizam nada quando as listas estão vazias. Especificação única:

```jsx
<div className="nb-empty" role="status">
  <span aria-hidden="true" className="material-symbols-outlined nb-empty__icon">{icon}</span>
  <p className="nb-empty__title">{title}</p>
  <p className="nb-empty__text">{text}</p>
  {action}
</div>
```

```css
.nb-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 220px;
  padding: 32px 24px;
  text-align: center;
  border: 1px dashed var(--border-strong);
  border-radius: var(--r-lg);
  background-color: var(--bg-surface);
}
.nb-empty__icon {
  font-size: 40px;
  color: var(--primary-strong);
  opacity: 0.8;
}
.nb-empty__title { font-size: 1rem; font-weight: 700; color: var(--foreground); }
.nb-empty__text  { font-size: 0.8125rem; color: var(--text-secondary); max-width: 42ch; }
```

Conteúdos por aba:

| Aba | Ícone | Título | Texto | Ação |
| --- | --- | --- | --- | --- |
| Turmas | `groups` | Nenhuma turma cadastrada | Cadastre a primeira turma para começar a memória pedagógica. | botão "Nova Turma" |
| Diário | `auto_stories` | Nenhuma reflexão registrada | Registre a primeira pós-aula para montar o diário de bordo. | botão "Diário de Bordo" |
| Cobertura | `analytics` | Sem turmas para medir | A cobertura aparece assim que existir ao menos uma turma com habilidades. | botão "Nova Turma" |

Loading: reutilizar `.skeleton` (styles.css:910) na mesma geometria do painel (1 folha + 3 fichas na aba turmas; 1 folha pautada no diário; 5 fichas na fita métrica).

---

## 4. Modais

### 4.1 Avaliação de migração para `ModalBase`

| Modal | Linhas | Situação hoje | Decisão |
| --- | --- | --- | --- |
| Nova Turma | 1961-2075 | JSX inline: backdrop `bg-slate-900/60`, painel `max-w-lg`, sem Escape/scroll-lock/foco | **Migrar para `window.ModalBase`** (`size="lg"`) |
| Novo Diário | 2078-2308 | idem, mais `renderDiarioAiControls` dentro do form | **Migrar para `window.ModalBase`** (`size="lg"`) |
| Grafo da Turma | 941+ | overlay full-screen `max-w-6xl h-[92vh]` próprio, tema escuro | **Não migrar no formato atual**; extrair o contrato (ver 4.4) |

`ModalBase` já entrega: `role="dialog"`, `aria-modal`, `aria-labelledby`, Escape, scroll-lock do `body`, foco inicial no painel e `animate-slide-up` no painel (que precisa ser definido — ver 5.5). O que ainda falta e deve ser acrescentado no componente (fase de implementação):

```js
// ModalBase.jsx — adicionar no useEffect de montagem
const opener = document.activeElement;      // guarda o gatilho
return () => {
  ...
  if (opener && typeof opener.focus === 'function') opener.focus();  // devolve o foco
};
```

### 4.2 Estrutura JSX exata (padrão para os 2 modais de formulário)

```jsx
{isNewClassModalOpen && (
  <window.ModalBase
    onClose={() => setIsNewClassModalOpen(false)}
    labelledBy="sb-modal-turma-title"
    describedBy="sb-modal-turma-desc"
    size="lg"
    panelClassName="nb-modal"
  >
    <div className="nb-modal__cover nb-modal__cover--turma">
      <span aria-hidden="true" className="material-symbols-outlined nb-modal__cover-icon">groups</span>
      <div className="nb-modal__cover-text">
        <p className="nb-modal__eyebrow">Caderno Pedagógico</p>
        <h3 id="sb-modal-turma-title" className="nb-modal__title">Cadastrar Nova Turma</h3>
      </div>
      <button
        type="button"
        onClick={() => setIsNewClassModalOpen(false)}
        className="nb-modal__close"
        aria-label="Fechar diálogo"
      >
        <span aria-hidden="true" className="material-symbols-outlined">close</span>
      </button>
    </div>

    <div className="nb-modal__body">
      <p id="sb-modal-turma-desc" className="sr-only">
        Formulário de cadastro de turma com identificação, componente curricular, turno e observações de inclusão.
      </p>
      <form onSubmit={...} className="space-y-4">
        {/* campos existentes, linhas 1996-2055, inalterados */}
      </form>
    </div>
  </window.ModalBase>
)}
```

Mesma estrutura para o Novo Diário, com `nb-modal__cover--diario`, ícone `auto_stories`, `id="sb-modal-diario-title"` e `labelledBy="sb-modal-diario-title"`.

Ajustes nos rodapés dos dois formulários (hoje `px-4 py-2` e `px-5 py-2.5`, abaixo de 44px):

```jsx
<div className="flex items-center justify-end gap-3 pt-3">
  <button type="button" onClick={fechar} className="nb-btn-ghost">Cancelar</button>
  <button type="submit" className="btn-stitch-primary nb-btn-tall">Salvar Turma</button>
</div>
```

```css
.nb-btn-tall { min-height: 44px; padding: 10px 20px; font-size: 0.8125rem; }
.nb-btn-ghost {
  min-height: 44px;
  padding: 10px 16px;
  border-radius: var(--r-md);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-secondary);
  background-color: transparent;
  border: 1px solid transparent;
  transition: background-color 160ms ease, color 160ms ease;
}
.nb-btn-ghost:hover { background-color: var(--muted); color: var(--foreground); }
```

### 4.3 Capa colorida e sistema de espiral no modal

O painel do `ModalBase` já usa `overflow-hidden` (`ModalBase.jsx:51`), então **nada pode ser posicionado fora da padding box**. A espiral do modal é feita com `padding-left` no painel + pseudo-elemento com `left >= 0`.

```css
.nb-modal { padding-left: var(--nb-spiral); }   /* 28px de lombada em todo o modal */

.nb-modal__cover {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 76px;
  padding: 14px 16px 14px calc(var(--nb-spiral) + 4px);
  color: #ffffff;
}
.nb-modal__cover::before {                     /* anéis dentro da padding box */
  content: '';
  position: absolute;
  top: 10px;
  bottom: 10px;
  left: 6px;
  width: calc(var(--nb-spiral) - 12px);
  background-image:
    radial-gradient(circle, rgba(255, 255, 255, 0.75) 35%, transparent 40%),
    linear-gradient(to right, transparent 10%, rgba(255, 255, 255, 0.45) 20%, rgba(255, 255, 255, 0.7) 50%, rgba(255, 255, 255, 0.45) 80%, transparent 90%);
  background-size: 16px 24px, 16px 24px;
  background-repeat: repeat-y;
  background-position: center top;
  opacity: 0.9;
  pointer-events: none;
}

.nb-modal__cover--turma  { background: linear-gradient(135deg, #1e9df1 0%, #1565c0 100%); }
.nb-modal__cover--diario { background: linear-gradient(135deg, #047857 0%, #065f46 100%); }

.nb-modal__cover-icon {
  font-size: 28px;
  flex: 0 0 auto;
  color: #ffffff;
}
.nb-modal__cover-text { flex: 1 1 auto; min-width: 0; }
.nb-modal__eyebrow {
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.85);
}
.nb-modal__title {
  font-size: 1.125rem;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.01em;
}
.nb-modal__close {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.16);
  color: #ffffff;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms var(--motion-spring);
}
.nb-modal__close:hover { background-color: rgba(255, 255, 255, 0.28); }
.nb-modal__close:active { transform: scale(0.96); }

.nb-modal__body {
  padding: 20px 24px 24px calc(var(--nb-spiral) + 4px);
  max-height: calc(90vh - 76px);
  overflow-y: auto;
}
```

Contraste da capa: texto branco sobre `#1565c0` (5.7:1) e sobre `#065f46` (>= 5.5:1) — ver 7.1. Nunca usar `--primary` puro (`#1e9df1`, 2.9:1) como fundo de texto branco.

### 4.4 Modal do Grafo (linha 941) — adoção do contrato de diálogo

Migrar o grafo para `ModalBase` no formato atual não funciona: o painel do `ModalBase` limita `max-h-[90vh] overflow-y-auto` e `max-w-2xl`, incompatíveis com `max-w-6xl h-[92vh]` e layout interno fixo. Decisão: manter o overlay próprio e **adotar o contrato** dele:

```jsx
<div
  className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-950/92 animate-fade-in select-none"
>
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="sb-graph-title"
    tabIndex={-1}
    ref={graphPanelRef}
    className="bg-[#050814] border border-[#1e9df1]/40 rounded-3xl max-w-6xl w-full h-[92vh] max-h-[880px] shadow-2xl flex flex-col overflow-hidden text-white relative focus:outline-none"
  >
    <h2 id="sb-graph-title" className="sr-only">Rede neural curricular da turma {cls.name}</h2>
    ...
  </div>
</div>
```

Comportamentos obrigatórios (hoje ausentes): `Escape` fecha, `body.style.overflow = 'hidden'` enquanto aberto, foco inicial no painel, devolução do foco ao botão "Grafo" que abriu, e a tecla Tab permanece contida no diálogo (foco preso enquanto `aria-modal="true"`).

---

## 5. Motion

### 5.1 Tokens (reutilizar os existentes)

| Token | Valor | Origem |
| --- | --- | --- |
| `--motion-spring` | `cubic-bezier(0.22, 1, 0.36, 1)` | styles.css:876 |
| `--motion-stagger` | `80ms` | styles.css:877 |
| `--s-sm`, `--s-md` | sombras de elevação | styles.css:866-868 |

Regra geral: **somente `transform` e `opacity` animam** (mais `border-color`, `background-color`, `color` e `box-shadow` em transições de hover, que são baratas e não disparam layout). Nenhuma animação de `width`, `height`, `top`, `left`, `margin` ou `padding`.

### 5.2 Especificação concreta

| Onde | Classe/regra | Propriedades | Duração | Easing |
| --- | --- | --- | --- | --- |
| Entrada da lista (stagger) | `.nb-stagger > *` | `opacity`, `transform` (`staggerIn`) | 400ms | `var(--motion-spring)` |
| Troca de aba (painel) | `.nb-panel` (`nbPageIn`) | `opacity`, `transform` (8px) | 220ms | `var(--motion-spring)` |
| Hover de ficha de turma | `.nb-card-cap:hover` | `transform` (-2px), `box-shadow`, `border-color` | 160ms | spring / ease |
| Hover de aba | `.nb-tab` | `transform`, `background-color`, `color` | 160-180ms | ease / spring |
| Hover de linha do diário | `.nb-entry:hover` | `border-bottom-color` | 150ms | ease |
| Hover de página/KPI | `.nb-page:hover`, `.nb-kpi:hover` | `border-color` | 150ms | ease |
| Medidor (barra) | `.nb-meter__fill` | `transform: scaleX()` | 500ms | `var(--motion-spring)` |
| Botão (`:active`) | `.btn-stitch-primary:active` | `transform: scale(0.98)`, `filter` | 120ms | ease |
| Modal | `.animate-slide-up` (a definir) | `opacity`, `transform` (12px) | 240ms | `var(--motion-spring)` |
| Backdrop/página | `.animate-fade-in` (a definir) | `opacity`, `transform` (12px) | 320ms | `ease` |
| Carregamento | `.skeleton` (existente) | `transform` (shimmer) | 1400ms loop | `ease-in-out` |

### 5.3 Stagger na entrada da lista

Reutilizar `@keyframes staggerIn` (styles.css:598) e o token `--motion-stagger`:

```css
/* ── SD3-5.3 — stagger das listas ── */
.nb-stagger > * {
  animation: staggerIn 400ms var(--motion-spring) both;
  animation-delay: calc(min(var(--index, 0), 8) * var(--motion-stagger));
}
```

```jsx
<div className="nb-grid nb-grid--turmas nb-stagger">
  {classesList.map((cls, i) => (
    <article key={cls.id} className="notebook-spiral nb-card-spiral nb-card-cap group"
             style={{ '--index': i }}>
```

- `min(var(--index), 8)` limita o atraso total em 8 x 80ms = 640ms; a partir da 9a ficha o restante entra junto.
- `--index` é declarado por item; o container `.nb-stagger` também pode receber `data-stagger="on"` para ativar/desativar por aba.
- A classe vai junto com a key do React (`key={cls.id}`) para que a animação reinicie ao trocar de aba.

### 5.4 Barras de progresso (transform, não width)

```jsx
<div className="nb-meter__fill" style={{ '--pct': stats.pctBncc / 100 }} />
```

```css
.nb-meter__fill {
  width: 100%;
  transform: scaleX(var(--pct, 0));
  transform-origin: left center;
  transition: transform 500ms var(--motion-spring);
}
```

Substituir as linhas 595, 616 e 640 (`style={{ width: ... }}` + `transition-all duration-500`). A trilha mantém `overflow: hidden` e os ticks (`::after`) ficam acima do preenchimento.

### 5.5 Definição das classes hoje ausentes

Adicionar em `styles.css` (elas já são referenciadas em 6 pontos do código):

```css
@keyframes fadeInUpX {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-fade-in { animation: fadeInUpX 320ms ease both; }

@keyframes slideUpX {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-slide-up { animation: slideUpX 240ms var(--motion-spring) both; }
```

(Obs.: `fadeInUp` já existe em styles.css:768 e é usada por `.rubrica-anim-in`; reutilizar esse keyframe é aceitável, desde que o nome da classe esteja definido explicitamente.)

### 5.6 `prefers-reduced-motion`

O bloco global (styles.css:959) já zera `animation-duration` e `transition-duration` para `*`. Falta neutralizar os **delays**, senão os itens do stagger ficam invisíveis por até 640ms antes de aparecer:

```css
@media (prefers-reduced-motion: reduce) {
  .nb-stagger > * { animation-delay: 0ms !important; }
  .nb-panel, .animate-fade-in, .animate-slide-up { animation: none !important; }
  .nb-card-cap:hover { transform: none; }
  .nb-meter__fill { transition: none; }
}
```

Critério de aceitação: com a preferência ativa, nenhuma mudança de `transform` perceptível; troca de aba e hover continuam funcionais por cor/borda.

---

## 6. Responsividade

### 6.1 Regras para telas menores que 768px

| Tema | Regra | Classe/token exato |
| --- | --- | --- |
| Abas | rolagem horizontal embutida, sem barra visível, com snap | `.nb-tablist { overflow-x: auto; scroll-snap-type: x proximity }` (já em 1.3) |
| Alvo de toque | mínimo 44px em qualquer controle | `.nb-tab { min-height: 44px }`, `.nb-modal__close { width/height: 44px }`, `.nb-btn-tall { min-height: 44px }` |
| Sem scroll horizontal da página | nenhum elemento pode ultrapassar o container | `.nb-book { min-width: 0 }`, `.nb-panel { overflow: hidden }`, grids com `minmax(0, 1fr)`, sem larguras fixas em texto |
| Espiral | reduz e não pode cortar conteúdo | `--nb-spiral: 20px` (<768); anéis sempre com `left: 6px` (>= 0); `.nb-card-spiral { padding: var(--nb-card-pad) }` garante texto depois da fita |
| Painel | padding reduzido, margem vermelha reposicionada | `--nb-page-pad: 16px`, `--nb-margin-x: 27px` (<768) |
| Turmas | 1 coluna | `.nb-grid--turmas { grid-template-columns: minmax(0, 1fr) }` |
| KPIs | 1 coluna | `.nb-tape { grid-template-columns: minmax(0, 1fr) }` |
| Diário | blocos "funcionou/melhorar" empilhados | `grid grid-cols-1 md:grid-cols-2 gap-4` |
| Modais | folha de baixo, corpo rolável | `ModalBase` `p-4` + `.nb-modal__body { max-height: calc(90vh - 76px); overflow-y: auto }` |
| PageHero | ações empilhadas e alvo 44px | `actions` já usam `flex-col sm:flex-row`; acrescentar `min-h-[44px]` nos dois botões |
| Grafo | overlay ocupa a viewport com folga | `p-2 sm:p-4` + `h-[92vh]` (já existente) |

### 6.2 Ações do PageHero (linhas 136-149)

```jsx
<button
  onClick={() => setIsNewClassModalOpen(true)}
  className="min-h-[44px] bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-2.5 rounded-full transition-all border border-white/40 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
>
  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">groups</span>
  <span>Nova Turma</span>
</button>
<button
  onClick={() => setIsNewJournalModalOpen(true)}
  className="btn-stitch-primary min-h-[44px] text-xs sm:text-sm px-4 sm:px-5 py-2.5 shrink-0"
>
  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">edit_note</span>
  <span>Diário de Bordo</span>
</button>
```

Remover o `+` textual (o ícone já comunica a ação e evita leitura duplicada por tecnologia assistiva).

### 6.3 Verificação de overflow horizontal

Critério objetivo: em 360, 390, 768, 1024, 1280 e 1440px,

```js
document.documentElement.scrollWidth <= window.innerWidth  // deve ser true
```

Pontos de risco a inspecionar: `.nb-tablist` (rolagem interna é aceita, vazamento não), `.nb-grid--turmas` com margem negativa, `.nb-tape` e as tabelas de badges (`flex-wrap` obrigatório).

---

## 7. Acessibilidade

### 7.1 Contraste (WCAG 2.1 AA — texto pequeno exige 4.5:1, texto grande 3:1)

Medições calculadas sobre os tokens atuais (`styles.css:7-160`):

| Uso atual | Par | Razão | Veredito | Substituição especificada |
| --- | --- | --- | --- | --- |
| `text-primary` sobre branco (etiquetas 12px, linhas 225, 381) | `#1e9df1` / `#ffffff` | 2.94:1 | reprova | novo token `--primary-strong: #1565c0` (5.74:1) em texto pequeno |
| `text-primary` sobre `--card` | `#1e9df1` / `#f7f8f8` | 2.76:1 | reprova | `--primary-strong` |
| Texto branco sobre `--primary` (botões `btn-stitch-primary`, 12px) | `#ffffff` / `#1e9df1` | 2.94:1 | reprova | escurecer o fundo do botão para `#1565c0` (5.74:1) ou aumentar a fonte para 16px bold + fundo `#1a8cd8` (3.6:1, só com texto grande) |
| `--primary` sobre `--accent` (`.badge-code`) | `#1e9df1` / `#E3ECF6` | 2.46:1 | reprova | `#1565c0` sobre `#E3ECF6` (4.9:1) |
| `text-slate-500` sobre branco (linhas 237, 393) | `#64748b` / `#ffffff` | 4.76:1 | aprova | manter |
| `text-secondary` claro | `#536471` / `#ffffff` | 6.03:1 | aprova | manter |
| `--muted-foreground` escuro sobre `--card` escuro | `#72767a` / `#17181c` | 3.87:1 | reprova | usar `#8a8f95` no modo escuro (5.44:1) |
| `--muted-foreground` escuro sobre preto | `#72767a` / `#000000` | 4.59:1 | aprova (limítrofe) | monitorar |
| `text-amber-600` (KPI Diretrizes do RN, linha 447) | `#d97706` / `#ffffff` | 3.18:1 | reprova | `text-amber-700` `#b45309` (4.83:1) |
| `text-emerald-600` (KPI Mapa de Foco, linha 466) | `#059669` / `#ffffff` | 3.77:1 | reprova | `#047857` (5.48:1) |
| `--destructive` sobre branco (mensagens de erro) | `#f4212e` / `#ffffff` | 4.11:1 | reprova para 12px | `#d1202c` ou texto em `--foreground` com ícone `error` |
| `--primary` sobre preto (modo escuro) | `#1c9cf0` / `#000000` | 7.06:1 | aprova | manter |

Token a adicionar:

```css
:root            { --primary-strong: #1565c0; }
.dark            { --primary-strong: #1c9cf0; }
```

Regra: `--primary` continua para fundos, ícones grandes e barras; **todo texto menor que 18px em azul usa `--primary-strong`**.

### 7.2 Foco visível

- O `:focus-visible` global (styles.css:879) já aplica `outline: 2px solid var(--brand-solid); outline-offset: 2px`. Nenhuma regra deste spec pode remover esse outline (não usar `outline: none` sem substituto).
- Abas: o outline deve envolver a etiqueta inteira; como `.nb-tab` tem `border-radius: 12px 12px 0 0` e o outline global força `border-radius: 4px`, acrescentar `outline-offset: -2px` em `.nb-tab:focus-visible` para o contorno não ser aparado pela `overflow-x: auto` da tablist.
- Fichas de turma são clicáveis em nível de `<article>`: torná-las focáveis com `tabIndex={0}` + `role="button"` **ou** (preferível) mover a ação principal para o botão interno "Grafo" e deixar o card sem tabindex. Decisão especificada: **manter o card como `article` sem tabindex** e garantir que os dois botões internos ("Grafo" e "Planejar Aula") sejam o caminho de teclado; o clique no card continua como atalho de mouse.
- Modais: foco inicial no painel (`ModalBase` já faz) e devolução ao gatilho ao fechar (4.1).

### 7.3 Alvos de toque

| Controle | Altura/largura mínima |
| --- | --- |
| `.nb-tab` | 44px (`min-height`) |
| `.nb-modal__close` | 44 x 44px |
| `.nb-btn-tall`, `.nb-btn-ghost` | 44px |
| Ações do PageHero | 44px (`min-h-[44px]`) |
| Botões "Grafo" / "Planejar Aula" (linhas 276, 296) | de 32px (`h-8`) para `min-h-[44px]` em `touch devices`; mantém `h-8` apenas em `@media (hover:hover) and (pointer:fine)` |
| Fechar do grafo | 44 x 44px |

```css
@media (hover: none), (pointer: coarse) {
  .nb-card-actions button { min-height: 44px; padding-left: 12px; padding-right: 12px; }
}
```

### 7.4 Ordem de leitura e semântica

- Hierarquia de títulos: `h2` do `PageHero` (titleId `second-brain-title`) -> `h3` do painel/entrada/KPI. Não pular níveis.
- Abas: leitura "aba X, 3 de 3, selecionada" (garantido por `role="tab"` + `aria-selected`).
- Estrelas do diário: hoje são 5 spans sem texto e leem nada. Especificado em 3.2: `role="img"` + `aria-label` no contêiner e `aria-hidden` nos filhos.
- Sinal que não depende de cor: faixa de disciplina sempre com rótulo textual; medidores sempre com o percentual em texto (`.nb-meter__head strong`); badges de habilidade com ícone + código.
- `✓` textual dos KPIs (linhas 416, 478): envolver em `aria-hidden="true"` e manter o rótulo ao lado ("Base Nacional Comum", "Instituto Reúna").
- Contagens das abas: usar `aria-label` descritivo no chip (`aria-label={`${count} registros`}`) e evitar que o número seja lido solto.
- A região do painel deve ser atualizada sem roubar foco: a troca de aba mantém o foco no tab (1.4); nada de `autoFocus` nos painéis.

### 7.5 Empty states e estados de carregamento

- Empty state com `role="status"` (anuncia sem interromper), título + texto + uma ação primária (3.5).
- Carregamento com `.skeleton` e `aria-busy="true"` no painel; sem `announce` de cada esqueleto.
- Erros de formulário: `aria-invalid="true"` no campo e mensagem associada via `aria-describedby` (os formulários atuais não têm mensagem de erro visível além do `required` nativo).

### 7.6 Modais

- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` no título da capa (4.2).
- Escape fecha; clique no backdrop fecha; Tab permanece contido no diálogo.
- Scroll-lock do `body` (já em `ModalBase`).
- Devolução de foco ao botão que abriu (4.1).

---

## 8. Checklist de QA (fase final)

1. `role="tablist"` aparece exatamente uma vez na tela e os três filhos têm `role="tab"`.
2. Cada aba expõe `aria-selected` booleano correto e `aria-controls` apontando para um `tabpanel` existente.
3. Roving tabindex: apenas a aba selecionada tem `tabIndex="0"`; as demais têm `tabIndex="-1"`.
4. Setas `ArrowLeft`/`ArrowRight` percorrem as abas com wrap-around; `Home` vai para a primeira; `End` para a última; o foco visual acompanha.
5. `Tab` a partir da aba focada entra no `tabpanel` (que tem `tabIndex={0}`).
6. A fita de 2px da tablist atravessa toda a largura do livro e é interrompida apenas sob a aba ativa.
7. A aba ativa compartilha o fundo do painel (continuidade etiqueta -> página) e mostra a barra interna de 2px.
8. A tablist rola horizontalmente em 360px sem vazar, com scroll-snap e sem barra de rolagem visível.
9. Espiral: a fita de `--nb-spiral` está visível com a largura correta e os anéis aparecem (verificar que o `::before` está com `left >= 0` e que nada é recortado por `overflow`).
10. Espiral: nenhum card ultrapassa a borda do painel; os cantos arredondados do painel recortam corretamente (Plano A).
11. Linha de texto única: o título do painel de turmas e o título da primeira ficha começam na mesma coordenada X.
12. Grid de turmas: 1 coluna < 768px, 2 colunas em 768-1023px, 3 colunas >= 1024px, sem `overflow-x` em nenhuma das larguras.
13. KPIs: 1 / 2 / 5 colunas nos breakpoints especificados, hairlines de 1px visíveis e ticks de régua no topo.
14. Diário: margem vermelha vertical contínua, pauta visível mas discreta (<= 14% de opacidade) e filetes entre entradas.
15. Diário: nenhuma entrada é um "card rounded genérico"; as duas fitas adesivas usam `#047857` e `#b45309`.
16. Medidores: `transform: scaleX()` (não `width`) e o percentual em texto corresponde ao preenchimento.
17. Stagger: itens entram em cascata de 80ms com teto de 640ms; ao trocar de aba a animação reinicia.
18. `.animate-fade-in` e `.animate-slide-up` existem em CSS e são aplicadas na view e nos modais.
19. `prefers-reduced-motion: reduce` ativo: sem deslocamentos perceptíveis, sem delays de stagger, medidor sem transição.
20. Modal Nova Turma: `role="dialog"`, `aria-modal`, `aria-labelledby` preenchido, Escape fecha, backdrop fecha, scroll do body travado, foco inicial no painel e devolvido ao botão gatilho.
21. Modal Novo Diário: mesmo item 20, mais o `optgroup` de planos navegável por teclado.
22. Modal do Grafo: `role="dialog"` + `aria-labelledby`, Escape fecha, foco preso, botão de fechar com 44px.
23. Contraste: nenhum texto menor que 18px usa `--primary`, `amber-600` ou `emerald-600` sobre branco; verificar com DevTools/axe os valores da tabela 7.1.
24. Modo escuro: espiral, pauta, fita métrica e modais revisados; `--muted-foreground` sobre `--card` >= 4.5:1 (`#8a8f95`).
25. Foco visível em todas as abas, botões, fichas e campos, inclusive dentro da tablist com `overflow-x: auto`.
26. Alvos de toque >= 44px em 390px (abas, fechar modal, ações do PageHero, ações das fichas).
27. Nenhum scroll horizontal da página em 360 / 390 / 768 / 1024 / 1280 / 1440px (`scrollWidth <= innerWidth`).
28. Empty states: as três abas vazias mostram ícone, título, texto e ação, com `role="status"`.
29. Loading: skeletons na geometria de cada painel e `aria-busy` no container.
30. Estrelas do diário anunciam "Avaliação: N de 5"; ícones decorativos estão com `aria-hidden="true"`.
31. Nenhum emoji ou glifo decorativo substituindo rótulo textual.
32. Performance: nenhuma propriedade de layout (`width`, `height`, `top`, `left`, `margin`) anima durante hover, entrada ou troca de aba.

---

## Anexo A — Arquivos e linhas afetadas na implementação

| Arquivo | O que muda |
| --- | --- |
| `public/static/styles.css` | novo bloco `SD3-*` (tokens `--nb-*`, `--primary-strong`, abas, painéis, folha pautada, fita métrica, medidores, modais, stagger, `.animate-fade-in`/`.animate-slide-up`) e substituição de `.notebook-spiral` (1390-1423) |
| `public/static/js/views/SecondBrain.jsx` | tablist (154-202) -> `.nb-book`/`.nb-tablist`/`NB_TABS`/`onTabKeyDown`; painéis (206, 312, 373) -> classes `nb-panel--*`; grid de turmas (207); diário (313-367); KPIs (376-483) e progressão (486-681); ações do PageHero (136-149); modais (1961-2308) migrados para `ModalBase`; modal do grafo (941) com contrato de diálogo; empty states |
| `public/static/js/components/ModalBase.jsx` | devolução de foco ao gatilho (4.1) |
| `public/index.html` | nada (sem novos assets; CSS continua em styles.css) |

## Anexo B — Inventário de classes novas

`nb-book`, `nb-tablist`, `nb-tab`, `nb-tab__icon`, `nb-tab__label`, `nb-tab__count`, `nb-panel`, `nb-panel--turmas`, `nb-panel--diario`, `nb-panel--cobertura`, `nb-grid`, `nb-grid--turmas`, `nb-card-spiral`, `nb-card-cap`, `nb-card-cap__accent`, `nb-inset-title`, `nb-entry`, `nb-entry__head`, `nb-entry__stamp`, `nb-entry__title`, `nb-entry__rating`, `nb-entry__star`, `nb-note`, `nb-note--good`, `nb-note--improve`, `nb-note__label`, `nb-tape`, `nb-kpi`, `nb-kpi__label`, `nb-kpi__value`, `nb-kpi__foot`, `nb-page`, `nb-page__ruler`, `nb-page__body`, `nb-page__head`, `nb-page__title`, `nb-meter`, `nb-meter__head`, `nb-meter__track`, `nb-meter__fill`, `nb-meter__foot`, `nb-stagger`, `nb-empty`, `nb-empty__icon`, `nb-empty__title`, `nb-empty__text`, `nb-modal`, `nb-modal__cover`, `nb-modal__cover--turma`, `nb-modal__cover--diario`, `nb-modal__cover-icon`, `nb-modal__cover-text`, `nb-modal__eyebrow`, `nb-modal__title`, `nb-modal__close`, `nb-modal__body`, `nb-btn-tall`, `nb-btn-ghost`, `nb-card-actions`.

Tokens novos: `--nb-spiral`, `--nb-card-pad`, `--nb-page-pad`, `--nb-inset`, `--nb-spiral-bg`, `--nb-rule`, `--nb-rule-step`, `--nb-margin-color`, `--nb-margin-x`, `--primary-strong`.

