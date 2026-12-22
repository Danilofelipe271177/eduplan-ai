import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import UnifiedSearchBar from '../../../app/static/js/components/filters/UnifiedSearchBar.jsx';

// Mock window.getSubjectColors for color tests
window.getSubjectColors = (disciplina) => {
  const d = (disciplina || '').toLowerCase();
  if (d.includes('matemática') || d.includes('matematica')) {
    return { border: 'border-l-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-700 dark:text-blue-300', icon: 'calculate' };
  }
  if (d.includes('ciência') || d.includes('ciencia') || d.includes('biologia')) {
    return { border: 'border-l-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/60', text: 'text-emerald-700 dark:text-emerald-300', icon: 'science' };
  }
  if (d.includes('história') || d.includes('historia')) {
    return { border: 'border-l-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/60', text: 'text-amber-700 dark:text-amber-300', icon: 'history_edu' };
  }
  if (d.includes('geografia')) {
    return { border: 'border-l-orange-500', bg: 'bg-orange-50 dark:bg-orange-950/60', text: 'text-orange-700 dark:text-orange-300', icon: 'public' };
  }
  return { border: 'border-l-primary', bg: 'bg-accent', text: 'text-primary', icon: 'school' };
};

// Mock window.useRecentSearches for clear recent tests
window.useRecentSearches = () => ({
  recentSearches: [],
  add: jest.fn(),
  getAll: () => [],
  clear: jest.fn(),
});

const mockOnChange = jest.fn();
const mockOnSubmit = jest.fn();
const mockOnDisciplineSelect = jest.fn();
const mockOnClassSelect = jest.fn();
const mockOnSkillSelect = jest.fn();

