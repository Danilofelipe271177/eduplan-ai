# Design System: Rubricas Analíticas EduPlan AI

## 1. Visual Theme & Atmosphere
Interface editorial profissional com estética de revista pedagógica. Atmosfera clínica mas acolhedora — como um portfólio de avaliação bem organizado. Densidade equilibrada (Nível 5), variância moderada (Nível 6) para quebras visuais interessantes sem caos, e movimento sutil (Nível 3) focado em micro-interações de hover. A impressão em A4 paisagem é a prioridade máxima — todo o layout deve caber perfeitamente na folha com margens ABNT.

## 2. Color Palette & Roles
- **Canvas Warm** (#FAFAF9) — Fundo principal, superfície quente neutra
- **Paper White** (#FFFFFF) — Preenchimento de cards e tabelas
- **Charcoal Ink** (#1C1917) — Texto principal, Stone-900 depth
- **Graphite Secondary** (#57534E) — Texto secundário, metadados, descrições
- **Muted Stone** (#A8A29E) — Texto terciário, timestamps, estados desabilitados
- **Whisper Border** (rgba(226,232,240,0.6)) — Bordas de cards, linhas estruturais
- **Diffused Shadow** (rgba(0,0,0,0.04)) — Elevação de cards, sombra difusa

### Accent Selection (Pick ONE per project)
- **Indigo Deep** (#4338CA) — Para CTA primários, estados ativos, focus rings
- **Emerald Success** (#059669) — Para feedback positivo, pesos válidos
- **Amber Warning** (#D97706) — Para avisos, pesos inconsistentes

### Banned Colors
- Purple/Violet neon gradients — o estético "AI Purple" é BANNED
- Pure Black (#000000) — sempre Off-Black ou Stone-900
- Cores com saturação acima de 75% — manter elegância editorial
- Sistemas de cinza quente/frio misturados no mesmo projeto

## 3. Typography Rules
- **Display:** `Plus Jakarta Sans` — Track-tight (-0.02em), hierarquia por peso (700-900). Leading comprimido (1.1). Para títulos de rubricas e cabeçalhos
- **Body:** `Inter` — Relaxado leading (1.6), 65ch max-width, Graphite Secondary. Para textos descritivos e critérios
- **Mono:** `JetBrains Mono` — Para códigos de habilidades BNCC, pesos, metadados numéricos
- **Scale:** Display em `clamp(1.5rem, 3vw, 2.25rem)`. Body em `0.875rem/1rem`. Mono em `0.75rem`

### Banned Fonts
- Serif genéricos (`Times New Roman`, `Georgia`, `Garamond`) — BANNED
- Fontes decorativas para contexto profissional — BANNED

## 4. Component Stylings
* **Buttons:** Flat, sem outer glow. Primary: preenchimento Indigo Deep com texto branco. Secondary: ghost/outline. Active state: `translateY(-1px)` para feedback tátil. Hover: mudança sutil de background
* **Cards/Containers:** Border-radius generoso (`1rem`). Preenchimento Paper White. Whisper border (`1px`, semi-transparente). Shadow difusa (`0 8px 24px -8px rgba(0,0,0,0.04)`). Padding interno `1.25rem-1.5rem`
* **Tables (Print-First):** Bordas sólidas `1px` em Stone-200. Header com fundo Stone-100. Alternância de linhas sutil (`Stone-50`). Padding célula `0.5rem 0.75rem`. Font-size `0.75rem` para caber em A4 paisagem
* **Inputs:** Label acima do input. Texto auxiliar opcional. Erro abaixo em Amber. Focus ring em Indigo Deep, `2px` offset
* **Badges:** Pill shape (`border-radius: 9999px`). Tamanho mínimo `0.625rem` font. Padding `0.125rem 0.5rem`
* **Accordion:** Header clicável com ícone de expansão. Body com max-height transition suave. Borda esquerda colorida por dimensão

## 5. Hero Section
O Hero é a primeira impressão — deve ser criativo e nunca genérico.
- **Print-Optimized Header:** Para impressão A4 paisagem, o hero deve ser compacto (máximo 60px altura) com título + metadados em linha única
- **Screen Hero:** Layout assimétrico à esquerda, breadcrumbs + título + badges de metadados + card BNCC
- **No Overlapping:** Texto nunca se sobrepõe a imagens ou outro texto. Cada elemento ocupa sua zona espacial
- **No Filler Text:** "Scroll to explore", "Swipe down" são BANNED. Conteúdo deve吸引ir naturalmente

## 6. Layout Principles
- **Print Layout:** A4 paisagem (297mm × 210mm). Margens ABNT: superior 30mm, inferior 20mm, esquerda 30mm, direita 20mm
- **Grid-First:** CSS Grid para todos os layouts estruturais. Nunca flexbox percentage math
- **No Overlapping:** Elementos nunca se sobrepõem. Cada elemento ocupa sua própria célula de grid
- **Containment:** Todo conteúdo dentro de `max-width: 1280px` (`container-max` do Tailwind config), centralizado
- **Full-Height:** Usar `min-height: 100dvh` — nunca `height: 100vh`
- **Print Breakpoints:** `@page { size: A4 landscape; margin: 30mm 20mm 20mm 30mm; }`

## 7. Responsive Rules
- **Mobile-First Collapse (< 768px):** Layout multi-coluna colapsa para coluna única
- **No Horizontal Scroll:** Overflow horizontal em mobile é falha crítica
- **Typography Scaling:** Títulos escalam via `clamp()`. Body text mínimo `0.875rem`
- **Touch Targets:** Todos os elementos interativos mínimo `44px` tap target
- **Print Media:** `@media print` deve esconder navegação, botões, manter apenas conteúdo rubrica

## 8. Motion & Interaction
- **Physics Engine:** Spring-based. `stiffness: 100, damping: 20`. Sem easing linear
- **Perpetual Micro-Loops:** Componentes ativos com estados infinitos — Pulse em status dots, Float em ícones
- **Staggered Orchestration:** Listas e grids com delays escalonados (`animation-delay: calc(var(--index) * 80ms)`)
- **Hardware Rules:** Animar APENAS `transform` e `opacity`. Nunca `top`, `left`, `width`, `height`

## 9. Anti-Patterns (Banned)
- Sem emojis em UI, código ou alt text
- Sem `Inter` em contextos criativos (usar Plus Jakarta Sans)
- Sem fontes serif genéricas
- Sem Pure Black (#000000)
- Sem neon outer glows ou box-shadow glows
- Sem cores acento com saturação > 75%
- Sem gradient text excessivo em headers grandes
- Sem cursor customizado
- Sem elementos sobrepostos — separação espacial limpa sempre
- Sem layouts de 3 cards iguais em linha
- Sem Hero centralizado (em variância > 4)
- Sem texto de UI preenchido: "Scroll to explore", "Discover more"
- Sem nomes genéricos: "John Doe", "Acme"
- Sem números falsos arredondados: `99.99%`, `50%`
- Sem clichês de copywriting AI: "Elevate", "Seamless", "Unleash"
- Sem `h-screen` — sempre `min-h-[100dvh]`
- Sem spinners circulares — apenas shimmer skeleton

## 10. Print-Specific Rules (A4 Paisagem)
- **Page Size:** `@page { size: A4 landscape; }`
- **Margins:** 30mm superior/esquerda, 20mm inferior/direita (ABNT)
- **Font Sizes:** Reduzir 20-30% para impressão. Manter legibilidade mínima 7pt
- **Colors:** Manter cores de acento para diferenciação visual. Garantir contraste mínimo 4.5:1
- **Borders:** Manter bordas sólidas para clareza da matriz
- **Page Breaks:** `page-break-inside: avoid` em cards de dimensão. `page-break-before: auto` entre seções
- **Hidden Elements:** Esconder navegação, botões de ação, FAB, toolbar de customização
- **Table Layout:** Tabela principal com layout `fixed` para distribuição uniforme de colunas
- **Header Compacto:** Título + metadados em uma linha para economizar espaço vertical
