import '../../../../../.storybook/react-global.js';
import FilterSidebar from './FilterSidebar.jsx';

const savedPlans = [
  { id: 1, tema: 'Frações equivalentes', disciplina: 'Matemática', serie: '7º ano', class_id: 'a', class_name: 'Turma A', habilidades: ['EF07MA01'], createdAt: '2026-09-28T10:00:00.000Z' },
  { id: 2, tema: 'Porcentagem no dia a dia', disciplina: 'Matemática', serie: '7º ano', class_id: 'b', class_name: 'Turma B', habilidades: ['EF07MA02'], createdAt: '2026-09-25T10:00:00.000Z' },
  { id: 3, tema: 'Sistema digestório', disciplina: 'Ciências', serie: '7º ano', class_id: 'a', class_name: 'Turma A', habilidades: ['EF07CI01'], createdAt: '2026-09-22T10:00:00.000Z' },
  { id: 4, tema: 'Revolução Industrial', disciplina: 'História', serie: '8º ano', class_id: 'b', class_name: 'Turma B', habilidades: ['EF08HI01'], createdAt: '2026-09-18T10:00:00.000Z' },
  { id: 5, tema: 'Interpretação de texto', disciplina: 'Língua Portuguesa', serie: '7º ano', class_id: 'a', class_name: 'Turma A', habilidades: ['EF07LP01'], createdAt: '2026-09-15T10:00:00.000Z' },
  { id: 6, tema: 'Mapa do Brasil', disciplina: 'Geografia', serie: '6º ano', class_id: 'b', class_name: 'Turma B', habilidades: ['EF06GE01'], createdAt: '2026-09-10T10:00:00.000Z' },
  { id: 7, tema: 'Razão e proporção', disciplina: 'Matemática', serie: '8º ano', class_id: 'a', class_name: 'Turma A', habilidades: ['EF08MA03'], createdAt: '2026-09-05T10:00:00.000Z' },
  { id: 8, tema: 'Fotossíntese', disciplina: 'Ciências', serie: '6º ano', class_id: 'b', class_name: 'Turma B', habilidades: ['EF06CI04'], createdAt: '2026-09-01T10:00:00.000Z' },
];

const classesList = [
  { id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' },
  { id: 'b', name: 'Turma B', students_count: 30, shift: 'Vespertino' },
];

const disciplines = ['Matemática', 'Ciências', 'História', 'Geografia', 'Língua Portuguesa'];

const defaultFilters = {
  search: '',
  disciplines: [],
  classes: [],
  sort: 'recentes',
  period: 'todos',
};

const getSubjectColors = (disciplina) => ({
  border: '#004ac6',
  bg: '#eff4ff',
  text: '#004ac6',
  icon: 'menu_book',
  disciplina,
});

const presets = [
  { id: 'p1', name: 'Matemática 7º ano', filters: { disciplines: ['Matemática'] }, createdAt: '2026-09-20T10:00:00.000Z', shortcut: 1 },
  { id: 'p2', name: 'Semana passada', filters: { period: '7d' }, createdAt: '2026-09-27T10:00:00.000Z', shortcut: 2 },
];

export default {
  title: 'Filters/FilterSidebar',
  component: FilterSidebar,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    activeFilters: { control: 'object' },
    savedPlans: { control: 'object' },
    classesList: { control: 'object' },
    collapsedSections: { control: 'object' },
    isFiltering: { control: 'boolean' },
    onFilterChange: { action: 'onFilterChange' },
    onToggleSection: { action: 'onToggleSection' },
    onClearAll: { action: 'onClearAll' },
    onSavePreset: { action: 'onSavePreset' },
    onLoadPreset: { action: 'onLoadPreset' },
    onDeletePreset: { action: 'onDeletePreset' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '300px', background: '#ffffff', minHeight: '400px' }}>
        <Story />
      </div>
    ),
  ],
};

export const Default = {
  args: {
    disciplines,
    classes: classesList,
    activeFilters: defaultFilters,
    savedPlans,
    classesList,
    getSubjectColors,
  },
};

export const WithActiveFilters = {
  args: {
    ...Default.args,
    activeFilters: {
      search: '',
      disciplines: ['Matemática'],
      classes: ['a'],
      sort: 'az',
      period: '7d',
    },
  },
};

export const AllCollapsed = {
  args: {
    ...Default.args,
    collapsedSections: new Set(['disciplinas', 'turmas', 'ordenacao', 'periodo']),
  },
  parameters: {
    docs: {
      description: {
        story: '`collapsedSections` é um `Set` de chaves: disciplinas, turmas, ordenacao, periodo, predefinicoes.',
      },
    },
  },
};

export const Filtering = {
  args: {
    ...Default.args,
    activeFilters: { ...defaultFilters, search: 'frações' },
    isFiltering: true,
  },
};

export const WithPresets = {
  args: {
    ...Default.args,
    presets,
  },
};

export const Empty = {
  args: {
    ...Default.args,
    savedPlans: [],
    classesList: [],
    presets: [],
  },
};
