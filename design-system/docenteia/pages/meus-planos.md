# Meus Planos de Aula — Page Override

> **LOGIC:** Este arquivo **sobrescreve** `design-system/docenteia/MASTER.md` SOMENTE para a página `Meus Planos de Aula` (`SavedPlans.jsx` + `PageHero.jsx`).
> Em caso de conflito, vale este arquivo. No que for omisso, vale o MASTER + `Local Overrides (AA)`.

**Stack:** React 18 UMD + Babel, Tailwind CDN, Plus Jakarta Sans (display) + Inter (corpo), Material Symbols.
**Idioma:** pt-BR. **Ícones:** Material Symbols outlined. **Proibido emoji como ícone.**

## 1. Escopo e princípios

1.1. Redesign **evolutivo e seguro**: mesma árvore DOM, mesmos estados, mesmos textos. Nenhuma feature nova.
1.2. Não renomear/remover/reordenar: heading, ids, placeholders, roles, aria-labels (§11 do plano).
1.3. Cards em **grid vertical**: `2 col` desktop ≥1024px / `1 col` abaixo. Paginação client-side **9 por página** mantida.
1.4. Flat + elevação sutil. Hover = `box-shadow` + `border-color`/`filter`. **Sem `transform` que desloque layout.**
1.5. Contraste texto/fundo **≥ 4.5:1**. Componentes UI (borda/ícone) **≥ 3:1**.

## 2. Tokens (herdam `styles.css` + MASTER §Local Overrides)

| Uso | Token | Valor ref | Contraste |
|-----|-------|------------|-----------|
| bg página | `--background` | `#F0FDFA` | — |
| texto base | `--foreground` | `#134E4A` | 9.09:1 |
| card/popover | `--card` | `#FFFFFF` | 9.5:1 |
| primário | `--primary` | `#0F766E` | branco 5.47:1 |
| sobre primário | `--primary-foreground` | `#FFFFFF` | — |
| realce suave | `--accent` / fg | `#CCFBF1` / `#0B5C4E` | 7.02:1 |
| muted | `--muted` / fg | `#E8F1F4` / `#475569` | 6.61:1 |
| borda | `--border` | `#C5D2D0` | — |
| foco | `--ring` | `#0F766E` | 5.47:1 |
| destrutivo | `--destructive` | `#DC2626` | branco 4.83:1 |

Dark: bg `#0B1614`, fg `#D9EEEA`, card `#12211E`, primary `#5EEAD4`/fg `#042F2E`, accent `#12433C`, border `#2A3F3B`, muted-fg `#9DB8B3`.

## 3. Tipografia / espaçamento / raios / sombras / motion

- Hero `h2#saved-plans-title`: Plus Jakarta Sans 800, 20px→24px→30px, tracking -0.02em. Subtítulo Inter 12→14px muted.
- Bento valor 20px/700, rótulo 12px muted. Card título 14→15px/700 truncate (button). Meta 12px muted. Eyebrow 11px uppercase.
- Página: `max-w-7xl px-4/sm:6/lg:8, py-4/md:8, space-y-5, pb-12`. Hero `pb-4 mb-5 border-b`. Bento `gap-4 p-4`. Filtros `p-4/sm:6 space-y-4`. Grid cards `gap-4`, card `p-4/sm:5`. Chips `gap-1.5 px-3 py-1.5`. Paginação `pt-4 mt-4 border-t`.
- Raios: 8px (paginação), 12px (input/chips), 16px (bento/bloco/cards), 9999px (pills/CTAs/badges).
- Sombras só elevação: sm `0 1px 2px`, md `0 2px 8px` (hover), lg `0 4px 16px` (sheet/modal). Proibido translate/scale no hover.
- Transições 150–300ms ease; `prefers-reduced-motion: reduce` zera animação. Alvos toque ≥44px. `:focus-visible` 2px `#0F766E` offset 2px.

## 4. Seções

- **Hero:** estrutura congelada (breadcrumb + badge Acervo Pessoal + título + subtítulo + Backup & Restaurar ghost + Criar Novo Plano primário, ambos `min-h-[48px]`).
- **Bento:** grid 1col→3col md, `p-4 rounded-2xl border shadow-xs`, thumbs 48px tint teal.
- **Busca:** `h-12 min-h-[44px] rounded-xl`, placeholder exato, `Enter` submete, trigger "Abrir filtros" por breakpoint com badge real.
- **Cards:** `role=list` grid `1fr / repeat(2,minmax(0,1fr)) ≥1024px`, item `role=listitem` > `article` com borda-topo 5px por disciplina, thumb 40px, badge BNCC pill, título `button aria-label="Ver detalhes do plano {tema}" min-h-[44px]`, `time dateTime=ISO`, meta com `• aria-hidden`, ações PDF/opções `44px` com `stopPropagation`.
- **Paginação:** `Mostrando X a Y de Z` com `aria-live`, nav `w-11 h-11` (44px), `aria-current=page`.
- **Empty:** acervo vazio (role=status + Criar Primeiro Plano) e sem-resultado (Restaurar todos), textos exatos.

## 5. Breakpoints

| Bp | Hero | Bento | Busca/Filtros | Grid | Paginação |
|----|------|-------|----------------|------|-----------|
| 375 | empilha, ações full-width | 1 col | busca + sheet | 1 col `p-4` | empilha |
| 768 | 24px, ações inline | 3 col ≥768px | sheet até 1023px | 1 col | `sm:flex-row` |
| 1024 | 30px row | 3 col | painel inline + presets | **2 col** | inline |
| 1440 | igual | igual | igual | 2 col (não 3) | igual |

## 6. Congelados E2E — NÃO alterar

`Meus Planos de Aula`, `#saved-plans-title`, placeholder busca, `Lista de planos de aula`, `Ver detalhes do plano`, `Mais opções para`, `Página anterior/Próxima/Página`, `Abrir filtros`, `saved-plans-filter-sheet`, `Limpar busca`, `Limpar todos os filtros`, `Restaurar todos`, `Criar Primeiro Plano`, `Nenhum plano ainda/encontrado`, `Planos Encontrados`, `Backup & Restaurar`, `Criar Novo Plano`, `Exibindo`, `Mostrando`, `Ordenado por`.

## 7. Anti-patterns

Sem translate/scale no hover; sem trocar fontes; `#0D9488` só ícone/borda/capa; `#EA580C` só destaque sobre preto; sem filtro/ordenação/paginação novos; sem scroll-x; sem `href="#"`; todo `var(--*)` com fallback; destrutiva só `#DC2626`.
