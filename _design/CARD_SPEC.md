# CARD_SPEC — Card "caderno com espiral" (`.nb-card`)

Especificação técnica do card da tela **Minhas Turmas** (`public/static/js/views/SecondBrain.jsx:205-308`).
Substitui a classe rudimentar `.notebook-spiral` (`public/static/styles.css:1387-1423`).

Mockup de referência: `_design/notebook-card.html` (arquivo único, abre direto no navegador).
Todo CSS deste documento é literalmente o CSS do mockup — pronto para colar em `styles.css`.

---

## 1. Princípio

O card é um **caderno de espiral visto de frente**:

- a **capa colorida** é o fundo do card e aparece como lombada larga à esquerda + moldura fina em cima/direita/baixo;
- o **papel pautado** é um retângulo claro encaixado por cima da capa, e é o único lugar onde vive texto;
- a **espiral** é uma faixa de 36 px sobre a lombada: arames metálicos que cruzam a capa até o furo, com sombra projetada;
- como o papel só começa em **46 px**, nenhum elemento de conteúdo pode encostar na espiral — o rodapé de ações fica fisicamente impossibilitado de sobrepor os arames.

Nada de `border-left` cinza: a espiral é uma imagem SVG inline (data-URI) repetida verticalmente, com gradiente metálico, brilho especular, sombra projetada e furo com sombra interna.

---

## 2. Anatomia por camadas

```
┌──────────────────────── nb-card (background: var(--cover)) ────────────────┐
│ z:0  capa colorida                          border-radius: 10 18 18 10     │
│ z:1  ::before  sombra de curvatura da lombada (gradiente preto → transparente)
│ z:3  .nb-spiral  [36px] furos + arames metálicos (SVG data-URI, repeat-y) │
│                    │                                                      │
│                    │ 46px          ┌── .nb-paper (z:2) ───────────────┐   │
│                    ▼               │ papel pautado + linha de margem  │   │
│  capa visível = lombada            │ .nb-head  (subject, badge, título, grade)
│                                    │ .nb-block.nb-dua                │   │
│                                    │ .nb-block.nb-style              │   │
│                                    │ .nb-foot (margin-top:auto)      │   │
│                                    │  ├ .nb-skills (truncável)       │   │
│                                    │  └ .nb-actions (margin-left:auto│)  │
│                                    └──────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────┘
```

Ordem de empilhamento: `::before` → `1`, `.nb-paper` → `2`, `.nb-spiral` → `3`.
`.nb-card` usa `position:relative` + `overflow:hidden` (obrigatório: recorta a espiral no raio dos cantos e mantém tudo dentro da capa).

---

## 3. Medidas exatas

| Token | Valor | O quê |
|---|---|---|
| `--nb-spiral-w` | `36px` | largura da faixa da espiral |
| tile da espiral | `36 × 30px` | 1 volta = 30 px de passo vertical |
| `background-position` | `0 5px` | desloca o primeiro arame para longe do canto |
| furo | `cx 21px, cy 15px, r 4.9px` (relativo ao tile) | centro do furo a 21 px da borda esquerda do card |
| arame | `stroke-width 4.4px` + brilho `1.15px` | corpo do arame e especular |
| sombra do arame | `feDropShadow dx 1.4 / dy 2.2 / blur 1.2 / 55%` | projeção sobre a capa |
| `--nb-spine-w` | `46px` | padding-left do card = largura da lombada (capa à esquerda do papel) |
| folga arame → papel | `10px` | `46 − 36` — o arame nunca toca o papel |
| `--nb-inset` | `8px` | moldura de capa em cima, direita e baixo |
| `--nb-radius` | `10px 18px 18px 10px` | raio do card (borda esquerda menor = lombada) |
| `--nb-paper-radius` | `4px 12px 12px 4px` | raio do papel |
| padding do papel | `16px 16px 14px 30px` | `left 30` = 21 (linha de margem) + 9 de respiro |
| linha de margem | `x = 20→21px` do papel, `1px` | linha vertical clássica de caderno |
| pautas | `1px` a cada `24px` (`23→24px`) | `repeating-linear-gradient` |
| gap entre blocos | `12px` | `gap` do `.nb-paper` |
| bloco | `padding 10px 12px`, `radius 10px` | DUA e Abordagem Didática |
| rodapé | `padding-top 12px` + `border-top 1px` | `.nb-foot` |
| botão | `height 32px`, `padding 0 12px`, `radius 999px`, `gap 8px` | ações |
| grid gap | `22px` mobile / `24px` ≥640px | entre cards |

