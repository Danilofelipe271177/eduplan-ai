const React = require('react');
const { render, screen, fireEvent } = require('@testing-library/react');
require('@testing-library/jest-dom');

require('../../../app/static/js/components/filters/FilterSection.jsx');
require('../../../app/static/js/components/filters/FilterChip.jsx');
require('../../../app/static/js/components/filters/FilterSidebar.jsx');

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

describe('FilterPopover', () => {
  const FilterPopover = require('../../../app/static/js/components/filters/FilterPopover.jsx').default;

  const onClose = jest.fn();
  const popoverProps = { ...defaultProps, isOpen: true, onClose };
  const presetNode = <div data-testid="preset-slot" />;

  let container = null;

  const cases = [
    ['isOpen=false renderiza null',            () => expect(container).toBeEmptyDOMElement(), { isOpen: false }],
    ['isOpen=true expõe dialog com aria-label',() => screen.getByRole('dialog', { name: 'Filtros de planos de aula' })],
    ['sem aria-modal (não modal)',             () => expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-modal')],
    ['monta FilterSidebar variante panel',     () => screen.getByRole('group', { name: 'Filtrar por disciplina' }) &&
                                                     expect(screen.queryByRole('complementary')).toBeNull()],
    ['renderiza children (presetNode)',        () => screen.getByTestId('preset-slot'), { children: presetNode }],
    ['Esc chama onClose',                      () => { fireEvent.keyDown(document, { key: 'Escape' }); expect(onClose).toHaveBeenCalled(); }],
    ['clique fora chama onClose',              () => { fireEvent.mouseDown(document.body); expect(onClose).toHaveBeenCalled(); }],
    ['mousedown no gatilho (data-filter-trigger) NÃO chama onClose', () => {
      const trigger = document.createElement('button');
      trigger.setAttribute('data-filter-trigger', '');
      document.body.appendChild(trigger);
      fireEvent.mouseDown(trigger);
      expect(onClose).not.toHaveBeenCalled();
      trigger.remove();
    }],
    ['mousedown num descendente do gatilho NÃO chama onClose', () => {
      const trigger = document.createElement('button');
      trigger.setAttribute('data-filter-trigger', '');
      const icon = document.createElement('span');
      trigger.appendChild(icon);
      document.body.appendChild(trigger);
      fireEvent.touchStart(icon);
      expect(onClose).not.toHaveBeenCalled();
      trigger.remove();
    }],
    ['clique num chip NÃO chama onClose',      () => { fireEvent.click(screen.getAllByRole('checkbox', { name: /^Disciplina/ })[0]); expect(onClose).not.toHaveBeenCalled(); }],
  ];

  cases.forEach(([name, fn, overrides]) => {
    test(name, () => {
      const utils = render(<FilterPopover {...popoverProps} {...overrides} />);
      container = utils.container;
      fn();
    });
  });

  test('devolve o foco ao elemento que tinha o foco antes de abrir', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { rerender } = render(<FilterPopover {...popoverProps} isOpen={false} />);
    rerender(<FilterPopover {...popoverProps} isOpen={true} />);
    rerender(<FilterPopover {...popoverProps} isOpen={false} />);
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
