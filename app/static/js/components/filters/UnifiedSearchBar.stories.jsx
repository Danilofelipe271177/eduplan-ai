import '../../../../../.storybook/react-global.js';
import UnifiedSearchBar from './UnifiedSearchBar.jsx';

export default {
  title: 'Filters/UnifiedSearchBar',
  component: UnifiedSearchBar,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    backgrounds: { default: 'light' },
  },
  argTypes: {
    value: { control: 'text', defaultValue: '' },
    disabled: { control: 'boolean', defaultValue: false },
    suggestions: {
      control: 'object',
      defaultValue: {
        disciplines: ['Matemática', 'Ciências', 'História', 'Geografia', 'Português', 'Artes', 'Inglês', 'Educação Física'],
        classes: [
          { id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' },
          { id: 'b', name: 'Turma B', students_count: 30, shift: 'Vespertino' },
          { id: 'c', name: 'Turma C', students_count: 28, shift: 'Integral' },
        ],
        skills: ['EF07MA01', 'EF07MA02', 'EF07CI01', 'EF07HI01', 'EF07LP01'],
      },
    },
    recentSearches: { control: 'object', defaultValue: ['frações', 'células', 'revolução industrial'] },
    onChange: { action: 'onChange' },
    onSubmit: { action: 'onSubmit' },
    onDisciplineSelect: { action: 'onDisciplineSelect' },
    onClassSelect: { action: 'onClassSelect' },
    onSkillSelect: { action: 'onSkillSelect' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '480px', padding: '16px', background: 'var(--surface)' }}>
        <Story />
      </div>
    ),
  ],
};

export const Default = {
  args: {
    value: '',
    suggestions: {
      disciplines: ['Matemática', 'Ciências', 'História', 'Geografia', 'Português', 'Artes', 'Inglês', 'Educação Física'],
      classes: [
        { id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' },
        { id: 'b', name: 'Turma B', students_count: 30, shift: 'Vespertino' },
        { id: 'c', name: 'Turma C', students_count: 28, shift: 'Integral' },
      ],
      skills: ['EF07MA01', 'EF07MA02', 'EF07CI01', 'EF07HI01', 'EF07LP01'],
    },
    recentSearches: ['frações', 'células', 'revolução industrial'],
  },
};

export const WithValue = {
  args: {
    value: 'matemática',
    suggestions: {
      disciplines: ['Matemática', 'Ciências', 'História'],
      classes: [{ id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' }],
      skills: ['EF07MA01', 'EF07MA02'],
    },
    recentSearches: ['frações', 'geometria'],
  },
};

export const EmptySuggestions = {
  args: {
    value: '',
    suggestions: { disciplines: [], classes: [], skills: [] },
    recentSearches: [],
  },
};

export const Disabled = {
  args: {
    ...Default.args,
    disabled: true,
  },
};

export const ManyDisciplines = {
  args: {
    value: '',
    suggestions: {
      disciplines: Array.from({ length: 20 }, (_, i) => `Disciplina ${i + 1}`),
      classes: [],
      skills: [],
    },
    recentSearches: [],
  },
};

export const ManyClasses = {
  args: {
    value: '',
    suggestions: {
      disciplines: [],
      classes: Array.from({ length: 15 }, (_, i) => ({
        id: `c${i}`,
        name: `Turma ${String.fromCharCode(65 + i)}`,
        students_count: 20 + i,
        shift: ['Matutino', 'Vespertino', 'Integral'][i % 3],
      })),
      skills: [],
    },
    recentSearches: [],
  },
};

export const ManySkills = {
  args: {
    value: '',
    suggestions: {
      disciplines: [],
      classes: [],
      skills: Array.from({ length: 30 }, (_, i) => `EF${String(i + 1).padStart(2, '0')}MA${String(i + 1).padStart(2, '0')}`),
    },
    recentSearches: [],
  },
};

export const KeyboardNavigation = {
  args: {
    ...Default.args,
  },
  play: async ({ canvasElement }) => {
    const input = canvasElement.querySelector('input');
    input.focus();
    await new Promise(r => setTimeout(r, 100));
  },
};

export const LongSearchTerm = {
  args: {
    value: 'plano de aula sobre frações para o sétimo ano do ensino fundamental',
    suggestions: {
      disciplines: ['Matemática'],
      classes: [{ id: 'a', name: 'Turma A', students_count: 25, shift: 'Matutino' }],
      skills: ['EF07MA01'],
    },
    recentSearches: ['frações', 'porcentagem', 'razão e proporção'],
  },
};