Tipografia (escala enxuta, alinhada aos tokens do app):

| Classe | Tamanho / line-height | Peso | Cor |
|---|---|---|---|
| `.nb-subject` | `11 / 16`, uppercase, `letter-spacing .07em` | 700 | `var(--cover-ink)` |
| `.nb-badge` | `10.5 / 15` | 700 | `var(--cover-ink)` |
| `.nb-count` | `11 / 16` | 600 | `var(--nb-ink-2)` |
| `.nb-title` | `17 / 22`, `letter-spacing -.01em` | 700 | `var(--nb-ink)` |
| `.nb-grade` | `12 / 18` | 400 | `var(--nb-ink-2)` |
| `.nb-block-h` | `11.5 / 16` | 700 | ink (ou `var(--nb-dua-tx)`) |
| `.nb-block-p` | `12 / 18` | 400 | cor do bloco |
| `.nb-skills` | `12 / 18` | 400 | `var(--nb-ink-2)` |
| `.nb-btn` | `12 / 1` | 700 | por variante |

---

## 4. Sombras e estados

| Estado | Transform | box-shadow |
|---|---|---|
| default | — | `0 1px 2px rgba(15,20,25,.09), 0 0 0 1px rgba(15,20,25,.07)` |
| hover / `.is-hovered` | `translateY(-4px)` | `0 16px 30px -14px rgba(15,20,25,.45), 0 0 0 1px rgba(15,20,25,.10)` |
| active | `translateY(-1px)` | `0 4px 10px -6px rgba(15,20,25,.40), 0 0 0 1px rgba(15,20,25,.14)` |
| focus-visible | — | `outline: 2px solid var(--primary); outline-offset: 3px` |

Efeitos colaterais do hover (microinteração): título e seta assumem `var(--cover-ink)`, seta desloca `+3px`, espiral ganha `filter: brightness(1.12)`.

Dark: sombras trocam para `rgba(0,0,0,.55/.95)` + ring `rgba(255,255,255,.10/.16)`.

Transição: `transform .28s cubic-bezier(.2,.7,.3,1)` e `box-shadow .28s` no card; `.25s` na seta; `.18s` nos botões.
`@media (prefers-reduced-motion: reduce)` desliga transição e o `translateY` de hover.

Regras de animação: animar **apenas** `transform` e `box-shadow` (+ `filter` pontual na espiral). Nunca animar `background-position`, `width` ou o `::before` da lombada.

---

## 5. Tokens CSS

```css
:root {
  --nb-spiral-w: 36px;
  --nb-spine-w: 46px;
  --nb-inset: 8px;
  --nb-radius: 10px 18px 18px 10px;
  --nb-paper-radius: 4px 12px 12px 4px;
  --nb-paper: #fbfaf6;
  --nb-rule: rgba(30, 157, 241, .13);
  --nb-margin: rgba(15, 20, 25, .10);
  --nb-ink: #0f1419;
  --nb-ink-2: #536471;
  --nb-line: rgba(15, 20, 25, .11);
  --nb-line-2: rgba(15, 20, 25, .07);
  --nb-pill-bg: rgba(15, 20, 25, .06);
  --nb-dua-bg: #ecfdf5;
  --nb-dua-bd: rgba(16, 185, 129, .38);
  --nb-dua-tx: #065f46;
  --nb-alt-bg: rgba(15, 20, 25, .045);
  --nb-cta: #0e6eb4;
  --nb-cta-tx: #ffffff;
  --nb-cta-bd: #0a527f;
  --nb-paper-sh: 0 2px 7px rgba(15, 20, 25, .30), 0 0 0 1px rgba(15, 20, 25, .06);
  --nb-sh: 0 1px 2px rgba(15, 20, 25, .09), 0 0 0 1px rgba(15, 20, 25, .07);
  --nb-sh-hover: 0 16px 30px -14px rgba(15, 20, 25, .45), 0 0 0 1px rgba(15, 20, 25, .10);
  --nb-sh-active: 0 4px 10px -6px rgba(15, 20, 25, .40), 0 0 0 1px rgba(15, 20, 25, .14);
}

.dark {
  --nb-paper: #15171b;
  --nb-rule: rgba(255, 255, 255, .055);
  --nb-margin: rgba(255, 255, 255, .11);
  --nb-ink: #e9edf1;
  --nb-ink-2: #a3adb8;
  --nb-line: rgba(255, 255, 255, .10);
  --nb-line-2: rgba(255, 255, 255, .07);
  --nb-pill-bg: rgba(255, 255, 255, .08);
  --nb-dua-bg: rgba(6, 78, 59, .35);
  --nb-dua-bd: rgba(16, 185, 129, .32);
  --nb-dua-tx: #7ce7c0;
  --nb-alt-bg: rgba(255, 255, 255, .05);
  --nb-cta-bd: #3a8ed0;
  --nb-paper-sh: 0 3px 10px rgba(0, 0, 0, .65), 0 0 0 1px rgba(255, 255, 255, .05);
  --nb-sh: 0 1px 2px rgba(0, 0, 0, .55), 0 0 0 1px rgba(255, 255, 255, .10);
  --nb-sh-hover: 0 18px 34px -16px rgba(0, 0, 0, .95), 0 0 0 1px rgba(255, 255, 255, .16);
  --nb-sh-active: 0 5px 12px -7px rgba(0, 0, 0, .9), 0 0 0 1px rgba(255, 255, 255, .20);
}
```

