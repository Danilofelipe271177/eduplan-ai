import '../../../../../.storybook/react-global.js';
import FilterChip from './FilterChip.jsx';

export default {
  title: 'Filters/FilterChip',
  component: FilterChip,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    label: { control: 'text' },
    selected: { control: 'boolean' },
    disabled: { control: 'boolean' },
    count: { control: 'number' },
    type: { control: 'select', options: ['checkbox', 'radio'] },
    color: { control: 'object' },
    onClick: { action: 'onClick' },
  },
  decorators: [
    (Story) => (
      <div style={{ padding: '16px', maxWidth: '360px' }}>
        <Story />
      </div>
    ),
  ],
};

export const Default = {
  args: {
    label: 'Matemática',
    count: 12,
  },
};

export const Selected = {
  args: {
    label: 'Matemática',
    selected: true,
    count: 12,
  },
};

export const Disabled = {
  args: {
    label: 'Artes',
    disabled: true,
    count: 0,
  },
};

export const Radio = {
  args: {
    label: 'Turma A',
    type: 'radio',
    selected: true,
    count: 25,
  },
};

export const WithIcon = {
  args: {
    label: 'História',
    icon: 'menu_book',
    count: 8,
  },
};

export const NoCount = {
  args: {
    label: 'Educação Física',
    count: 0,
  },
};

export const CustomColor = {
  args: {
    label: 'Ciências',
    selected: true,
    count: 15,
    color: {
      border: '#006242',
      bg: '#ecfdf5',
      text: '#006242',
      icon: 'science',
    },
  },
};

export const LongLabel = {
  args: {
    label: 'Língua Portuguesa — Gramática e Compreensão de Texto',
    count: 4,
  },
};
