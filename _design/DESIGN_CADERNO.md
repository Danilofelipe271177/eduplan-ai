# DESIGN_CADERNO — Design System do Caderno Pedagógico

| Campo | Valor |
| --- | --- |
| Escopo | identidade visual do "Caderno Pedagógico & Memória de Turmas" (aba SecondBrain) |
| Arquivos-alvo | `public/static/styles.css` (espelhar em `app/static/styles.css`), `public/static/js/views/SecondBrain.jsx` |
| Documento-irmão | `_design/LAYOUT.md` (layout, ARIA, motion, contraste) — este arquivo é a **camada de identidade** |
| Status | especificação fechada; valores abaixo são exatos e não devem ser "ajustados no olho" |
| Regra | capas, espiral e pauta são **sistema**, não decoração pontual: ou o pacote inteiro, ou nada |

---

## 1. Atmosfera

### 1.1 Conceito

O produto é **um caderno de professor sobre a mesa** — não um "app com tema de caderno". A metáfora é literal e limita as decisões: existe papel, existe lombada com espiral metálica, existe índice colorido, existe margem vermelha e pauta azul. O que não existe em caderno de verdade não entra na interface.

Atmosfera em uma frase: **papel quieto, cor como índice, metal na lombada.**

### 1.2 Princípios

1. **Papel antes de plástico.** Superfícies são claras, quase planas, com sombra curta (`--s-sm`). Nada de vidro fosco, nada de gradiente difuso de fundo, nada de brilho neon.
2. **Cor é índice, não enfeite.** As 6 capas identificam *de onde veio* o registro (turma, diário, cobertura...). Cor nunca carrega informação sozinha: sempre acompanhada de rótulo textual.
3. **A textura éDecorativa e barata.** Pauta, margem e ticks são `background-image` com opacidade baixa (≤ 14% de traço). Se a textura competir com o texto para leitura, ela está errada.
4. **O metal é único.** A espiral metálica pertence às fichas de turma (e à lombada dos modais). Reaproveitá-la em todo card dilui a identidade.
5. **Movimento curto e físico.** Entradas em stagger de 80ms, hovers de 160ms, elevação de 2px. O caderno não "flutua": ele assenta.
6. **Um só raio de canto por família.** Fichas de capa: `4px 16px 16px 4px` (assimetria da lombada). Páginas e painéis: `var(--r-lg)`. Nada de raios misturados no mesmo bloco.

### 1.3 O que a atmosfera **não** é

- Não é *skeuomorfismo exagerado*: sem textura de fibra de papel, sem sombra dura de fotografia, sem enrolado 3D da espiral.
- Não é *escola primária colorida*: as capas são cores profundas e contidas (faixa de luminosidade baixa), não pigmentos de caixa de giz de cera.
- Não é *dark mode alternativo*: no tema escuro o papel vira grafite (`--card: #17181c`), as capas mantêm o mesmo gradiente e a espiral clareia os anéis.

---

## 2. Sistema de 6 capas rotativas calibradas

### 2.1 Regra de rotação

Cada ficha recebe uma capa por **rotação determinística módulo 6** — nunca `Math.random()`, senão a tela muda a cada render e o teste visual vira loteria.

```jsx
// ordem estável = posição na lista; vizinhos de grade nunca repetem capa
const coverClass = `nb-cover-${(i % 6) + 1}`;

<article className={`notebook-spiral nb-card nb-card--capa ${coverClass}`}
         style={{ '--index': i }}>
  <header className="nb-card__capa">
    <p className="nb-card__capa-eyebrow">{cls.subject} • {cls.shift}</p>
    <h3 className="nb-card__capa-title">{cls.name}</h3>
  </header>
  {/* corpo da ficha permanece sobre --bg-surface */}
</article>
```

Regras da rotação:

| Regra | Valor |
| --- | --- |
| Fórmula | `(i % 6) + 1` sobre a posição visível do item |
| Vizinhos na grade | nunca a mesma capa (garantido pelo módulo em listas ordenadas) |
| Estabilidade | a mesma turma sempre na mesma capa dentro de uma sessão (ordem da lista é estável) |
| Lista com offset | usar `(i + k) % 6` onde `k` é o índice da seção (turmas=0, diário=2, cobertura=4) para as três abas não sincronizarem |

### 2.2 Calibração — as 6 capas (valores exatos)

Cada capa é um trio fechado: **`--nb-cover-bg`** (gradiente da capa), **`--nb-cover-tone`** (tom para uso sobre papel claro) e **`--nb-cover-tone-dark`** (tom para uso sobre superfície escura). O tinteiro de texto sobre o gradiente é sempre `#ffffff`.