`--nb-cta: #0e6eb4` é a **variante acessível de `--primary` (#1e9df1)** para CTA pequeno: `#1e9df1` com texto branco dá apenas **2.9:1** (reprovado); `#0e6eb4` dá **4.9:1**.

---

## 6. Modificadores de capa `.nb-cover-1` … `.nb-cover-6`

Cada capa define quatro variáveis. Rotação estável por turma (índice ou hash do `id`, nunca aleatório por render).

```css
.nb-cover-1 { --cover: #2563eb; --cover-ink: #1d4ed8; --cover-tint: #eff6ff; --cover-line: #bfdbfe; }
.nb-cover-2 { --cover: #65a30d; --cover-ink: #4d7c0f; --cover-tint: #f7fee7; --cover-line: #d9f99d; }
.nb-cover-3 { --cover: #d97706; --cover-ink: #b45309; --cover-tint: #fff7ed; --cover-line: #fed7aa; }
.nb-cover-4 { --cover: #db2777; --cover-ink: #be185d; --cover-tint: #fdf2f8; --cover-line: #fbcfe8; }
.nb-cover-5 { --cover: #4f46e5; --cover-ink: #4338ca; --cover-tint: #eef2ff; --cover-line: #c7d2fe; }
.nb-cover-6 { --cover: #0d9488; --cover-ink: #0f766e; --cover-tint: #f0fdfa; --cover-line: #99f6e4; }

.dark .nb-cover-1 { --cover-ink: #93c5fd; --cover-tint: rgba(37, 99, 235, .22);  --cover-line: rgba(96, 165, 250, .45); }
.dark .nb-cover-2 { --cover-ink: #a3e635; --cover-tint: rgba(101, 163, 13, .22); --cover-line: rgba(163, 230, 53, .40); }
.dark .nb-cover-3 { --cover-ink: #fcd34d; --cover-tint: rgba(217, 119, 6, .22);  --cover-line: rgba(252, 211, 77, .40); }
.dark .nb-cover-4 { --cover-ink: #f9a8d4; --cover-tint: rgba(219, 39, 119, .20); --cover-line: rgba(249, 168, 212, .40); }
.dark .nb-cover-5 { --cover-ink: #a5b4fc; --cover-tint: rgba(79, 70, 229, .26);  --cover-line: rgba(129, 140, 248, .45); }
.dark .nb-cover-6 { --cover-ink: #5eead4; --cover-tint: rgba(13, 148, 136, .22); --cover-line: rgba(94, 234, 212, .40); }
```

Semântica das variáveis:

- `--cover` — cor sólida da capa: fundo do card, `.nb-dot`, sombras de apoio. **Nunca usar como cor de texto pequeno.**
- `--cover-ink` — cor de texto AA sobre o papel: subject, badge, título no hover, botão "Grafo".
- `--cover-tint` — fundo translúcido/superficial: badge, botão tonal, anel do dot.
- `--cover-line` — borda derivada: badge e botões.

---

## 7. Contraste (papel claro `#fbfaf6` / papel escuro `#15171b`)

| # | Capa | `--cover` como texto (claro) | `--cover-ink` claro | razão | `--cover-ink` escuro | razão |
|---|---|---|---|---|---|---|
| 1 | `#2563EB` | 4.9:1 ok | `#1d4ed8` | **6.4:1** | `#93c5fd` | **10.0:1** |
| 2 | `#65A30D` | **2.9:1 falha** | `#4d7c0f` | **4.9:1** | `#a3e635` | **11.8:1** |
| 3 | `#D97706` | **3.1:1 falha** | `#b45309` | **4.8:1** | `#fcd34d` | **12.4:1** |
| 4 | `#DB2777` | 4.5:1 limite | `#be185d` | **5.8:1** | `#f9a8d4` | **9.8:1** |
| 5 | `#4F46E5` | 5.9:1 ok | `#4338ca` | **7.5:1** | `#a5b4fc` | **9.0:1** |
| 6 | `#0D9488` | **3.7:1 falha** | `#0f766e` | **5.3:1** | `#5eead4` | **12.0:1** |

Demais pares relevantes:

| Uso | Par | Razão |
|---|---|---|
| texto secundário (claro) | `#536471` sobre `#fbfaf6` | 5.8:1 |
| texto secundário (escuro) | `#a3adb8` sobre `#15171b` | 7.9:1 |
| bloco DUA | `#065f46` sobre `#ecfdf5` | 7.3:1 |
| CTA "Planejar Aula" | `#ffffff` sobre `#0e6eb4` | 4.9:1 |
| ícone/borda decorativa | `--cover` (dot, moldura) | não é texto — sem exigência |

Conclusão operacional: **texto sempre em `--cover-ink` ou `--nb-ink(_2)`; `--cover` só em superfícies.**

---

## 8. Rodapé de ações (regras de não sobreposição)

1. `.nb-foot` vive **dentro** de `.nb-paper`, que só começa em `46px` + `30px` de padding = **76px** da borda esquerda. A espiral ocupa `0–36px`. A sobreposição é geometricamente impossível — não use `position` negativo nem `margin-left` negativo em `.nb-actions`.
2. `.nb-spiral` tem `pointer-events: none`: nunca bloqueia clique no card nem nos botões.
3. `.nb-skills` é flexível com `min-width: 0` + `text-overflow: ellipsis` (o texto "N habilidades conectadas" trunca em cartões estreitos).
4. `.nb-actions` usa `margin-left: auto` e `flex-wrap` no rodapé: em telas estreitas os botões quebram para a linha seguinte dentro do papel, sem invadir a lombada.
5. Altura mínima `32px` ≥ 24px exigidos pela WCAG 2.5.8; alvo de toque coberto pelo padding horizontal de 12px.
6. No React os botões continuam com `e.stopPropagation()` — o card inteiro é clicável e abre o grafo; "Planejar Aula" abre o `novo_plano`.
7. O `border-top` do rodapé é `1px solid var(--nb-line)` e acompanha o padding do papel (termina antes da margem de 30px, alinhado ao texto, não ao card).

---

## 9. Responsividade

| Breakpoint | Colunas | Gap |
|---|---|---|
| base (mobile) | 1 | 22px |
| `≥ 640px` (tablet) | 2 | 24px |
| `≥ 1024px` (desktop) | 3 | 24px |

```css
.grid { display: grid; grid-template-columns: 1fr; gap: 22px; align-items: stretch; }
@media (min-width: 640px)  { .grid { grid-template-columns: repeat(2, 1fr); gap: 24px; } }
@media (min-width: 1024px) { .grid { grid-template-columns: repeat(3, 1fr); } }
```

No app a grade continua em Tailwind (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6`, já em `SecondBrain.jsx:207`); o CSS acima é o equivalente puro usado no mockup.

O card não tem largura mínima fixa. Três quebras garantem isso (verificado por medição DOM em 252 / 282 / 312 / 314 / 327 / 368px de card):

1. `.nb-meta-l` tem `flex-wrap` + `min-width:0` — subject e badge quebram entre si;
2. `.nb-skills-t` trunca com `text-overflow: ellipsis` (`min-width:0`);
3. `.nb-actions` tem `flex-wrap: wrap` — os dois botões empilham quando não cabem lado a lado.

`align-items: stretch` + `.nb-paper { flex: 1 }` + `.nb-foot { margin-top: auto }` mantêm os rodapés alinhados na mesma linha da grade.

---

## 10. Acessibilidade

- `.nb-spiral` e o `::before` da lombada são decorativos: `aria-hidden="true"` (no `::before` já é implícito).
- Card clicável: `role="button"`, `tabindex="0"`, `onKeyDown` para `Enter`/`Espaço`; o foco usa `outline: 2px solid var(--primary)` com `offset 3px` (visível sobre as 6 capas).
- Hierarquia: no app o título continua `h3` (dentro da seção com `h2`); no mockup isolado usar `h2`.
- Estado do botão "Grafo Ativo": não depender só da cor do ponto — o texto "Grafo Ativo" já nomeia o estado.
- "Sem registros" é texto, não ícone vazio.
- Respeitar `prefers-reduced-motion`.

---

## 11. CSS pronto (colar em `public/static/styles.css`)

Substitui o bloco `CADERNO PEDAGÓGICO - SPIRAL EFFECT` (linhas 1387–1423).

```css
/* ==========================================================================
   CADERNO PEDAGÓGICO - CARD DE TURMA (.nb-card)
   ========================================================================== */
.nb-cover-1 { --cover:#2563eb; --cover-ink:#1d4ed8; --cover-tint:#eff6ff; --cover-line:#bfdbfe; }
.nb-cover-2 { --cover:#65a30d; --cover-ink:#4d7c0f; --cover-tint:#f7fee7; --cover-line:#d9f99d; }
.nb-cover-3 { --cover:#d97706; --cover-ink:#b45309; --cover-tint:#fff7ed; --cover-line:#fed7aa; }
.nb-cover-4 { --cover:#db2777; --cover-ink:#be185d; --cover-tint:#fdf2f8; --cover-line:#fbcfe8; }
.nb-cover-5 { --cover:#4f46e5; --cover-ink:#4338ca; --cover-tint:#eef2ff; --cover-line:#c7d2fe; }
.nb-cover-6 { --cover:#0d9488; --cover-ink:#0f766e; --cover-tint:#f0fdfa; --cover-line:#99f6e4; }

.dark .nb-cover-1 { --cover-ink:#93c5fd; --cover-tint:rgba(37,99,235,.22);  --cover-line:rgba(96,165,250,.45); }
.dark .nb-cover-2 { --cover-ink:#a3e635; --cover-tint:rgba(101,163,13,.22); --cover-line:rgba(163,230,53,.40); }
.dark .nb-cover-3 { --cover-ink:#fcd34d; --cover-tint:rgba(217,119,6,.22);  --cover-line:rgba(252,211,77,.40); }
.dark .nb-cover-4 { --cover-ink:#f9a8d4; --cover-tint:rgba(219,39,119,.20); --cover-line:rgba(249,168,212,.40); }
.dark .nb-cover-5 { --cover-ink:#a5b4fc; --cover-tint:rgba(79,70,229,.26);  --cover-line:rgba(129,140,248,.45); }
.dark .nb-cover-6 { --cover-ink:#5eead4; --cover-tint:rgba(13,148,136,.22); --cover-line:rgba(94,234,212,.40); }

:root {
  --nb-spiral-w:36px; --nb-spine-w:46px; --nb-inset:8px;
  --nb-radius:10px 18px 18px 10px; --nb-paper-radius:4px 12px 12px 4px;
  --nb-paper:#fbfaf6; --nb-rule:rgba(30,157,241,.13); --nb-margin:rgba(15,20,25,.10);
  --nb-ink:#0f1419; --nb-ink-2:#536471;
  --nb-line:rgba(15,20,25,.11); --nb-line-2:rgba(15,20,25,.07); --nb-pill-bg:rgba(15,20,25,.06);
  --nb-dua-bg:#ecfdf5; --nb-dua-bd:rgba(16,185,129,.38); --nb-dua-tx:#065f46;
  --nb-alt-bg:rgba(15,20,25,.045);
  --nb-cta:#0e6eb4; --nb-cta-tx:#fff; --nb-cta-bd:#0a527f;
  --nb-paper-sh:0 2px 7px rgba(15,20,25,.30), 0 0 0 1px rgba(15,20,25,.06);
  --nb-sh:0 1px 2px rgba(15,20,25,.09), 0 0 0 1px rgba(15,20,25,.07);
  --nb-sh-hover:0 16px 30px -14px rgba(15,20,25,.45), 0 0 0 1px rgba(15,20,25,.10);
  --nb-sh-active:0 4px 10px -6px rgba(15,20,25,.40), 0 0 0 1px rgba(15,20,25,.14);
}
.dark {
  --nb-paper:#15171b; --nb-rule:rgba(255,255,255,.055); --nb-margin:rgba(255,255,255,.11);
  --nb-ink:#e9edf1; --nb-ink-2:#a3adb8;
  --nb-line:rgba(255,255,255,.10); --nb-line-2:rgba(255,255,255,.07); --nb-pill-bg:rgba(255,255,255,.08);
  --nb-dua-bg:rgba(6,78,59,.35); --nb-dua-bd:rgba(16,185,129,.32); --nb-dua-tx:#7ce7c0;
  --nb-alt-bg:rgba(255,255,255,.05);
  --nb-cta-bd:#3a8ed0;
  --nb-paper-sh:0 3px 10px rgba(0,0,0,.65), 0 0 0 1px rgba(255,255,255,.05);
  --nb-sh:0 1px 2px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.10);
  --nb-sh-hover:0 18px 34px -16px rgba(0,0,0,.95), 0 0 0 1px rgba(255,255,255,.16);
  --nb-sh-active:0 5px 12px -7px rgba(0,0,0,.9), 0 0 0 1px rgba(255,255,255,.20);
}

.nb-card {
  position: relative;
  display: flex;
  min-width: 0;
  border-radius: var(--nb-radius);
  background: var(--cover);
  padding: var(--nb-inset) var(--nb-inset) var(--nb-inset) var(--nb-spine-w);
  box-shadow: var(--nb-sh);
  overflow: hidden;
  cursor: pointer;
  transition: transform .28s cubic-bezier(.2,.7,.3,1), box-shadow .28s cubic-bezier(.2,.7,.3,1);
}
.nb-card::before {
  content: '';
  position: absolute; left: 0; top: 0; bottom: 0;
  width: calc(var(--nb-spine-w) + 14px);
  background: linear-gradient(90deg, rgba(0,0,0,.30) 0%, rgba(0,0,0,.15) 45%, rgba(0,0,0,0) 100%);
  z-index: 1;
  pointer-events: none;
}

.nb-spiral {
  position: absolute; left: 0; top: 0; bottom: 0;
  width: var(--nb-spiral-w);
  z-index: 3;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='30' viewBox='0 0 36 30'%3E%3Cdefs%3E%3ClinearGradient id='mg' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%2375818f'/%3E%3Cstop offset='.26' stop-color='%23f4f8fb'/%3E%3Cstop offset='.5' stop-color='%23a8b4c1'/%3E%3Cstop offset='.74' stop-color='%23e9eff5'/%3E%3Cstop offset='1' stop-color='%23525d6a'/%3E%3C/linearGradient%3E%3CradialGradient id='hg' cx='.5' cy='.36' r='.75'%3E%3Cstop offset='0' stop-color='%2304060a'/%3E%3Cstop offset='.72' stop-color='%23121823'/%3E%3Cstop offset='1' stop-color='%233b4552'/%3E%3C/radialGradient%3E%3Cfilter id='ds' x='-60%25' y='-60%25' width='240%25' height='240%25'%3E%3CfeDropShadow dx='1.4' dy='2.2' stdDeviation='1.2' flood-color='%23050a12' flood-opacity='.55'/%3E%3C/filter%3E%3C/defs%3E%3Cpath d='M-3 -1 C 4 3 12 9 19.6 14.4' fill='none' stroke='%2304080f' stroke-opacity='.45' stroke-width='4.6' stroke-linecap='round' filter='url(%23ds)'/%3E%3Cpath d='M-3 -1 C 4 3 12 9 19.6 14.4' fill='none' stroke='url(%23mg)' stroke-width='4.4' stroke-linecap='round'/%3E%3Cpath d='M-3 -1.7 C 4 2.3 12 8.3 19.4 13.7' fill='none' stroke='%23ffffff' stroke-opacity='.6' stroke-width='1.15' stroke-linecap='round'/%3E%3Ccircle cx='21' cy='15' r='4.9' fill='url(%23hg)'/%3E%3Cpath d='M17.2 13.1 L 22.6 16.9' stroke='%238794a3' stroke-opacity='.55' stroke-width='2.2' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: repeat-y;
  background-size: var(--nb-spiral-w) 30px;
  background-position: 0 5px;
  transition: filter .28s ease;
}

.nb-paper {
  position: relative;
  z-index: 2;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 16px 14px 30px;
  border-radius: var(--nb-paper-radius);
  background-color: var(--nb-paper);
  background-image:
    linear-gradient(to right, transparent 0 20px, var(--nb-margin) 20px 21px, transparent 21px),
    repeating-linear-gradient(to bottom, transparent 0 23px, var(--nb-rule) 23px 24px);
  box-shadow: var(--nb-paper-sh);
}

.nb-head { display: flex; flex-direction: column; gap: 6px; }
.nb-meta { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.nb-meta-l { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.nb-subject { font-size: 11px; line-height: 16px; font-weight: 700; letter-spacing: .07em;
  text-transform: uppercase; color: var(--cover-ink); }
.nb-badge { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px;
  background: var(--cover-tint); color: var(--cover-ink); border: 1px solid var(--cover-line);
  font-size: 10.5px; line-height: 15px; font-weight: 700; white-space: nowrap; }
.nb-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--cover);
  box-shadow: 0 0 0 2px var(--cover-tint); }
.nb-count { flex: none; padding: 3px 9px; border-radius: 999px; background: var(--nb-pill-bg);
  color: var(--nb-ink-2); font-size: 11px; line-height: 16px; font-weight: 600; }
.nb-title { margin: 0; display: flex; align-items: center; gap: 6px; font-size: 17px; line-height: 22px;
  font-weight: 700; letter-spacing: -.01em; color: var(--nb-ink); }
.nb-title-t { min-width: 0; }
.nb-arrow { flex: none; width: 18px; height: 18px; color: var(--nb-ink-2);
  transition: transform .25s ease, color .25s ease; }
.nb-grade { margin: 0; font-size: 12px; line-height: 18px; color: var(--nb-ink-2); }

.nb-block { padding: 10px 12px; border-radius: 10px; border: 1px solid transparent;
  font-size: 12px; line-height: 18px; }
.nb-block-h { margin: 0 0 3px; display: flex; align-items: center; gap: 6px;
  font-weight: 700; font-size: 11.5px; line-height: 16px; }
.nb-block-p { margin: 0; }
.nb-dua { background: var(--nb-dua-bg); border-color: var(--nb-dua-bd); color: var(--nb-dua-tx); }
.nb-style { background: var(--nb-alt-bg); border-color: var(--nb-line-2); color: var(--nb-ink-2); }
.nb-style .nb-block-h { color: var(--nb-ink); }

.nb-foot { margin-top: auto; padding-top: 12px; border-top: 1px solid var(--nb-line);
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.nb-skills { display: flex; align-items: center; gap: 6px; min-width: 0;
  font-size: 12px; line-height: 18px; color: var(--nb-ink-2); }
.nb-skills .ic { flex: none; color: var(--primary); }
.nb-skills-t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nb-actions { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end;
  gap: 8px; margin-left: auto; }

.nb-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid transparent;
  font-family: inherit; font-size: 12px; line-height: 1; font-weight: 700;
  white-space: nowrap; cursor: pointer;
  transition: transform .18s ease, box-shadow .18s ease, background-color .18s ease, border-color .18s ease; }
.nb-btn-graph { background: var(--cover-tint); color: var(--cover-ink); border-color: var(--cover-line); }
.nb-btn-plan { background: var(--nb-cta); color: var(--nb-cta-tx); border-color: var(--nb-cta-bd);
  box-shadow: 0 1px 2px rgba(15,20,25,.22); }
.nb-btn:hover { transform: translateY(-1px); }
.nb-btn:active { transform: translateY(0) scale(.98); }
.nb-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

.nb-card:hover, .nb-card.is-hovered { transform: translateY(-4px); box-shadow: var(--nb-sh-hover); }
.nb-card:hover .nb-spiral, .nb-card.is-hovered .nb-spiral { filter: brightness(1.12); }
.nb-card:hover .nb-title, .nb-card.is-hovered .nb-title { color: var(--cover-ink); }
.nb-card:hover .nb-arrow, .nb-card.is-hovered .nb-arrow { color: var(--cover-ink); transform: translateX(3px); }
.nb-card:active { transform: translateY(-1px); box-shadow: var(--nb-sh-active); }
.nb-card:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }

.nb-empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; gap: 8px; padding: 26px 6px 22px; }
.nb-empty-ic { width: 46px; height: 46px; border-radius: 14px; display: flex; align-items: center;
  justify-content: center; background: var(--cover-tint); color: var(--cover-ink);
  border: 1px solid var(--cover-line); }
.nb-empty-t { margin: 0; font-size: 15px; line-height: 20px; font-weight: 700; color: var(--nb-ink); }
.nb-empty-p { margin: 0; font-size: 12px; line-height: 18px; color: var(--nb-ink-2); max-width: 32ch; }
.nb-empty .nb-btn { margin-top: 6px; }

@media (prefers-reduced-motion: reduce) {
  .nb-card, .nb-arrow, .nb-btn, .nb-spiral { transition: none; }
  .nb-card:hover, .nb-card.is-hovered { transform: none; }
}
```

---

## 12. Migração

### 12.1 `styles.css`

Apagar as linhas 1387–1423 (`.notebook-spiral`, `.dark .notebook-spiral` e os dois `::before`) e colar o bloco da seção 11.
Se outros pontos do app ainda usarem `notebook-spiral`, manter por 1 iteração:

```css
/* legado — remover após a migração da tela de turmas */
.notebook-spiral { position: relative; border-left: 28px solid #f1f5f9; border-radius: 4px 16px 16px 4px; }
.dark .notebook-spiral { border-left-color: #0b1120; }
```

### 12.2 `SecondBrain.jsx:205-308`

Estrutura alvo:

```jsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
  {classesList.map((cls, i) => (
    <article
      key={cls.id}
      role="button"
      tabIndex={0}
      onClick={openGraph}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openGraph())}
      className={`nb-card nb-cover-${(i % 6) + 1}`}
    >
      <span className="nb-spiral" aria-hidden="true" />
      <div className="nb-paper">
        <div className="nb-head"> …subject/badge/título/grade… </div>
        <div className="nb-block nb-dua"> … </div>
        <div className="nb-block nb-style"> … </div>
        <div className="nb-foot"> … </div>
      </div>
    </article>
  ))}
</div>
```

A rotação usa `i % 6` (ou hash estável do `id`) — **nunca** `Math.random()` nem índice de estado que mude entre renders.

### 12.3 Mapeamento das classes atuais

| Atual (linha 216 e internas) | Novo |
|---|---|
| `notebook-spiral` | `nb-card` + `nb-cover-N` |
| `bg-card border border-border` | removido (a capa + ring do `box-shadow` fazem o trabalho) |
| `p-5 sm:p-6` | removido (o padding vive no `.nb-paper`) |
| `space-y-4` | removido (`gap: 12px` do `.nb-paper`) |
| `flex flex-col justify-between` | removido (`.nb-paper` é flex coluna + `.nb-foot { margin-top: auto }`) |
| `shadow-xs hover:shadow-card` | `var(--nb-sh)` / `var(--nb-sh-hover)` |
| `hover:-translate-y-1` | `.nb-card:hover` |
| `hover:border-primary/50` | removido (a capa já é saturada; o hover eleva) |
| `overflow-hidden` | mantido, só que dentro de `.nb-card` |
| `group` + `group-hover:` | seletores `.nb-card:hover .nb-title` etc. |
| `absolute top-0 … bg-primary` (linha 219) | removido — a moldura colorida substitui a linha de destaque |
| `text-primary` no subject | `var(--cover-ink)` |
| `bg-slate-100 …` no contador | `var(--nb-pill-bg)` |
| `bg-emerald-50 …` no bloco DUA | `.nb-dua` |
| `bg-slate-50 …` na abordagem | `.nb-style` |
| botões `h-8 px-3 rounded-xl bg-sky-50 …` | `.nb-btn .nb-btn-graph` |
| botão `h-8 px-3 rounded-full bg-accent text-primary …` | `.nb-btn .nb-btn-plan` |
| ícone `material-symbols-outlined` | mantido no app (o mockup usa SVG inline por não ter CDN) |

---

## 13. Checklist QA

- [ ] 6 capas aparecem em rotação estável (recarregar não muda as cores).
- [ ] A espiral mostra arame cruzando a capa, furo escuro com brilho interno e sombra projetada — nada de listra cinza uniforme.
- [ ] Nenhum texto cruza os 46px da lombada; o rodapé nunca toca a espiral.
- [ ] Hover eleva 4px e a seta anda 3px; active afunda para 1px; foco mostra anel `--primary`.
- [ ] Light e dark: todos os pares de texto ≥ 4.5:1 (tabela da seção 7).
- [x] Grade 1/2/3 colunas em 330 / 700 / 1200px, sem overflow horizontal (medição DOM: `scrollWidth == clientWidth` no documento nas três larguras).
- [x] Cartão estreito (282px, viewport 330px): "Grafo" e "Planejar Aula" quebram para a segunda linha dentro do papel (`flex-wrap` em `.nb-actions`) e nenhum bloco estoura. Resíduo aceito: 3px de espaço pendurado na quebra de linha do título, invisível e contido pelo `overflow:hidden` do card.
- [ ] `Sem registros` aparece quando `taught_skills` é nulo; "N habilidades conectadas" quando existe.
- [ ] Empty state centralizado, com botão acessível por teclado.
- [ ] `prefers-reduced-motion` desliga as transições.
- [ ] Card clicável por teclado (Enter/Espaço) e botões internos com `stopPropagation`.
- [ ] Lighthouse: nenhum layout shift no hover (só `transform`/`box-shadow`).
