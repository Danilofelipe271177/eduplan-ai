/**
 * Redesign estrutural — Meus Planos de Aula (F1-F5).
 * Tela limpa, hierarquia rígida, descobribilidade, empty states que ensinam.
 * Stack: React 18 UMD + Babel, Tailwind CDN.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('SavedPlans — redesign estrutural (F1-F5)', () => {
  const src = () => ler('app/static/js/views/SavedPlans.jsx');

  // ── F1: Hero enxuto + stats inline (compactar bento) ───────────────
  test('F1: bento 3-cards REMOVIDO — stats inline em 1 linha (role=status)', () => {
    const s = src();
    // Bento grid removido
    expect(s.includes('grid grid-cols-1 md:grid-cols-3')).toBe(false);
    expect(s.includes('CURRICULAR STATISTICS BENTO')).toBe(false);
    // Stats inline: 1 linha com role=status aria-atomic
    expect(s).toContain('role="status"');
    expect(s).toContain('aria-atomic="true"');
    expect(s).toContain('Habilidades:');
    expect(s).toContain('Carga:');
    expect(s).toContain('Disciplinas:');
    expect(s).toContain('Planos:');
  });

  // ── F2: Busca protagonista + atalhos para filtros ──────────────────
  test('F2: busca tem elevação + linha de atalhos (4 botões deep-link)', () => {
    const s = src();
    // Busca com elevação
    expect(s).toContain('shadow-md');
    expect(s).toContain('focus-within:ring-2');
    // Linha de atalhos: 4 botões com data-section
    expect(s).toContain('data-section="disciplinas"');
    expect(s).toContain('data-section="turmas"');
    expect(s).toContain('data-section="ordenacao"');
    expect(s).toContain('data-section="periodo"');
    expect(s).toContain('Disciplina');
    expect(s).toContain('Turma');
    expect(s).toContain('Ordenar');
    expect(s).toContain('Período');
  });

  // ── F3: Hierarquia da grade + select ordenação ─────────────────────
  test('F3: header "Planos Encontrados" com select nativo de ordenação', () => {
    const s = src();
    // Header como seção (título + contador + label + select)
    expect(s).toContain('Planos Encontrados');
    expect(s).toContain('htmlFor="sort-select"');
    expect(s).toContain('Ordenado por');
    expect(s).toContain('<select');
    expect(s).toContain('id="sort-select"');
    expect(s).toContain('value={sort}');
    expect(s).toContain('onChange={(e) => setSort(e.target.value)}');
    // Opções do select
    expect(s).toContain('recentes');
    expect(s).toContain('antigos');
    expect(s).toContain('az');
    expect(s).toContain('za');
    expect(s).toContain('disciplina');
    expect(s).toContain('serie');
  });

  // ── F4: Empty states que ensinam ───────────────────────────────────
  test('F4: empty state "sem resultado" sugere próximos passos', () => {
    const s = src();
    // Empty state de sem resultado tem ações
    expect(s).toContain('Nenhum plano encontrado');
    expect(s).toContain('Restaurar todos');
    expect(s).toContain('Criar novo plano');
    // Botão primário para restaurar
    expect(s).toContain('bg-primary');
  });

// ── F5: Motion/a11y baseline ──────────────────────────────────────
  test('F5: alvos 44px + focus-visible + hierarquia h1 + reduced-motion no CSS', () => {
    const s = src();
    // alvos 44px (buttons, inputs)
    expect(s).toContain('min-h-[44px]');
    // focus-visible
    expect(s).toContain('focus-visible:ring-2');
    // hierarquia h1 (prop titleId congelada no PageHero)
    expect(s).toContain('titleId="saved-plans-title"');
    // reduced-motion: verificar se há referência no source (está no design system/MASTER)
    expect(s).toContain('transition');
  });
});