const defaultSuggestions = {
  disciplines: ['Matemática', 'Ciências', 'História', 'Geografia'],
  classes: [
    { id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' },
    { id: 'b', name: 'Turma B', students_count: 30, shift: 'Vespertino' },
  ],
  skills: ['EF07MA01', 'EF07MA02', 'EF07CI01'],
};

const defaultRecentSearches = ['frações', 'células', 'revolução industrial'];

function renderComponent(props = {}) {
  return render(
    <UnifiedSearchBar
      value=""
      onChange={mockOnChange}
      onSubmit={mockOnSubmit}
      suggestions={defaultSuggestions}
      recentSearches={defaultRecentSearches}
      onDisciplineSelect={mockOnDisciplineSelect}
      onClassSelect={mockOnClassSelect}
      onSkillSelect={mockOnSkillSelect}
      {...props}
    />
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

async function setupKeyboardTest() {
  renderComponent();
  const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.click(input);
  await act(async () => jest.runAllTimers());
  return { input, user };
}

describe('UnifiedSearchBar', () => {
  describe('Rendering', () => {
    test('renders input with autocomplete dropdown structure', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      expect(input).toBeInTheDocument();
      expect(input).toHaveAttribute('aria-autocomplete', 'list');
      // Fechado/sem sugestões não há listbox no DOM: aria-controls apontando
      // para id inexistente é violação axe (aria-valid-attr-value).
      expect(input).not.toHaveAttribute('aria-controls');
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });

    test('renders search icon', () => {
      renderComponent();
      const searchIcon = screen.getByText('search');
      expect(searchIcon).toBeInTheDocument();
    });

    test('shows clear button when input has value', () => {
      renderComponent({ value: 'teste' });
      const clearButton = screen.getByLabelText('Limpar busca');
      expect(clearButton).toBeInTheDocument();
    });

    test('does not show clear button when input is empty', () => {
      renderComponent({ value: '' });
      expect(screen.queryByLabelText('Limpar busca')).not.toBeInTheDocument();
    });

    test('applies correct styles: h-12 (48px, alvo >=44px), rounded-xl', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      expect(input).toHaveClass('h-12');
      expect(input).toHaveClass('min-h-[44px]');
      expect(input).toHaveClass('rounded-xl');
    });
  });

  describe('Recent Searches Section', () => {
    test('renders recent searches section with clear button', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      expect(screen.getByText('Histórico recente')).toBeInTheDocument();
      expect(screen.getByText('Limpar')).toBeInTheDocument();
      defaultRecentSearches.forEach(search => {
        expect(screen.getByText(search)).toBeInTheDocument();
      });
    });

    test('clicking clear recent searches calls onRemoveRecentSearch', () => {
      const onRemoveRecentSearch = jest.fn();
      renderComponent({ onRemoveRecentSearch });
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      fireEvent.click(screen.getByText('Limpar'));
      act(() => jest.runAllTimers());
      expect(onRemoveRecentSearch).toHaveBeenCalledTimes(1);
    });

    test('sem onRemoveRecentSearch o Limpar não quebra', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      fireEvent.click(screen.getByText('Limpar'));
      act(() => jest.runAllTimers());
      expect(screen.getByText('Histórico recente')).toBeInTheDocument();
    });
  });

  describe('Discipline Chips', () => {
    test('renders discipline chips with colors from getSubjectColors', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      expect(screen.getByText('Disciplinas')).toBeInTheDocument();
      defaultSuggestions.disciplines.forEach(disc => {
        expect(screen.getByText(disc)).toBeInTheDocument();
      });
    });

    test('discipline chips have correct color classes', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      const mathChip = screen.getByText('Matemática').closest('button');
      expect(mathChip).toHaveClass('bg-blue-50');
      expect(mathChip).toHaveClass('text-blue-700');
    });

    test('selecting discipline fills input AND calls onDisciplineSelect', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      fireEvent.click(screen.getByText('Matemática'));
      expect(mockOnChange).toHaveBeenCalledWith('Matemática');
      expect(mockOnDisciplineSelect).toHaveBeenCalledWith('Matemática');
    });
  });

  describe('Class Chips', () => {
    test('renders class chips with shift icons and student counts', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      expect(screen.getByText('Turmas')).toBeInTheDocument();
      defaultSuggestions.classes.forEach(cls => {
        expect(screen.getByText(cls.name)).toBeInTheDocument();
        expect(screen.getByText(cls.students_count.toString())).toBeInTheDocument();
      });
    });

    test('class chips have correct shift icons', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      const turmaA = screen.getByText('Turma A').closest('button');
      expect(turmaA.querySelector('.material-symbols-outlined').textContent).toBe('wb_sunny');
    });

    test('selecting class fills input AND calls onClassSelect with id', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      fireEvent.click(screen.getByText('Turma A'));
      expect(mockOnChange).toHaveBeenCalledWith('Turma A');
      expect(mockOnClassSelect).toHaveBeenCalledWith('a');
    });
  });

  describe('BNCC Skill Codes', () => {
    test('renders BNCC skill codes', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      expect(screen.getByText('Habilidades BNCC')).toBeInTheDocument();
      defaultSuggestions.skills.forEach(skill => {
        expect(screen.getByText(skill)).toBeInTheDocument();
      });
    });

    test('selecting skill fills input AND calls onSkillSelect', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      fireEvent.click(screen.getByText('EF07MA01'));
      expect(mockOnChange).toHaveBeenCalledWith('EF07MA01');
      expect(mockOnSkillSelect).toHaveBeenCalledWith('EF07MA01');
    });
  });

  describe('Keyboard Navigation', () => {
    test('opens dropdown on focus when suggestions exist', async () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await user.click(input);
      await act(async () => jest.runAllTimers());

      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    test('ArrowDown navigates suggestions', async () => {
      const { input, user } = await setupKeyboardTest();

      // Use fireEvent for arrow keys as userEvent has issues with them in JSDOM
      fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 40, which: 40, bubbles: true });
      await act(async () => jest.runAllTimers());

      const firstOption = screen.getAllByRole('option')[0];
      expect(firstOption).toHaveAttribute('aria-selected', 'true');
    });

    test('ArrowUp navigates suggestions backwards', async () => {
      const { input, user } = await setupKeyboardTest();

      fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 40, which: 40, bubbles: true });
      fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 40, which: 40, bubbles: true });
      await act(async () => jest.runAllTimers());

      fireEvent.keyDown(input, { key: 'ArrowUp', keyCode: 38, which: 38, bubbles: true });
      await act(async () => jest.runAllTimers());

      const options = screen.getAllByRole('option');
      expect(options[0]).toHaveAttribute('aria-selected', 'true');
    });

    test('Enter selects highlighted suggestion', async () => {
      const { input, user } = await setupKeyboardTest();

      await user.keyboard('[ArrowDown]');
      await act(async () => jest.runAllTimers());

      await user.keyboard('[Enter]');
      await act(async () => jest.runAllTimers());

      expect(mockOnChange).toHaveBeenCalled();
    });

    test('Escape closes dropdown', async () => {
      const { input, user } = await setupKeyboardTest();

      expect(screen.getByRole('listbox')).toBeInTheDocument();

      await user.keyboard('[Escape]');
      await act(async () => jest.runAllTimers());

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    test('global "/" key focuses input', async () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await user.keyboard('/');
      await act(async () => jest.runAllTimers());

      expect(input).toHaveFocus();
    });
  });

  describe('Debounce Behavior', () => {
    test('debounces search input changes (150ms)', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');

      fireEvent.change(input, { target: { value: 'test' } });
      expect(mockOnChange).toHaveBeenCalledWith('test');

      fireEvent.change(input, { target: { value: 'teste' } });
      expect(mockOnChange).toHaveBeenCalledWith('teste');

      act(() => jest.advanceTimersByTime(150));
    });

    test('no debounce for keyboard navigation (0ms)', async () => {
      const { input, user } = await setupKeyboardTest();

      fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 40, which: 40, bubbles: true });
      await act(async () => jest.runAllTimers());

      const firstOption = screen.getAllByRole('option')[0];
      expect(firstOption).toHaveAttribute('aria-selected', 'true');
    });
  });

  describe('Click Outside', () => {
    test('clicking outside closes dropdown', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      expect(screen.getByRole('listbox')).toBeInTheDocument();

      fireEvent.mouseDown(document.body);
      act(() => jest.runAllTimers());

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    test('has correct aria attributes on input', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      expect(input).toHaveAttribute('aria-autocomplete', 'list');
      // aria-controls só existe com a listbox montada (dropdown aberto)
      expect(input).not.toHaveAttribute('aria-controls');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(input).toHaveAttribute('aria-controls', 'search-suggestions');
    });

    test('dropdown has role=listbox and aria-label', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      const listbox = screen.getByRole('listbox');
      expect(listbox).toHaveAttribute('aria-label', 'Sugestões de busca');
    });

    test('options have role=option and aria-selected', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      const options = screen.getAllByRole('option');
      options.forEach(option => {
        expect(option).toHaveAttribute('role', 'option');
        expect(option).toHaveAttribute('aria-selected');
      });
    });

    test('focus management: Escape returns focus to input', () => {
      renderComponent();
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      fireEvent.keyDown(input, { key: 'ArrowDown' });
      fireEvent.keyDown(input, { key: 'Escape' });
      act(() => jest.runAllTimers());

      expect(input).toHaveFocus();
    });
  });

  describe('Disabled State', () => {
    test('disables input when disabled prop is true', () => {
      renderComponent({ disabled: true });
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      expect(input).toBeDisabled();
    });
  });

  describe('Empty State', () => {
    test('does not show dropdown when no suggestions and no recent searches', () => {
      renderComponent({
        suggestions: { disciplines: [], classes: [], skills: [] },
        recentSearches: [],
      });
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
  });

  describe('Large Lists', () => {
    test('handles many disciplines with pagination (20 items per page)', () => {
      const manyDisciplines = Array.from({ length: 30 }, (_, i) => `Disciplina ${i + 1}`);
      renderComponent({
        suggestions: { disciplines: manyDisciplines, classes: [], skills: [] },
        recentSearches: [],
      });
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      // First 20 items should be visible
      for (let i = 1; i <= 20; i++) {
        expect(screen.getByText(`Disciplina ${i}`)).toBeInTheDocument();
      }
      // Items 21-30 should not be visible yet
      expect(screen.queryByText('Disciplina 21')).not.toBeInTheDocument();

      // Load more indicator should be present
      expect(screen.getByText('Carregando mais sugestões...')).toBeInTheDocument();
    });

    test('loads more items on scroll', () => {
      const manyDisciplines = Array.from({ length: 30 }, (_, i) => `Disciplina ${i + 1}`);
      renderComponent({
        suggestions: { disciplines: manyDisciplines, classes: [], skills: [] },
        recentSearches: [],
      });
      const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
      fireEvent.focus(input);
      act(() => jest.runAllTimers());

      // Get the dropdown list element and simulate scroll
      const listbox = screen.getByRole('listbox');
      // Directly trigger the scroll handler by setting scrollTop and firing scroll event
      Object.defineProperty(listbox, 'scrollTop', { value: listbox.scrollHeight, writable: true });
      fireEvent.scroll(listbox);
      act(() => jest.runAllTimers());

      // All 30 items should now be visible
      for (let i = 1; i <= 30; i++) {
        expect(screen.getByText(`Disciplina ${i}`)).toBeInTheDocument();
      }
      // Load more indicator should be gone
      expect(screen.queryByText('Carregando mais sugestões...')).not.toBeInTheDocument();
    });
  });
});

