/**
 * Filtros compactos (2026-12-22, feedback do Danilo: painel anterior ocupava
 * a tela). Popover pequeno ancorado ao botão, chips de 36px, disciplina como
 * chip rápido inline e ordenação só no menu "Ordenado por".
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

describe('FilterPanel compacto', () => {
  const FilterPopover = require('../../../app/static/js/components/filters/FilterPopover.jsx').default;

  test('popover: pequeno e ancorado à direita (400px, sem largura total)', () => {
    const { container } = render(
      <FilterPopover id="saved-plans-filter-popover" isOpen onClose={() => {}} {...sidebarProps} />
    );
    const root = container.firstChild;
    expect(root.className).toContain('w-[min(400px');
    expect(root).toHaveClass('right-0');
    expect(root).not.toHaveClass('w-full');
  });

  test('popover: padding do acabamento moderno (p-4) e sem seções duplicadas', () => {
    const { container } = render(
      <FilterPopover id="saved-plans-filter-popover" isOpen onClose={() => {}} {...sidebarProps} />
    );
    expect(container.firstChild).toHaveClass('p-4');
    expect(screen.queryByText('Disciplinas')).not.toBeInTheDocument();
    expect(screen.queryByText('Ordenação')).not.toBeInTheDocument();
    expect(screen.getByText('Turmas')).toBeInTheDocument();
    expect(screen.getByText('Período')).toBeInTheDocument();
  });

  test('chips compactos de 36px', () => {
    render(
      <FilterPopover id="saved-plans-filter-popover" isOpen onClose={() => {}} {...sidebarProps} />
    );
    const chips = screen.getAllByRole('checkbox');
    expect(chips.length).toBeGreaterThan(0);
    chips.forEach((chip) => expect(chip).toHaveClass('min-h-[36px]'));
  });
});

describe('MobileFilterSheet compacta e centralizada', () => {
  const MobileFilterSheet = require('../../../app/static/js/components/filters/MobileFilterSheet.jsx').default;

  test('sheet: centralizada e mais larga (mx-auto, max-w)', () => {
    const { container } = render(
      <MobileFilterSheet id="saved-plans-filter-sheet" isOpen onClose={() => {}} {...sidebarProps} />
    );
    const sheet = container.querySelector('.rounded-t-2xl');
    expect(sheet.className).toContain('mx-auto');
    expect(sheet.className).toContain('max-w-[560px]');
  });
});
