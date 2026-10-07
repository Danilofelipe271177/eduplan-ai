import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';
import ActiveFiltersBar from '../../../app/static/js/components/filters/ActiveFiltersBar';
import React from 'react';

const mockOnRemoveFilter = jest.fn();
const mockOnClearAll = jest.fn();

const defaultProps = {
  filters: {
    search: '',
    disciplines: [],
    classes: [],
    sort: 'recentes',
    period: 'todos',
  },
  onRemoveFilter: mockOnRemoveFilter,
  onClearAll: mockOnClearAll,
  totalResults: 10,
  totalPlans: 25,
};

beforeEach(() => {
  jest.clearAllMocks();
  cleanup();
});

describe('ActiveFiltersBar', () => {
  test('renders null when no active filters', () => {
    render(<ActiveFiltersBar {...defaultProps} />);
    expect(screen.queryByRole('region', { name: /filtros ativos/i })).not.toBeInTheDocument();
  });

  test('renders search pill with correct label and aria-label', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'matemática' }} />);
    const pill = screen.getByRole('button', { name: /remover filtro busca: matemática/i });
    expect(pill).toBeInTheDocument();
    expect(pill).toHaveTextContent('Busca: "matemática"');
    expect(pill).toHaveAttribute('aria-label', 'Remover filtro Busca: matemática');
  });

  test('renders discipline pills for each selected discipline (multi)', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, disciplines: ['Matemática', 'Português'] }} />);
    const mathPill = screen.getByRole('button', { name: /remover filtro disciplina: matemática/i });
    const portPill = screen.getByRole('button', { name: /remover filtro disciplina: português/i });
    expect(mathPill).toBeInTheDocument();
    expect(portPill).toBeInTheDocument();
    expect(mathPill).toHaveTextContent('Disciplina: Matemática');
    expect(portPill).toHaveTextContent('Disciplina: Português');
  });

  test('renders class pills for each selected class (multi)', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, classes: ['Turma A', 'Turma B'] }} />);
    const classAPill = screen.getByRole('button', { name: /remover filtro turma: turma a/i });
    const classBPill = screen.getByRole('button', { name: /remover filtro turma: turma b/i });
    expect(classAPill).toBeInTheDocument();
    expect(classBPill).toBeInTheDocument();
    expect(classAPill).toHaveTextContent('Turma: Turma A');
    expect(classBPill).toHaveTextContent('Turma: Turma B');
  });

  test('renders sort pill with label only (no value)', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, sort: 'az' }} />);
    const pill = screen.getByRole('button', { name: /remover filtro ordenação: a-z/i });
    expect(pill).toBeInTheDocument();
    expect(pill).toHaveTextContent('Ordenação: A-Z');
  });

  test('renders period pill with label only (no value)', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, period: '30d' }} />);
    const pill = screen.getByRole('button', { name: /remover filtro período: últimos 30 dias/i });
    expect(pill).toBeInTheDocument();
    expect(pill).toHaveTextContent('Período: Últimos 30 dias');
  });

  test('shows clear all button when more than 1 filter active', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste', sort: 'az' }} />);
    const clearBtn = screen.getByRole('button', { name: /limpar todos os filtros/i });
    expect(clearBtn).toBeInTheDocument();
  });

  test('shows clear all button when only 1 filter active', () => {
    // Task 10 reconciliacao: o E2E de preset (fluxo 3) usa
    // 'Limpar todos os filtros' com um unico filtro ativo, entao o botao
    // passou a aparecer sempre que houver qualquer filtro ativo.
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste' }} />);
    expect(screen.getByRole('button', { name: /limpar todos os filtros/i })).toBeInTheDocument();
  });

  test('click on remove button calls onRemoveFilter with correct key and value', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste', disciplines: ['Matemática'] }} />);
    const searchPill = screen.getByRole('button', { name: /remover filtro busca: teste/i });
    fireEvent.click(searchPill);
    expect(mockOnRemoveFilter).toHaveBeenCalledWith('search', 'teste');

    const discPill = screen.getByRole('button', { name: /remover filtro disciplina: matemática/i });
    fireEvent.click(discPill);
    expect(mockOnRemoveFilter).toHaveBeenCalledWith('disciplines', 'Matemática');
  });

  test('click on clear all button calls onClearAll', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste', sort: 'az' }} />);
    const clearBtn = screen.getByRole('button', { name: /limpar todos os filtros/i });
    fireEvent.click(clearBtn);
    expect(mockOnClearAll).toHaveBeenCalledTimes(1);
  });

  test('results count has aria-live="polite"', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste' }} />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveAttribute('aria-atomic', 'true');
    expect(status).toHaveTextContent('Exibindo 10 de 25');
  });

  test('renders responsive layout with flex-wrap on mobile', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste', disciplines: ['Matemática'], classes: ['Turma A'] }} />);
    const region = screen.getByRole('region', { name: /filtros ativos/i });
    expect(region).toHaveClass('flex-wrap');
  });

  test('pills have correct visual design classes', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste' }} />);
    const pill = screen.getByRole('button', { name: /remover filtro busca: teste/i });
    expect(pill).toHaveClass('bg-[var(--primary-container,#CCFBF1)]');
    expect(pill).toHaveClass('text-[var(--on-primary-container,#0B3B33)]');
    expect(pill).toHaveClass('rounded-full');
    expect(pill).toHaveClass('h-11');
    expect(pill).toHaveClass('min-h-[48px]');
    expect(pill).toHaveClass('md:min-h-[44px]');
  });

  test('clear all button has clear_all icon', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste', sort: 'az' }} />);
    const clearBtn = screen.getByRole('button', { name: /limpar todos os filtros/i });
    expect(clearBtn).toHaveTextContent('clear_all');
  });

  test('pills use close icon for remove', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, search: 'teste' }} />);
    const pill = screen.getByRole('button', { name: /remover filtro busca: teste/i });
    expect(pill).toHaveTextContent('close');
  });

  test('handles custom period label correctly', () => {
    render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, period: 'custom' }} />);
    const pill = screen.getByRole('button', { name: /remover filtro período: personalizado/i });
    expect(pill).toHaveTextContent('Período: Personalizado');
  });

  test('handles all sort options correctly', () => {
    Object.entries({
      recentes: 'Recentes',
      antigos: 'Antigos',
      az: 'A-Z',
      za: 'Z-A',
      disciplina: 'Por disciplina',
      serie: 'Por série',
    }).forEach(([key, label]) => {
      if (key !== 'recentes') {
        const { container } = render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, sort: key }} />);
        const pill = screen.getByRole('button', { name: new RegExp(`remover filtro ordenação: ${label}`, 'i') });
        expect(pill).toHaveTextContent(`Ordenação: ${label}`);
        cleanup();
      }
    });
  });

  test('handles all period options correctly', () => {
    Object.entries({
      todos: 'Todos',
      hoje: 'Hoje',
      '7d': 'Últimos 7 dias',
      '30d': 'Últimos 30 dias',
      mes: 'Este mês',
      custom: 'Personalizado',
    }).forEach(([key, label]) => {
      if (key !== 'todos') {
        const { container } = render(<ActiveFiltersBar {...defaultProps} filters={{ ...defaultProps.filters, period: key }} />);
        const pill = screen.getByRole('button', { name: new RegExp(`remover filtro período: ${label}`, 'i') });
        expect(pill).toHaveTextContent(`Período: ${label}`);
        cleanup();
      }
    });
  });
});