| Classe | Índice | `--nb-cover-bg` (exato) | `--nb-cover-tone` | contraste ink/branco | `--nb-cover-tone-dark` |
| --- | --- | --- | --- | --- | --- |
| `.nb-cover-1` | 1 | `linear-gradient(135deg, #1565c0 0%, #0d3f8f 100%)` | `#1565c0` | 5.74:1 → 9.9:1 | `#1c9cf0` |
| `.nb-cover-2` | 2 | `linear-gradient(135deg, #047857 0%, #065f46 100%)` | `#047857` | 5.48:1 → 7.7:1 | `#00b87a` |
| `.nb-cover-3` | 3 | `linear-gradient(135deg, #b45309 0%, #92400e 100%)` | `#b45309` | 4.83:1 → 7.1:1 | `#f7b928` |
| `.nb-cover-4` | 4 | `linear-gradient(135deg, #e0245e 0%, #be123c 100%)` | `#be123c` | 4.68:1 → 6.3:1 | `#ff6b8a` |
| `.nb-cover-5` | 5 | `linear-gradient(135deg, #6d28d9 0%, #5b21b6 100%)` | `#6d28d9` | 7.10:1 → 9.0:1 | `#a78bfa` |
| `.nb-cover-6` | 6 | `linear-gradient(135deg, #0f766e 0%, #115e59 100%)` | `#0f766e` | 5.48:1 → 7.6:1 | `#2dd4bf` |

Notas de calibração (por que estes valores e não outros):

1. **Os dois paradas de cada gradiente passam ≥ 4.5:1 com tinta branca** — o texto da capa pode cair em qualquer ponto do gradiente sem medição por posição.
2. **Ângulo fixo em `135deg`** e paradas em `0% / 100%`: a luz vem do topo-esquerda em todas as fichas, igual em todas as capas.
3. **Delta de escurecimento consistente**: a segunda parada é a primeira escurecida ~25% no mesmo matiz; nenhuma capa muda de matiz no meio do gradiente.
4. **`--nb-cover-tone` (o tom "sobre papel") sempre é a parada *mais clara* que ainda passa 4.5:1** — nunca a parada escura, senão os chips perdem vida no modo claro.
5. **Luminosidade alvo**: nenhuma parada com luminância relativa > 0.19 (isso mantém todas as capas na mesma faixa "profunda"; a capa 4 é a mais clara e ainda passa 4.68:1).
6. **`#1e9df1` (`--primary`) é proibido como fundo de capa** — 2.94:1 com branco. O azul da marca só aparece como *tom* e em elementos não textuais.

### 2.3 Escopo das capas

| Onde | Como |
| --- | --- |
| Cabeçalho da ficha de turma | `.nb-card__capa` com `background: var(--nb-cover-bg)` |
| Capa do modal (`.nb-modal__cover`) | usa o mesmo sistema: `--turma` = cover-1, `--diario` = cover-2 (LAYOUT.md §4.3) |
| Chip/etiqueta de categoria | `color: var(--nb-cover-tone)` + fundo `color-mix(in srgb, var(--nb-cover-tone) 8%, transparent)` |
| Corpo do card, painéis, KPIs | **fora do sistema de capas** — continuam `--bg-surface` |
| Texto sobre a capa | `#ffffff` puro, eyebrow `0.6875rem/700 uppercase 0.08em`, título `1.125rem/800` |

---

## 3. Tokens CSS — `.nb-card` e `.nb-cover-1..6` (valores exatos)

Bloco único a acrescentar em `public/static/styles.css` (e espelhar em `app/static/styles.css`):

