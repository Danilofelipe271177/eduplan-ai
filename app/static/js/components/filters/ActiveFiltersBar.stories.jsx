import '../../../../../.storybook/react-global.js';
import ActiveFiltersBar from './ActiveFiltersBar.jsx';

const mockFilters = {
  search: 'frações',
  disciplines: ['Matemática', 'Ciências'],
  classes: ['a'],
  sort: 'az',
  period: '7d',
};

export default {
  title: 'Filters/ActiveFiltersBar',
  component: ActiveFiltersBar,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    filters: { control: 'object' },
    totalResults: { control: 'number' },
    totalPlans: { control: 'number' },
    onRemoveFilter: { action: 'onRemoveFilter' },
    onClearAll: { action: 'onClearAll' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '720px', padding: '16px' }}>
        <Story />
      </div>
    ),
  ],
};

export const Default = {
  args: {
    filters: mockFilters,
    totalResults: 12,
    totalPlans: 48,
  },
};

export const SingleFilter = {
  args: {
    filters: { search: '', disciplines: ['Matemática'], classes: [], sort: 'recentes', period: 'todos' },
    totalResults: 14,
    totalPlans: 48,
  },
};

export const ManyFilters = {
  args: {
    filters: {
      search: 'frações para o 7º ano',
      disciplines: ['Matemática', 'Ciências', 'História', 'Geografia'],
      classes: ['a', 'b'],
      sort: 'disciplina',
      period: 'mes',
    },
    totalResults: 3,
    totalPlans: 48,
  },
};

export const NoFilters = {
  args: {
    filters: { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' },
    totalResults: 48,
    totalPlans: 48,
  },
  parameters: {
    docs: {
      description: {
        story: 'Sem filtros ativos o componente retorna `null` (nada é renderizado).',
      },
    },
  },
};

export const ZeroResults = {
  args: {
    filters: mockFilters,
    totalResults: 0,
    totalPlans: 48,
  },
};
