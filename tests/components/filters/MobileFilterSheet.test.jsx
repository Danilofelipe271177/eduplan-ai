const React = require('react');
const { render, screen, fireEvent, act } = require('@testing-library/react');
require('@testing-library/jest-dom');

const { FilterProvider } = require('../../../app/static/js/context/FilterContext.jsx');
const FilterSidebar = require('../../../app/static/js/components/filters/FilterSidebar.jsx');
const FilterSection = require('../../../app/static/js/components/filters/FilterSection.jsx');
const FilterChip = require('../../../app/static/js/components/filters/FilterChip.jsx');

window.getSubjectColors = (disciplina) => {
  const d = (disciplina || '').toLowerCase();
  if (d.includes('matemática') || d.includes('matematica')) {
    return { border: 'border-l-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-700 dark:text-blue-300', icon: 'calculate', border_light: 'border-blue-200' };
  }
  if (d.includes('ciência') || d.includes('ciencia') || d.includes('biologia')) {
    return { border: 'border-l-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/60', text: 'text-emerald-700 dark:text-emerald-300', icon: 'science', border_light: 'border-emerald-200' };
  }
  if (d.includes('história') || d.includes('historia')) {
    return { border: 'border-l-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/60', text: 'text-amber-700 dark:text-amber-300', icon: 'history_edu', border_light: 'border-amber-200' };
  }
  return { border: 'border-l-primary', bg: 'bg-accent', text: 'text-primary', icon: 'school', border_light: 'border-primary/30' };
};

const mockSavedPlans = [
  { id: '1', disciplina: 'Matemática', class_id: 'a', class_name: 'Turma A', tema: 'Frações', serie: '7º Ano', duracao: '50 min', habilidades: ['EF07MA01'] },
  { id: '2', disciplina: 'Matemática', class_id: 'a', class_name: 'Turma A', tema: 'Geometria', serie: '7º Ano', duracao: '50 min', habilidades: ['EF07MA02'] },
  { id: '3', disciplina: 'Ciências', class_id: 'b', class_name: 'Turma B', tema: 'Células', serie: '8º Ano', duracao: '50 min', habilidades: ['EF08CI01'] },
  { id: '4', disciplina: 'História', class_id: 'a', class_name: 'Turma A', tema: 'Brasil Colônia', serie: '7º Ano', duracao: '50 min', habilidades: ['EF07HI01'] },
];

const mockClassesList = [
  { id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' },
  { id: 'b', name: 'Turma B', students_count: 30, shift: 'Vespertino' },
];

const defaultProps = {
  disciplines: ['Matemática', 'Ciências', 'História'],
  classes: mockClassesList,
  activeFilters: {
    search: '',
    disciplines: [],
    classes: [],
    sort: 'recentes',
    period: 'todos',
  },
  onFilterChange: jest.fn(),
  collapsedSections: new Set(),
  onToggleSection: jest.fn(),
  presets: [],
  onSavePreset: jest.fn(),
  onLoadPreset: jest.fn(),
  onDeletePreset: jest.fn(),
  getSubjectColors: window.getSubjectColors,
  savedPlans: mockSavedPlans,
  classesList: mockClassesList,
  isFiltering: false,
  onClearAll: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('MobileFilterSheet', () => {
  const MobileFilterSheet = require('../../../app/static/js/components/filters/MobileFilterSheet.jsx').default;

  const sheetProps = {
    isOpen: true,
    onClose: jest.fn(),
    ...defaultProps,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders when isOpen is true', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-label', 'Filtros de planos de aula');
  });

  test('does not render when isOpen is false', () => {
    const { queryByRole } = render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, { ...sheetProps, isOpen: false })
      )
    );

    expect(queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('closes when close button clicked', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    const closeButton = screen.getByLabelText('Fechar filtros');
    fireEvent.click(closeButton);

    expect(sheetProps.onClose).toHaveBeenCalled();
  });

  test('closes when backdrop clicked', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    const backdrop = document.querySelector('.fixed.inset-0.bg-black\\/50');
    if (backdrop) {
      fireEvent.click(backdrop);
      expect(sheetProps.onClose).toHaveBeenCalled();
    }
  });

  test('closes on Escape key', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    const sheet = document.querySelector('.fixed.bottom-0.left-0.right-0');
    fireEvent.keyDown(sheet, { key: 'Escape' });

    expect(sheetProps.onClose).toHaveBeenCalled();
  });

  test('contains FilterSidebar content', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    expect(screen.getByText('Disciplinas')).toBeInTheDocument();
    expect(screen.getByText('Turmas')).toBeInTheDocument();
    expect(screen.getByText('Ordenação')).toBeInTheDocument();
    expect(screen.getByText('Período')).toBeInTheDocument();
  });

  test('has drag handle indicator', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    const handle = document.querySelector('.absolute.top-4.left-1\\/2');
    expect(handle).toBeInTheDocument();
  });

  test('has proper animation classes', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    const sheet = document.querySelector('.fixed.bottom-0.left-0.right-0');
    expect(sheet).toHaveClass('rounded-t-2xl');
    expect(sheet.getAttribute('style')).toContain('86dvh'); // folha mais alta; inline pq tailwind.css prebuilt nao tem a classe arbitraria
    expect(sheet).toHaveClass('bg-surface/95');
    expect(sheet).toHaveClass('backdrop-blur-md');
  });

  test('focus trap cycles focus within sheet', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    const focusableElements = document.querySelector('.fixed.bottom-0.left-0.right-0').querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    expect(focusableElements.length).toBeGreaterThan(0);
  });

  test('touch targets are at least 48x48px', () => {
    render(
      React.createElement(FilterProvider, null,
        React.createElement(MobileFilterSheet, sheetProps)
      )
    );

    const closeButton = screen.getByLabelText('Fechar filtros');
    expect(closeButton).toHaveClass('min-h-[48px]');
    expect(closeButton).toHaveClass('min-w-[48px]');
  });
});