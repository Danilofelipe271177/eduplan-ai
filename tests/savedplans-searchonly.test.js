/**
 * Filtros abrem no clique da busca — Meus Planos de Aula.
 * Sem botão "Abrir filtros": o foco/clique na barra de pesquisa abre o
 * painel (FilterPopover no desktop, MobileFilterSheet no mobile/tablet).
 * No caminho moderno não há dropdown de sugestões — apenas os filtros
 * (Disciplinas/Turmas/Ordenação/Período). Legado preservado.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('SavedPlans — filtros abrem no clique da busca (sem botão)', () => {
  const src = () => ler('app/static/js/views/SavedPlans.jsx');

  test('NÃO há botão Abrir filtros', () => {
    const s = src();
    expect(s.includes('Abrir filtros')).toBe(false);
    expect(s.includes('filtersTrigger')).toBe(false);
  });

  test('monta FilterPopover ancorado na busca (id saved-plans-filter-popover)', () => {
    const s = src();
    expect(s).toContain('FilterPopover');
    expect(s).toContain('saved-plans-filter-popover');
  });

  test('NÃO renderiza FilterSidebar inline direto na página', () => {
    const s = src();
    expect(s.includes('<window.FilterSidebar')).toBe(false);
  });

  test('foco na busca abre só no mobile; desktop usa botão Filtros (referência)', () => {
    const s = src();
    expect(s).toContain('onFocus');
    expect(s).toContain('if (isDesktop) return;');
    expect(s).toContain('setIsSheetOpen(true)');
    expect(s).toContain('handleToggleFilters');
  });

  test('caminho moderno: sem dropdown de sugestões (só filtros)', () => {
    const s = src();
    expect(s).toContain('disciplines: []');
    expect(s).toContain('NEW_FILTERS_ENABLED ? [] : recentSearches');
  });

  test('caminho legado intocado (sugestões + chips preservados)', () => {
    const s = src();
    expect(s).toContain('DOM LEGADO');
    expect(s).toContain('aria-pressed');
    expect(s).toContain('disciplines: uniqueDisciplinas');
  });
});