```css
/* ════════════════════════════════════════════════════════════
   CADERNO PEDAGÓGICO — identidade (DESIGN_CADERNO.md §3-§5)
   ════════════════════════════════════════════════════════════ */
:root {
  /* geometria do caderno */
  --nb-spiral: 28px;                 /* lombada (fitas da espiral) */
  --nb-card-pad: 20px;               /* padding interno das fichas */
  --nb-page-pad: 24px;               /* padding dos painéis-página */
  --nb-inset: calc(var(--nb-spiral) + var(--nb-card-pad));   /* 48px */
  --nb-spiral-bg: #f1f5f9;           /* fita da espiral (tema claro) */

  /* capas */
  --nb-cover-h: 76px;                /* altura do cabeçalho de capa */
  --nb-cover-ink: #ffffff;           /* tinta sobre qualquer capa */

  /* papel pautado */
  --nb-rule: rgba(30, 157, 241, 0.14);
  --nb-rule-step: 32px;
  --nb-margin-color: rgba(244, 33, 46, 0.55);
  --nb-margin-x: 47px;

  /* metal (anéis e brilho) */
  --nb-metal-hi: #cbd5e1;
  --nb-metal-mid: #94a3b8;
  --nb-metal-hole: #0b1120;
}
@media (max-width: 767px) {
  :root {
    --nb-spiral: 20px;
    --nb-card-pad: 16px;
    --nb-page-pad: 16px;
    --nb-inset: calc(var(--nb-spiral) + var(--nb-card-pad)); /* 36px */
    --nb-rule-step: 28px;
    --nb-margin-x: 27px;
  }
}
.dark {
  --nb-spiral-bg: #0b1120;
  --nb-rule: rgba(28, 156, 240, 0.12);
  --nb-margin-color: rgba(244, 63, 94, 0.45);
  --nb-metal-hi: #64748b;
  --nb-metal-mid: #334155;
  --nb-metal-hole: #020617;
}

/* ── 6 capas rotativas (gradiente + tom; valores exatos §2.2) ── */
.nb-cover-1 {
  --nb-cover-bg: linear-gradient(135deg, #1565c0 0%, #0d3f8f 100%);
  --nb-cover-tone: #1565c0;
  --nb-cover-tone-dark: #1c9cf0;
}
.nb-cover-2 {
  --nb-cover-bg: linear-gradient(135deg, #047857 0%, #065f46 100%);
  --nb-cover-tone: #047857;
  --nb-cover-tone-dark: #00b87a;
}
.nb-cover-3 {
  --nb-cover-bg: linear-gradient(135deg, #b45309 0%, #92400e 100%);
  --nb-cover-tone: #b45309;
  --nb-cover-tone-dark: #f7b928;
}
.nb-cover-4 {
  --nb-cover-bg: linear-gradient(135deg, #e0245e 0%, #be123c 100%);
  --nb-cover-tone: #be123c;
  --nb-cover-tone-dark: #ff6b8a;
}
.nb-cover-5 {
  --nb-cover-bg: linear-gradient(135deg, #6d28d9 0%, #5b21b6 100%);
  --nb-cover-tone: #6d28d9;
  --nb-cover-tone-dark: #a78bfa;
}
.nb-cover-6 {
  --nb-cover-bg: linear-gradient(135deg, #0f766e 0%, #115e59 100%);
  --nb-cover-tone: #0f766e;
  --nb-cover-tone-dark: #2dd4bf;
}
.dark .nb-cover-1, .dark .nb-cover-2, .dark .nb-cover-3,
.dark .nb-cover-4, .dark .nb-cover-5, .dark .nb-cover-6 {
  --nb-cover-tone: var(--nb-cover-tone-dark);
}

/* ── .nb-card: a ficha base do caderno ── */
.nb-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: var(--nb-card-pad);
  background-color: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 4px 16px 16px 4px;
  box-shadow: var(--s-sm);
  transition:
    transform 160ms var(--motion-spring),
    border-color 160ms ease,
    box-shadow 160ms ease;
}
.nb-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--nb-cover-tone, var(--primary)) 50%, transparent);
  box-shadow: var(--s-md);
}
.nb-card:active { transform: translateY(0); }

/* ── cabeçalho de capa ── */
.nb-card--capa { padding: 0; }
.nb-card__capa {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 4px;
  min-height: var(--nb-cover-h);
  padding: 14px 16px;
  background-image: var(--nb-cover-bg);
  border-radius: 3px 15px 0 0;
}
.nb-card__capa-eyebrow {
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.85);
}
.nb-card__capa-title {
  font-size: 1.125rem;
  font-weight: 800;
  line-height: 1.375rem;
  letter-spacing: -0.01em;
  color: var(--nb-cover-ink);
}
.nb-card__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: var(--nb-card-pad);
}
```

Contratos deste bloco:

- `.nb-card` **não** declara cor de texto: herda `--foreground`/`--text-secondary` do tema.
- `.nb-card--capa` zera o padding e o redistribui: capa colada nas bordas, corpo com `--nb-card-pad` — o texto do corpo começa na mesma linha vertical do cabeçalho do painel quando combinado com o Plano A de LAYOUT.md §2.3.
- `--nb-cover-tone` é o **único** canal pelo qual a cor da capa vaza para fora do cabeçalho (borda no hover, chip, ícone). Nunca o gradiente inteiro.
- Nenhuma propriedade de layout é animada: só `transform`, `box-shadow`, `border-color`.

