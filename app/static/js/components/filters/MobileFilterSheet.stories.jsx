import '../../../../../.storybook/react-global.js';
import MobileFilterSheet from './MobileFilterSheet.jsx';

const savedPlans = [
  { id: 1, tema: 'Frações equivalentes', disciplina: 'Matemática', serie: '7º ano', class_id: 'a', class_name: 'Turma A', habilidades: ['EF07MA01'], createdAt: '2026-09-28T10:00:00.000Z' },
  { id: 2, tema: 'Sistema digestório', disciplina: 'Ciências', serie: '7º ano', class_id: 'a', class_name: 'Turma A', habilidades: ['EF07CI01'], createdAt: '2026-09-22T10:00:00.000Z' },
  { id: 3, tema: 'Revolução Industrial', disciplina: 'História', serie: '8º ano', class_id: 'b', class_name: 'Turma B', habilidades: ['EF08HI01'], createdAt: '2026-09-18T10:00:00.000Z' },
];

const classesList = [
  { id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' },
  { id: 'b', name: 'Turma B', students_count: 30, shift: 'Vespertino' },
];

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

// A raiz do sheet é `fixed inset-0 ... lg:hidden` (escondido em telas
// desktop). O override mantém a story visível no iframe desktop do
// Storybook; o parâmetro viewport mobile já cobre o preview correto.
const sheetVisibilityOverride = `
[role="dialog"].lg\\:hidden { display: block !important; }
`;

export default {
  title: 'Filters/MobileFilterSheet',
  component: MobileFilterSheet,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    viewport: { defaultViewport: 'mobile1' },
  },
  argTypes: {
    isOpen: { control: 'boolean' },
    activeFilters: { control: 'object' },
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
      <>
        <style>{sheetVisibilityOverride}</style>
        <div style={{ minHeight: '100vh', background: '#f7f8f8', padding: '24px' }}>
          <p style={{ margin: 0, color: '#536471', fontSize: '14px' }}>
            Página de planos atrás do bottom sheet (fundo escurecido pelo backdrop).
          </p>
        </div>
        <Story />
      </>
    ),
  ],
};

export const Default = {
  args: {
    isOpen: true,
    disciplines: ['Matemática', 'Ciências', 'História'],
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
        story: 'Com `isOpen={false}` o componente retorna `null`.',
      },
    },
  },
};

export const WithFilters = {
  args: {
    ...Default.args,
    activeFilters: {
      search: '',
      disciplines: ['Matemática'],
      classes: ['a'],
      sort: 'az',
      period: '7d',
    },
    isFiltering: true,
  },
};

export const Empty = {
  args: {
    ...Default.args,
    disciplines: [],
    classes: [],
    savedPlans: [],
    classesList: [],
  },
};

export const WithBackdropContent = {
  args: {
    ...Default.args,
    children: (
      <p style={{ fontSize: '12px', color: '#536471', marginTop: '12px' }}>
        Conteúdo extra via prop `children` (renderizado após o FilterSidebar).
      </p>
    ),
  },
};
