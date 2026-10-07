/**
 * Filtros apenas dentro da busca — Meus Planos de Aula.
 * Tela limpa: DISCIPLINAS/TURMAS/ORDENAÇÃO/PERÍODO vivem no FilterPopover
 * (desktop) / MobileFilterSheet (mobile), ancorados na UnifiedSearchBar.
 * Nenhum <window.FilterSidebar> inline direto na página.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('SavedPlans — filtros só dentro da busca (tela limpa)', () => {
  const src = () => ler('SavedPlans.jsx');

  test('monta FilterPopover ancorado na busca (id saved-plans-filter-popover)', () => {
    const s = src();
    expect(s).toContain('FilterPopover');
    expect(s).toContain('saved-plans-filter-popover');
  });

  test('NÃO renderiza FilterSidebar inline direto na página', () => {
    const s = src();
    expect(s.includes('<window.FilterSidebar')).toBe(false);
  });

  test('gatilho existe em todos os breakpoints (sem restrição !isDesktop)', () => {
    const s = src();
    // O gatilho deve existir com flag ON, sem gate exclusivo de mobile
    expect(s).toContain('aria-label="Abrir filtros"');
    expect(s.includes('NEW_FILTERS_ENABLED && !isDesktop')).toBe(false);
  });

  test('roteia por breakpoint: popover no desktop, sheet no mobile', () => {
    const s = src();
    expect(s).toContain('isPopoverOpen');
    expect(s).toContain('MobileFilterSheet');
    expect(s).toContain('saved-plans-filter-sheet');
  });

  test('caminho legado intocado', () => {
    const s = src();
    expect(s).toContain('DOM LEGADO');
    expect(s).toContain('aria-pressed');
  });
});
