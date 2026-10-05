import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import FilterSidebar from '../../../app/static/js/components/filters/FilterSidebar.jsx';
import FilterSection from '../../../app/static/js/components/filters/FilterSection.jsx';
import FilterChip from '../../../app/static/js/components/filters/FilterChip.jsx';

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

function renderSidebar(props = {}) {
  return render(<FilterSidebar {...defaultProps} {...props} />);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('FilterSidebar', () => {
  describe('Rendering - Structure', () => {
    test('renders sidebar with fixed width 280px', () => {
      renderSidebar();
      const sidebar = screen.getByRole('complementary');
      expect(sidebar).toHaveClass('w-[280px]');
      expect(sidebar).toHaveClass('w-[17.5rem]');
    });

    test('has border-r and overflow-y-auto', () => {
      renderSidebar();
      const sidebar = screen.getByRole('complementary');
      expect(sidebar).toHaveClass('border-r');
      expect(sidebar).toHaveClass('overflow-y-auto');
    });

    test('has aria-label "Filtros de planos de aula"', () => {
      renderSidebar();
      const sidebar = screen.getByRole('complementary');
      expect(sidebar).toHaveAttribute('aria-label', 'Filtros de planos de aula');
    });

    test('renders all 4 main sections: Disciplinas, Turmas, Ordenação, Período', () => {
      renderSidebar();
      expect(screen.getByText('Disciplinas')).toBeInTheDocument();
      expect(screen.getByText('Turmas')).toBeInTheDocument();
      expect(screen.getByText('Ordenação')).toBeInTheDocument();
      expect(screen.getByText('Período')).toBeInTheDocument();
    });

    test('each section is a FilterSection component', () => {
      renderSidebar();
      const sections = screen.getAllByRole('region');
      expect(sections.length).toBe(4);
    });
  });

  describe('Disciplinas Section', () => {
    test('renders "Todas" chip with total count', () => {
      renderSidebar();
      const todasChip = screen.getByRole('checkbox', { name: /disciplina todas/i });
      expect(todasChip).toBeInTheDocument();
      const countBadge = todasChip.querySelector('[aria-live="polite"]');
      expect(countBadge).toHaveTextContent('4');
    });

    test('renders discipline chips with subject colors', () => {
      renderSidebar();
      const mathChip = screen.getByText('Matemática').closest('button');
      expect(mathChip).toHaveClass('bg-blue-50');
      expect(mathChip).toHaveClass('text-blue-700');
    });

    test('discipline chips show correct counts', () => {
      renderSidebar();
      expect(screen.getByText('Matemática').closest('button')).toContainHTML('2');
      expect(screen.getByText('Ciências').closest('button')).toContainHTML('1');
      expect(screen.getByText('História').closest('button')).toContainHTML('1');
    });

    test('discipline chips have checkbox role', () => {
      renderSidebar();
      expect(screen.getByRole('checkbox', { name: /matemática/i })).toBeInTheDocument();
    });

    test('clicking discipline chip calls onFilterChange with updated disciplines', () => {
      renderSidebar();
      fireEvent.click(screen.getByRole('checkbox', { name: /matemática/i }));
      expect(defaultProps.onFilterChange).toHaveBeenCalledWith({ disciplines: ['Matemática'] });
    });

    test('clicking selected discipline chip removes it', () => {
      renderSidebar({
        activeFilters: { ...defaultProps.activeFilters, disciplines: ['Matemática'] },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /matemática/i }));
      expect(defaultProps.onFilterChange).toHaveBeenCalledWith({ disciplines: [] });
    });

    test('clicking "Todas" in Disciplinas clears all disciplines', () => {
      renderSidebar({
        activeFilters: { ...defaultProps.activeFilters, disciplines: ['Matemática'] },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /disciplina todas/i }));
      expect(defaultProps.onFilterChange).toHaveBeenCalledWith({ disciplines: [] });
    });
  });

  describe('Turmas Section', () => {
    test('renders "Todas" chip for classes', () => {
      renderSidebar();
      const todasChip = screen.getByRole('checkbox', { name: /turma todas/i });
      expect(todasChip).toBeInTheDocument();
    });

    test('renders class chips with shift icons and plan counts', () => {
      renderSidebar();
      const turmaA = screen.getByRole('checkbox', { name: /turma a/i });
      const icon = turmaA.querySelector('.material-symbols-outlined');
      expect(icon.textContent).toBe('wb_sunny');
      // Plan count is in the count badge (3 plans in Turma A)
      const countBadge = turmaA.querySelector('[aria-live="polite"]');
      expect(countBadge).toHaveTextContent('3');
    });

    test('class chips have checkbox role', () => {
      renderSidebar();
      expect(screen.getByRole('checkbox', { name: /turma a/i })).toBeInTheDocument();
    });

    test('clicking class chip calls onFilterChange with updated classes', () => {
      renderSidebar();
      fireEvent.click(screen.getByRole('checkbox', { name: /turma a/i }));
      expect(defaultProps.onFilterChange).toHaveBeenCalledWith({ classes: ['a'] });
    });

    test('class section hidden when classesList is empty', () => {
      renderSidebar({ classesList: [] });
      expect(screen.queryByText('Turmas')).not.toBeInTheDocument();
    });
  });

  describe('Ordenação Section', () => {
    test('renders all 6 sort options', () => {
      renderSidebar();
      expect(screen.getByText('Recentes')).toBeInTheDocument();
      expect(screen.getByText('Antigos')).toBeInTheDocument();
      expect(screen.getByText('A-Z')).toBeInTheDocument();
      expect(screen.getByText('Z-A')).toBeInTheDocument();
      expect(screen.getByText('Por disciplina')).toBeInTheDocument();
      expect(screen.getByText('Por série')).toBeInTheDocument();
    });

    test('sort chips have radio role', () => {
      renderSidebar();
      expect(screen.getByRole('radio', { name: /recentes/i })).toBeInTheDocument();
    });

    test('clicking sort chip calls onFilterChange with sort key', () => {
      renderSidebar();
      fireEvent.click(screen.getByRole('radio', { name: /a-z/i }));
      expect(defaultProps.onFilterChange).toHaveBeenCalledWith({ sort: 'az' });
    });

    test('selected sort chip shows selected state', () => {
      renderSidebar({ activeFilters: { ...defaultProps.activeFilters, sort: 'az' } });
      const azChip = screen.getByRole('radio', { name: /a-z/i });
      expect(azChip).toHaveAttribute('aria-checked', 'true');
      expect(azChip).toHaveClass('bg-primary');
    });
  });

  describe('Período Section', () => {
    test('renders all 6 period options including Custom', () => {
      renderSidebar();
      expect(screen.getByText('Todos')).toBeInTheDocument();
      expect(screen.getByText('Hoje')).toBeInTheDocument();
      expect(screen.getByText('Últimos 7 dias')).toBeInTheDocument();
      expect(screen.getByText('Últimos 30 dias')).toBeInTheDocument();
      expect(screen.getByText('Este mês')).toBeInTheDocument();
      expect(screen.getByText('Personalizado')).toBeInTheDocument();
    });

    test('period chips have radio role', () => {
      renderSidebar();
      expect(screen.getByRole('radio', { name: /todos/i })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: /personalizado/i })).toBeInTheDocument();
    });

    test('clicking period chip calls onFilterChange with period key', () => {
      renderSidebar();
      fireEvent.click(screen.getByRole('radio', { name: /últimos 7 dias/i }));
      expect(defaultProps.onFilterChange).toHaveBeenCalledWith({ period: '7d', periodStart: undefined, periodEnd: undefined });
    });

    test('clicking custom period chip calls onFilterChange with custom period', () => {
      renderSidebar();
      fireEvent.click(screen.getByRole('radio', { name: /personalizado/i }));
      expect(defaultProps.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ period: 'custom' }));
    });

    test('selected period chip shows selected state', () => {
      renderSidebar({ activeFilters: { ...defaultProps.activeFilters, period: '7d' } });
      const periodChip = screen.getByRole('radio', { name: /últimos 7 dias/i });
      expect(periodChip).toHaveAttribute('aria-checked', 'true');
    });

    test('shows date pickers when custom period is selected', () => {
      renderSidebar({ activeFilters: { ...defaultProps.activeFilters, period: 'custom' } });
      expect(screen.getByLabelText('Data inicial do período personalizado')).toBeInTheDocument();
      expect(screen.getByLabelText('Data final do período personalizado')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /aplicar/i })).toBeInTheDocument();
    });
  });

  describe('Dynamic Counters', () => {
    test('discipline counts update based on savedPlans', () => {
      renderSidebar();
      expect(screen.getByText('Matemática').closest('button')).toContainHTML('2');
      expect(screen.getByText('Ciências').closest('button')).toContainHTML('1');
    });

    test('class counts update based on savedPlans', () => {
      renderSidebar();
      const turmaA = screen.getByRole('checkbox', { name: /turma a/i });
      const turmaB = screen.getByRole('checkbox', { name: /turma b/i });
      expect(turmaA.textContent).toContain('3'); // 3 plans in Turma A
      expect(turmaB.textContent).toContain('1'); // 1 plan in Turma B
    });

    test('sort counts are calculated', () => {
      renderSidebar();
      // All sort options should show the same count (4 total plans)
      const recentesChip = screen.getByRole('radio', { name: /recentes/i });
      expect(recentesChip).toContainHTML('4');
    });

    test('period counts are calculated', () => {
      renderSidebar();
      const todosChip = screen.getByRole('radio', { name: /todos/i });
      expect(todosChip).toContainHTML('4');
    });
  });

  describe('Accordion Behavior', () => {
    test('sections can be collapsed/expanded via onToggleSection', () => {
      renderSidebar();
      const disciplinasHeader = screen.getByRole('button', { name: /disciplinas/i });
      expect(disciplinasHeader).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(disciplinasHeader);
      expect(defaultProps.onToggleSection).toHaveBeenCalledWith('disciplinas');
    });

    test('collapsed sections hide content', () => {
      const collapsedSections = new Set(['disciplinas']);
      renderSidebar({ collapsedSections });
      const panel = document.getElementById('filter-section-panel-disciplinas');
      expect(panel).toHaveAttribute('hidden');
    });
  });

  describe('Presets Section', () => {
    test('renders presets section when presets exist', () => {
      const presets = [
        { id: '1', name: 'Matemática 7º Ano', createdAt: '2024-01-15T10:00:00Z', shortcut: 1, filters: {} },
      ];
      renderSidebar({ presets });
      expect(screen.getByText('Predefinições')).toBeInTheDocument();
      expect(screen.getByText('Matemática 7º Ano')).toBeInTheDocument();
      // shortcut is in a specific styled span
      const shortcutSpan = screen.getByText('1', { selector: '.inline-flex.items-center.justify-center.w-5.h-5.rounded' });
      expect(shortcutSpan).toBeInTheDocument();
    });

    test('preset load button calls onLoadPreset', () => {
      const presets = [
        { id: '1', name: 'Test Preset', createdAt: '2024-01-15T10:00:00Z', filters: {} },
      ];
      renderSidebar({ presets });
      const loadBtn = screen.getByLabelText(/carregar predefinição test preset/i);
      fireEvent.click(loadBtn);
      expect(defaultProps.onLoadPreset).toHaveBeenCalledWith(presets[0]);
    });

    test('preset delete button calls onDeletePreset', () => {
      const presets = [
        { id: '1', name: 'Test Preset', createdAt: '2024-01-15T10:00:00Z', filters: {} },
      ];
      renderSidebar({ presets });
      const deleteBtn = screen.getByLabelText(/excluir predefinição test preset/i);
      fireEvent.click(deleteBtn);
      expect(defaultProps.onDeletePreset).toHaveBeenCalledWith('1');
    });

    test('presets section hidden when no presets', () => {
      renderSidebar({ presets: [] });
      expect(screen.queryByText('Predefinições')).not.toBeInTheDocument();
    });
  });

  describe('Clear All Filters', () => {
    test('shows clear all button when filtering', () => {
      renderSidebar({ isFiltering: true });
      expect(screen.getByText('Limpar todos os filtros')).toBeInTheDocument();
    });

    test('hides clear all button when not filtering', () => {
      renderSidebar({ isFiltering: false });
      expect(screen.queryByText('Limpar todos os filtros')).not.toBeInTheDocument();
    });

    test('clicking clear all calls onClearAll', () => {
      renderSidebar({ isFiltering: true });
      fireEvent.click(screen.getByText('Limpar todos os filtros'));
      expect(defaultProps.onClearAll).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    test('disciplinas section has correct aria attributes', () => {
      renderSidebar();
      const header = screen.getByRole('button', { name: /disciplinas/i });
      expect(header).toHaveAttribute('aria-expanded', 'true');
      expect(header).toHaveAttribute('aria-controls', 'filter-section-panel-disciplinas');
    });

    test('chips have proper aria-labels with counts', () => {
      renderSidebar();
      const mathChip = screen.getByRole('checkbox', { name: /matemática, 2 planos/i });
      expect(mathChip).toBeInTheDocument();
    });

    test('radio groups have proper role', () => {
      renderSidebar();
      const sortGroup = screen.getByRole('radiogroup', { name: /ordenar planos/i });
      const periodGroup = screen.getByRole('radiogroup', { name: /filtrar por período/i });
      expect(sortGroup).toBeInTheDocument();
      expect(periodGroup).toBeInTheDocument();
    });

    test('checkbox groups have proper role', () => {
      renderSidebar();
      const discGroup = screen.getByRole('group', { name: /filtrar por disciplina/i });
      const classGroup = screen.getByRole('group', { name: /filtrar por turma/i });
      expect(discGroup).toBeInTheDocument();
      expect(classGroup).toBeInTheDocument();
    });
  });
});

describe('variant', () => {
  test('panel: root é div sem role complementary, aria-label, w-[280px] ou border-r', () => {
    const { container } = renderSidebar({ variant: 'panel' });
    const root = container.firstChild;
    expect(root.tagName).toBe('DIV');
    expect(root).toHaveClass('w-full');
    expect(root).not.toHaveClass('w-[280px]');
    expect(root).not.toHaveClass('border-r');
    expect(root).not.toHaveAttribute('role');
    expect(root).not.toHaveAttribute('aria-label');
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getByRole('group', { name: 'Filtrar por disciplina' })).toBeInTheDocument();
  });

  test('default (sem variant) continua aside complementary com aria-label', () => {
    const { container } = renderSidebar();
    expect(container.firstChild.tagName).toBe('ASIDE');
    expect(screen.getByRole('complementary')).toHaveAttribute(
      'aria-label', 'Filtros de planos de aula'
    );
    expect(container.firstChild).toHaveClass('w-[280px]');
  });
});
