import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import FilterChip from '../../../app/static/js/components/filters/FilterChip.jsx';

window.getSubjectColors = (disciplina) => {
  const d = (disciplina || '').toLowerCase();
  if (d.includes('matemática') || d.includes('matematica')) {
    return { border: 'border-l-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-700 dark:text-blue-300', icon: 'calculate' };
  }
  return { border: 'border-l-primary', bg: 'bg-accent', text: 'text-primary', icon: 'school' };
};

const defaultProps = {
  label: 'Matemática',
  selected: false,
  disabled: false,
  count: 5,
  icon: 'calculate',
  color: { border: 'border-blue-200', bg: 'bg-blue-50', text: 'text-blue-700', icon: 'calculate' },
  onClick: jest.fn(),
  type: 'checkbox',
};

function renderChip(props = {}) {
  return render(<FilterChip {...defaultProps} {...props} />);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('FilterChip', () => {
  describe('Rendering - Checkbox Type', () => {
    test('renders chip with label, icon, and count', () => {
      renderChip();
      expect(screen.getByText('Matemática')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
      const chip = screen.getByRole('checkbox');
      expect(chip).toBeInTheDocument();
      expect(chip).toHaveAttribute('aria-checked', 'false');
    });

    test('applies correct base classes: rounded-full, transition-all duration-200, h-11 min-h-[44px]', () => {
      renderChip();
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('rounded-full');
      expect(chip).toHaveClass('transition-all');
      expect(chip).toHaveClass('duration-200');
      expect(chip).toHaveClass('h-11');
      expect(chip).toHaveClass('min-h-[44px]');
    });

    test('renders with default state (unselected) using subject colors', () => {
      renderChip({ selected: false });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('bg-blue-50');
      expect(chip).toHaveClass('text-blue-700');
      expect(chip).toHaveClass('border-blue-200');
      expect(chip).toHaveClass('hover:shadow-sm');
      expect(chip).toHaveClass('hover:scale-[1.02]');
    });

    test('renders without subject colors when color prop not provided', () => {
      renderChip({ selected: false, color: {} });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('bg-transparent');
      expect(chip).toHaveClass('border');
      expect(chip).toHaveClass('border-border');
      expect(chip).toHaveClass('text-foreground');
    });

    test('renders with selected state', () => {
      renderChip({ selected: true });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('bg-primary');
      expect(chip).toHaveClass('text-primary-foreground');
      expect(chip).toHaveClass('border-primary');
      expect(chip).toHaveClass('shadow-xs');
      expect(chip).toHaveAttribute('aria-checked', 'true');
    });

    test('renders with disabled state', () => {
      renderChip({ disabled: true });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('opacity-50');
      expect(chip).toHaveClass('cursor-not-allowed');
      expect(chip).toHaveAttribute('aria-disabled', 'true');
    });

    test('renders count badge with correct styling when unselected', () => {
      renderChip({ selected: false, count: 3 });
      const countBadge = screen.getByText('3');
      expect(countBadge).toHaveClass('bg-background/70');
      expect(countBadge).toHaveClass('text-muted-foreground');
    });

    test('renders count badge with correct styling when selected', () => {
      renderChip({ selected: true, count: 3 });
      const countBadge = screen.getByText('3');
      expect(countBadge).toHaveClass('bg-primary-foreground/20');
      expect(countBadge).toHaveClass('text-primary-foreground');
    });

    test('does not render count badge when count is 0', () => {
      renderChip({ count: 0 });
      expect(screen.queryByText('0')).not.toBeInTheDocument();
    });

    test('renders icon when provided', () => {
      renderChip({ icon: 'calculate' });
      const icon = screen.getByText('calculate');
      expect(icon).toBeInTheDocument();
    });

    test('applies subject colors from color prop', () => {
      renderChip({ color: { bg: 'bg-blue-50', text: 'text-blue-700', icon: 'calculate' } });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('bg-blue-50');
      expect(chip).toHaveClass('text-blue-700');
    });
  });

  describe('Rendering - Radio Type', () => {
    test('renders as radio when type="radio"', () => {
      renderChip({ type: 'radio' });
      const chip = screen.getByRole('radio');
      expect(chip).toBeInTheDocument();
      expect(chip).toHaveAttribute('aria-checked', 'false');
    });

    test('radio type shows selected state correctly', () => {
      renderChip({ type: 'radio', selected: true });
      const chip = screen.getByRole('radio');
      expect(chip).toHaveAttribute('aria-checked', 'true');
      expect(chip).toHaveClass('bg-primary');
    });

    test('radio type unselected uses default transparent style', () => {
      renderChip({ type: 'radio', selected: false });
      const chip = screen.getByRole('radio');
      expect(chip).toHaveClass('bg-transparent');
      expect(chip).toHaveClass('border-border');
    });
  });

  describe('Accessibility', () => {
    test('has correct aria-label with label and count', () => {
      renderChip({ label: 'História', count: 10 });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveAttribute('aria-label', 'História, 10 planos');
    });

    test('aria-label includes "indisponível" when disabled', () => {
      renderChip({ disabled: true, label: 'Geografia', count: 5 });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveAttribute('aria-label', 'Geografia, 5 planos (indisponível)');
    });

    test('aria-label uses custom aria-label when provided', () => {
      renderChip({ 'aria-label': 'Custom label' });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveAttribute('aria-label', 'Custom label');
    });

    test('has focus styles: focus:ring-2 focus:ring-ring focus:ring-offset-2', () => {
      renderChip();
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('focus:ring-2');
      expect(chip).toHaveClass('focus:ring-ring');
      expect(chip).toHaveClass('focus:ring-offset-2');
    });

    test('has role="checkbox" for checkbox type', () => {
      renderChip({ type: 'checkbox' });
      expect(screen.getByRole('checkbox')).toBeInTheDocument();
    });

    test('has role="radio" for radio type', () => {
      renderChip({ type: 'radio' });
      expect(screen.getByRole('radio')).toBeInTheDocument();
    });
  });

  describe('Click Handlers', () => {
    test('calls onClick when clicked', () => {
      const handleClick = jest.fn();
      renderChip({ onClick: handleClick });
      const chip = screen.getByRole('checkbox');
      fireEvent.click(chip);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    test('does not call onClick when disabled', () => {
      const handleClick = jest.fn();
      renderChip({ onClick: handleClick, disabled: true });
      const chip = screen.getByRole('checkbox');
      fireEvent.click(chip);
      expect(handleClick).not.toHaveBeenCalled();
    });

    test('handles Enter key', () => {
      const handleClick = jest.fn();
      renderChip({ onClick: handleClick });
      const chip = screen.getByRole('checkbox');
      fireEvent.keyDown(chip, { key: 'Enter' });
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    test('handles Space key', () => {
      const handleClick = jest.fn();
      renderChip({ onClick: handleClick });
      const chip = screen.getByRole('checkbox');
      fireEvent.keyDown(chip, { key: ' ' });
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    test('does not handle keys when disabled', () => {
      const handleClick = jest.fn();
      renderChip({ onClick: handleClick, disabled: true });
      const chip = screen.getByRole('checkbox');
      fireEvent.keyDown(chip, { key: 'Enter' });
      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe('Hover States', () => {
    test('has hover classes for unselected checkbox with subject colors', () => {
      renderChip({ selected: false });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('hover:shadow-sm');
      expect(chip).toHaveClass('hover:scale-[1.02]');
    });

    test('has hover classes for unselected checkbox without subject colors', () => {
      renderChip({ selected: false, color: {} });
      const chip = screen.getByRole('checkbox');
      expect(chip).toHaveClass('hover:bg-muted');
      expect(chip).toHaveClass('hover:shadow-sm');
      expect(chip).toHaveClass('hover:scale-[1.02]');
    });

    test('selected state does not have hover scale', () => {
      renderChip({ selected: true });
      const chip = screen.getByRole('checkbox');
      expect(chip).not.toHaveClass('hover:scale-[1.02]');
    });
  });
});