---

## 4. Diretriz da espiral metálica

### 4.1 Diretriz

A espiral é **uma lombada de 28px (20px < 768px) desenhada com fundo, com anéis metálicos assentados dentro da caixa de conteúdo**. Ela existe em dois lugares apenas: fichas de turma (`.notebook-spiral`) e lombada dos modais (`.nb-modal`). Nunca como ilustração solta.

### 4.2 Construção obrigatória (substitui `styles.css:1390-1423`)

```css
/* fita: background-image, não border-left — imune à ordem de injeção do Tailwind */
.notebook-spiral.notebook-spiral {           /* especificidade (0,2,0) vence .border */
  position: relative;
  box-sizing: border-box;
  padding-left: calc(var(--nb-card-pad) + var(--nb-spiral));
  background-color: var(--card);
  background-image: linear-gradient(to right,
      var(--nb-spiral-bg) 0 var(--nb-spiral),
      transparent var(--nb-spiral));
  border-radius: 4px 16px 16px 4px;
}

/* anéis DENTRO da padding box: left >= 0, nunca recortados por overflow: hidden */
.notebook-spiral.notebook-spiral::before {
  content: '';
  position: absolute;
  top: 14px;
  bottom: 14px;
  left: 6px;
  width: calc(var(--nb-spiral) - 12px);
  background-image:
    radial-gradient(circle, var(--nb-metal-hole) 35%, transparent 40%),
    linear-gradient(to right,
      transparent 10%, var(--nb-metal-mid) 20%,
      var(--nb-metal-hi) 50%, var(--nb-metal-mid) 80%, transparent 90%);
  background-size: 16px 26px, 16px 26px;
  background-repeat: repeat-y;
  background-position: center top;
  opacity: 0.9;
  z-index: 1;
  pointer-events: none;
  filter: drop-shadow(1px 2px 2px rgba(0, 0, 0, 0.15));
}
.dark .notebook-spiral.notebook-spiral::before {
  filter: drop-shadow(1px 2px 3px rgba(0, 0, 0, 0.4));
}
```

### 4.3 Leitura do metal

| Camada | Função | Valor exato |
| --- | --- | --- |
| `radial-gradient` | furo do anel | `circle, #0b1120 35%, transparent 40%` (dark: `#020617`) |
| `linear-gradient` | cilindro metálico | `transparent 10% → #94a3b8 20% → #cbd5e1 50% → #94a3b8 80% → transparent 90%` |
| passo vertical | repetição dos anéis | `background-size: 16px 26px` (dark usa `#334155 / #64748b`) |
| profundidade | sombra do anel | `drop-shadow(1px 2px 2px rgba(0,0,0,.15))` |
| recorte | margem de segurança | `left: 6px` e `top/bottom: 14px` — sempre ≥ 0 |

### 4.4 Regras

1. A fita encosta na borda esquerda do painel (Plano A, LAYOUT.md §2.3): `margin-left: calc(-1 * var(--nb-inset))` no grid, **nunca** `gap`/`width`/`transform` para compensar.
2. O corpo da ficha respeita `padding-left: calc(var(--nb-card-pad) + var(--nb-spiral))` — o texto nunca começa sobre o metal.
3. No mobile a lombada reduz para `20px`, os anéis para `width: calc(20px - 12px) = 8px`; o passo de 26px do anel **não** escala.
4. Impressão: `background-image` imprime (diferente de `border-left` colorida sobre `background: none`) — manter.

---

## 5. Papel pautado

### 5.1 Diretriz

O painel do Diário **é** a folha: pauta azul clara + margem vermelha vertical, sem moldura de card por entrada. As entradas separadas por filete de 1px.

### 5.2 Construção exata

```css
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
```

### 5.3 Regras da pauta

| Elemento | Valor exato | por quê |
| --- | --- | --- |
| passo da pauta | `32px` (28px < 768px) | múltiplo de `line-height` 1.5rem/1.75rem — a linha de texto "pousa" no filete |
| cor do filete | `rgba(30, 157, 241, 0.14)` (dark: `rgba(28,156,240,.12)`) | 14% de traço não reduz contraste do texto (segue ≥ 4.5:1 sobre `--bg-surface`) |
| margem vermelha | `1px` em `rgba(244, 33, 46, 0.55)` (dark: `rgba(244,63,94,.45)`) | filete único em `x = 47px` (27px < 768px); sem ela a folha vira "bloco de notas" |
| início da pauta | `background-position-y: var(--nb-page-pad)` | primeira linha cai sob a primeira linha de texto |
| separação de entradas | `1px solid var(--border-strong)` | dá ritmo de "página seguinte" sem card emoldurado |
| carimbo da entrada | `--font-mono`, `0.6875rem/700`, `rotate(-1deg)` | único ornamento tipográfico permitido; rotação estática (não anima layout) |

