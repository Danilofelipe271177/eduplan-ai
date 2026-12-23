import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import FilterSection from '../../../app/static/js/components/filters/FilterSection.jsx';

const defaultProps = {
  title: 'Disciplinas',
  sectionKey: 'disciplinas',
  isCollapsed: false,
  onToggle: jest.fn(),
  totalCount: 5,
  icon: 'menu_book',
  children: (
    <div data-testid="section-content">
      <span>Conteúdo da seção</span>
    </div>
  ),
};

function renderSection(props = {}) {
  return render(<FilterSection {...defaultProps} {...props} />);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('FilterSection', () => {
  describe('Rendering', () => {
    test('renders section with title', () => {
      renderSection();
      expect(screen.getByText('Disciplinas')).toBeInTheDocument();
    });

    test('renders title with uppercase and tracking-wider classes', () => {
      renderSection();
      const title = screen.getByText('Disciplinas');
      expect(title).toHaveClass('uppercase');
      expect(title).toHaveClass('tracking-wider');
    });

    test('renders icon when provided', () => {
      renderSection({ icon: 'menu_book' });
      const icons = screen.getAllByText('menu_book');
      // One icon in header, one in chevron (which is now always chevron_right)
      // Actually chevron is now always chevron_right, so only one menu_book
      expect(icons.length).toBe(1);
    });

    test('não renderiza badge de contagem (compacto 2026-12-22)', () => {
      renderSection({ totalCount: 5 });
      expect(screen.queryByText('5')).not.toBeInTheDocument();
    });

    test('does not render count badge when totalCount is 0', () => {
      renderSection({ totalCount: 0 });
      expect(screen.queryByText('0')).not.toBeInTheDocument();
    });

    test('renders chevron_right icon', () => {
      renderSection();
      const chevrons = screen.getAllByText('chevron_right');
      expect(chevrons.length).toBe(1);
    });

    test('renders children when not collapsed', () => {
      renderSection({ isCollapsed: false });
      expect(screen.getByText('Conteúdo da seção')).toBeInTheDocument();
    });

    test('hides children when collapsed (hidden attribute)', () => {
      renderSection({ isCollapsed: true });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveAttribute('hidden');
      // Content is still in DOM but hidden
      const content = screen.getByTestId('section-content');
      expect(content).toBeInTheDocument();
    });

    test('seção sem cartão, só rótulo em linha (compacto 2026-12-22)', () => {
      renderSection();
      const section = screen.getByTestId('filter-section-panel').parentElement;
      expect(section).not.toHaveClass('rounded-2xl');
      expect(section).not.toHaveClass('border');
    });
  });

  describe('Accordion Expand/Collapse', () => {
    test('chevron rotates when expanded', () => {
      renderSection({ isCollapsed: false });
      const chevron = screen.getByText('chevron_right');
      expect(chevron).toHaveClass('rotate-90');
    });

    test('chevron does not rotate when collapsed', () => {
      renderSection({ isCollapsed: true });
      const chevron = screen.getByText('chevron_right');
      expect(chevron).not.toHaveClass('rotate-90');
    });

    test('calls onToggle when header clicked', () => {
      const handleToggle = jest.fn();
      renderSection({ onToggle: handleToggle });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      fireEvent.click(header);
      expect(handleToggle).toHaveBeenCalledWith('disciplinas');
    });

    test('calls onToggle when Enter pressed', () => {
      const handleToggle = jest.fn();
      renderSection({ onToggle: handleToggle });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      fireEvent.keyDown(header, { key: 'Enter' });
      expect(handleToggle).toHaveBeenCalledWith('disciplinas');
    });

    test('calls onToggle when Space pressed', () => {
      const handleToggle = jest.fn();
      renderSection({ onToggle: handleToggle });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      fireEvent.keyDown(header, { key: ' ' });
      expect(handleToggle).toHaveBeenCalledWith('disciplinas');
    });
  });

  describe('ARIA Attributes', () => {
    test('header has aria-expanded="true" when expanded', () => {
      renderSection({ isCollapsed: false });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      expect(header).toHaveAttribute('aria-expanded', 'true');
    });

    test('header has aria-expanded="false" when collapsed', () => {
      renderSection({ isCollapsed: true });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      expect(header).toHaveAttribute('aria-expanded', 'false');
    });

    test('header has aria-controls pointing to panel', () => {
      renderSection({ sectionKey: 'disciplinas' });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      expect(header).toHaveAttribute('aria-controls', 'filter-section-panel-disciplinas');
    });

    test('panel has id matching aria-controls', () => {
      renderSection({ sectionKey: 'disciplinas' });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveAttribute('id', 'filter-section-panel-disciplinas');
    });

    test('panel has role="region"', () => {
      renderSection();
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveAttribute('role', 'region');
    });

    test('panel has aria-labelledby pointing to header', () => {
      renderSection({ sectionKey: 'disciplinas' });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveAttribute('aria-labelledby', header.id);
    });

    test('header has id matching aria-labelledby', () => {
      renderSection({ sectionKey: 'disciplinas' });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      expect(header).toHaveAttribute('id', 'filter-section-header-disciplinas');
    });
  });

  describe('Animation/Transition', () => {
    test('panel has transition classes for max-height and opacity', () => {
      renderSection({ isCollapsed: false });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveClass('transition-[max-height]');
      expect(panel).toHaveClass('duration-200');
      expect(panel).toHaveClass('ease-out');
    });

    test('panel has max-height: 0 when collapsed', () => {
      renderSection({ isCollapsed: true });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveStyle({ maxHeight: '0' });
    });

    test('panel has opacity: 0 when collapsed', () => {
      renderSection({ isCollapsed: true });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveStyle({ opacity: '0' });
    });

    test('panel has hidden attribute when collapsed', () => {
      renderSection({ isCollapsed: true });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).toHaveAttribute('hidden');
    });

    test('panel does not have hidden attribute when expanded', () => {
      renderSection({ isCollapsed: false });
      const panel = screen.getByTestId('filter-section-panel');
      expect(panel).not.toHaveAttribute('hidden');
    });
  });

  describe('Custom Class Name', () => {
    test('applies custom className to header', () => {
      renderSection({ className: 'custom-class' });
      const header = screen.getByRole('button', { name: /disciplinas/i });
      expect(header).toHaveClass('custom-class');
    });
  });

  describe('Multiple Sections', () => {
    test('each section has unique ids based on sectionKey', () => {
      const { container: container1 } = renderSection({ sectionKey: 'disciplinas' });
      const { container: container2 } = renderSection({ sectionKey: 'turmas' });

      const header1 = container1.querySelector('[aria-controls]');
      const header2 = container2.querySelector('[aria-controls]');

      expect(header1.getAttribute('aria-controls')).toBe('filter-section-panel-disciplinas');
      expect(header2.getAttribute('aria-controls')).toBe('filter-section-panel-turmas');
    });
  });
});