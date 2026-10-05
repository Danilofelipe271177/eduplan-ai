import '../../../../../.storybook/react-global.js';
// publica window.FilterSidebar (FilterPopover monta <FilterSidebar variant="panel">)
import './FilterSidebar.jsx';
import FilterPopover from './FilterPopover.jsx';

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

export default {
  title: 'Filters/FilterPopover',
  component: FilterPopover,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    isOpen: { control: 'boolean' },
    activeFilters: { control: 'object' },
    savedPlans: { control: 'object' },
    classesList: { control: 'object' },
    collapsedSections: { control: 'object' },
    isFiltering: { control: 'boolean' },
    onClose: { action: 'onClose' },
    onFilterChange: { action: 'onFilterChange' },
    onToggleSection: { action: 'onToggleSection' },
    onClearAll: { action: 'onClearAll' },
    onSavePreset: { action: 'onSavePreset' },
    onLoadPreset: { action: 'onLoadPreset' },
    onDeletePreset: { action: 'onDeletePreset' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '560px', minHeight: '560px', padding: '24px', background: '#f7f8f8' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', height: '44px', padding: '0 16px', background: '#ffffff', border: '1px solid #d9dde3', borderRadius: '9999px' }}>
            <span style={{ fontSize: '14px', color: '#536471' }}>Buscar planos de aula…</span>
            <span style={{ marginLeft: 'auto', fontSize: '13px', fontWeight: 600, color: '#004ac6' }}>Filtros</span>
          </div>
          <Story />
        </div>
      </div>
    ),
  ],
};

export const Default = {
  args: {
    id: 'filter-popover-demo',
    isOpen: true,
    disciplines,
    classes: classesList,
    activeFilters: defaultFilters,
    savedPlans,
    classesList,
    getSubjectColors,
  },
};

export const Closed = {
  args: {
    ...Default.args,
    isOpen: false,
  },
  parameters: {
    docs: {
      description: {
        story: 'Com `isOpen={false}` o componente retorna `null` — o popover fica fechado.',
      },
    },
  },
};