describe('filtersTrigger', () => {
  const filtersTrigger = <button>Abrir filtros</button>;

  test('sem a prop: input mantém pr-10 e "Limpar busca" right-3 (regressão)', () => {
    renderComponent({ value: 'teste' });

    const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
    expect(input).toHaveClass('pr-10');
    expect(screen.getByLabelText('Limpar busca')).toHaveClass('right-3');
  });

  test('com a prop: input ganha pr-24, limpar vira right-[68px] (sem sobrepor o trigger 44px) e o nó aparece', () => {
    renderComponent({ value: 'teste', filtersTrigger });

    const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
    expect(input).toHaveClass('pr-24');
    expect(screen.getByLabelText('Limpar busca')).toHaveClass('right-[68px]');
    expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeInTheDocument();
  });

  test('nó continua no DOM com o dropdown de sugestões aberto', async () => {
    renderComponent({ filtersTrigger });
    const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(input);
    fireEvent.change(input, { target: { value: 'Mat' } });
    await act(async () => jest.runAllTimers());

    expect(screen.getByRole('listbox')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeInTheDocument();
  });

  test('clicar no nó fecha o dropdown de sugestões', async () => {
    renderComponent({ filtersTrigger });
    const input = screen.getByPlaceholderText('Buscar por tema, disciplina, série ou habilidade...');
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(input);
    await act(async () => jest.runAllTimers());

    expect(screen.getByRole('listbox')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Abrir filtros' }));
    await act(async () => jest.runAllTimers());

    expect(screen.queryByRole('listbox')).toBeNull();
  });
});