---

## 6. Anti-patterns

Proibições verificáveis (code review rejeita):

| # | Anti-pattern | Por que falha | Faça |
| --- | --- | --- | --- |
| 1 | `border-left: 28px` para a lombada | especificidade (0,1,0) empata com `.border` do Tailwind; ordem de injeção decide quem vence | fita via `background-image` + especificidade `(0,2,0)` (§4.2) |
| 2 | `::before` da espiral com `left: -22px` | `overflow: hidden` recorta na **padding box** → anéis somem | anéis com `left: 6px` (≥ 0), dentro da caixa |
| 3 | `#1e9df1` como fundo de texto branco | 2.94:1 — reprovado em WCAG AA | paradas de capa ≥ 4.5:1 ou `--primary-strong: #1565c0` |
| 4 | Capa sorteada com `Math.random()` | muda a cada render; QA visual e screenshot testes quebram | rotação `(i % 6) + 1` determinística (§2.1) |
| 5 | Capa diferente por "gosto" (7a cor, gradiente novo) | quebra a calibração de contraste e a memória de cor | somente `.nb-cover-1..6`; nova cor = refazer §2.2 inteiro |
| 6 | Pauta/margem com cor sólida escura | compete com o texto; folha vira "formulário burocrático" | filete a 14% de opacidade, margem a 55% |
| 7 | Espiral reaproveitada em KPIs, diário e modais | dilui a identidade: tudo com lombada = nada com lombada | espiral só em ficha de turma + lombada do modal |
| 8 | Cor da capa como único identificador | inacessível (daltonismo, leitor de tela) | sempre + rótulo textual (`Geografia • Vespertino`) |
| 9 | Animar `width/height/top/margin` nas fichas | força layout em cada frame; jank em listas grandes | `transform`/`opacity` + `--motion-spring` (LAYOUT.md §5) |
| 10 | `rounded-2xl + border + shadow-xs` como identidade dos 3 painéis | carimbo único = os painéis viram gêmeos | três papéis: encadernação / pauta / instrumento (LAYOUT.md §3.4) |
| 11 | Texto sobre o *meio* do gradiente medido "no olho" | meio do gradiente pode cair abaixo de 4.5:1 | as duas paradas passam ≥ 4.5:1 (§2.2, nota 1) — medir as paradas, não o olho |
| 12 | Espiral/margem fora da caixa para "sobrar espaço" | qualquer `overflow: hidden` ancestral corta | compensação por margem negativa só no grid Plano A; nunca fora da padding box |
| 13 | Gradiente de fundo da página, textura de fibra, sombra dura | quebra a atmosfera de papel quieto (§1.2) | fundo liso (`--background`), sombra `--s-sm`/`--s-md` |
| 14 | `!important` para "consertar" conflito de classes | mascara a causa (ordem de injeção/CSS specificity) | corrigir especificidade no seletor (§4.2) |

---

## 7. Checklist de aceitação

1. Seis capas exibem os hex exatos da tabela §2.2 (inspetor: `--nb-cover-bg` idêntico).
2. Texto branco sobre **cada parada** de cada gradiente ≥ 4.5:1 (medição nas paradas, não no meio).
3. Nenhuma tela sorteia capa: trocar de filtro não muda a capa de uma mesma turma.
4. Na grade, nenhum vizinho direto repete capa (listas ordenadas com `i % 6`).
5. A fita da espiral tem 28px (20px < 768px) e os anéis aparecem (pseudo-elemento com `left ≥ 0`).
6. Modo escuro: mesmos gradientes de capa, tonalidades `--nb-cover-tone-dark` em chips/ícones, anéis em `#334155/#64748b`.
7. Diário: pauta a cada 32px (28px mobile), margem vermelha única em x=47px (27px mobile), entradas separadas por filete 1px.
8. `prefers-reduced-motion`: nenhuma elevação de ficha perceptível (bloco global de LAYOUT.md §5.6).
9. Sem `border-left` de lombada e sem `left` negativo no pseudo-elemento da espiral em todo o arquivo.
10. Nenhum anti-pattern da tabela §6 presente no diff.
