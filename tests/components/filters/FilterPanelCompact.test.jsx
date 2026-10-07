/**
 * Painel de filtros compacto e centralizado (referência Stitch: projeto
 * "EduPlan Meus Planos" — popover estreito centralizado sob a busca).
 * Visual menor, mas alvos de toque >= 44px preservados (a11y do repo).
 */
const React = require('react');
const { render, screen } = require('@testing-library/react');
require('@testing-library/jest-dom');

require('../../../app/static/js/context/FilterContext.jsx');
require('../../../app/static/js/components/filters/FilterSection.jsx');
require('../../../app/static/js/components/filters/FilterChip.jsx');
require('../../../app/static/js/components/filters/FilterSidebar.jsx');

window.getSubjectColors = () => ({ border: '', bg: '', text: '', icon: 'school' });

const mockSavedPlans = [
  { id: '1', disciplina: 'Matemática', class_id: 'a', class_name: 'Turma A', tema: 'Frações', serie: '7º Ano', duracao: '50 min', habilidades: [] },
  { id: '2', disciplina: 'Ciências', class_id: 'b', class_name: 'Turma B', tema: 'Células', serie: '8º Ano', duracao: '50 min', habilidades: [] },
];

const mockClassesList = [{ id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' }];

const sidebarProps = {
  disciplines: ['Matemática', 'Ciências'],
  classes: mockClassesList,
  activeFilters: { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' },
  onFilterChange: jest.fn(),
  collapsedSections: new Set(),
  onToggleSection: jest.fn(),
  getSubjectColors: window.getSubjectColors,
  savedPlans: mockSavedPlans,
  classesList: mockClassesList,
  isFiltering: false,
  onClearAll: jest.fn(),
};

describe('FilterPanel compacto e centralizado', () => {
  const FilterPopover = require('../../../app/static/js/components/filters/FilterPopover.jsx').default;

  test('popover: estreito e centralizado sob a busca (mx-auto, ~400px)', () => {
    const { container } = render(
      <FilterPopover id="saved-plans-filter-popover" isOpen onClose={() => {}} {...sidebarProps} />
    );
    const root = container.firstChild;
    expect(root).toHaveClass('mx-auto');
    expect(root.className).toContain('min(400px');
    expect(root).not.toHaveClass('sm:max-w-[480px]');
  });

  test('popover: paddings compactos (p-3, header enxuto)', () => {
    const { container } = render(
      <FilterPopover id="saved-plans-filter-popover" isOpen onClose={() => {}} {...sidebarProps} />
    );
    const root = container.firstChild;
    expect(root).toHaveClass('p-3');
    expect(root.className).not.toContain('p-4');
  });

  test('chips mantêm alvo de toque >= 44px', () => {
    render(
      <FilterPopover id="saved-plans-filter-popover" isOpen onClose={() => {}} {...sidebarProps} />
    );
    const chips = screen.getAllByRole('checkbox');
    expect(chips.length).toBeGreaterThan(0);
    chips.forEach((chip) => expect(chip).toHaveClass('min-h-[44px]'));
  });
});

describe('MobileFilterSheet compacta e centralizada', () => {
  const MobileFilterSheet = require('../../../app/static/js/components/filters/MobileFilterSheet.jsx').default;

  test('sheet: estreita e centralizada (mx-auto, max-w)', () => {
    const { container } = render(
      <MobileFilterSheet id="saved-plans-filter-sheet" isOpen onClose={() => {}} {...sidebarProps} />
    );
    const sheet = container.querySelector('.rounded-t-2xl');
    expect(sheet.className).toContain('mx-auto');
    expect(sheet.className).toContain('max-w-[420px]');
  });
});
