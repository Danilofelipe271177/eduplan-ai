import '../../../../../.storybook/react-global.js';
import SavedFilterPresets from './SavedFilterPresets.jsx';

const currentFilters = {
  search: 'frações',
  disciplines: ['Matemática'],
  classes: ['a'],
  sort: 'az',
  period: '7d',
};

const presets = [
  { id: 'p1', name: 'Matemática 7º ano', filters: { disciplines: ['Matemática'] }, createdAt: '2026-09-20T10:00:00.000Z', shortcut: 1 },
  { id: 'p2', name: 'Criado na semana passada', filters: { period: '7d' }, createdAt: '2026-09-27T10:00:00.000Z', shortcut: 2 },
  { id: 'p3', name: 'Turma A — tudo', filters: { classes: ['a'] }, createdAt: '2026-09-29T10:00:00.000Z', shortcut: 3 },
];

const manyPresets = Array.from({ length: 7 }, (_, i) => ({
  id: `p${i + 1}`,
  name: `Predefinição ${i + 1}`,
  filters: { disciplines: [`${'Disciplina '}${i + 1}`] },
  createdAt: new Date(2026, 8, 1 + i).toISOString(),
  shortcut: i + 1 <= 9 ? i + 1 : null,
}));

export default {
  title: 'Filters/SavedFilterPresets',
  component: SavedFilterPresets,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    presets: { control: 'object' },
    currentFilters: { control: 'object' },
    onSavePreset: { action: 'onSavePreset' },
    onLoadPreset: { action: 'onLoadPreset' },
    onDeletePreset: { action: 'onDeletePreset' },
    getNextShortcut: { control: false },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '360px', padding: '16px', background: '#ffffff' }}>
        <Story />
      </div>
    ),
  ],
};

const getNextShortcut = (list = presets) => {
  const used = new Set(list.filter((p) => p.shortcut).map((p) => p.shortcut));
  for (let i = 1; i <= 9; i += 1) {
    if (!used.has(i)) return i;
  }
  return null;
};

export const Default = {
  args: {
    presets,
    currentFilters,
    getNextShortcut: () => getNextShortcut(presets),
  },
};

export const Empty = {
  args: {
    presets: [],
    currentFilters,
    getNextShortcut: () => 1,
  },
  parameters: {
    docs: {
      description: {
        story: 'Sem predefinições o componente mostra apenas "Salvar filtro atual" e a mensagem vazia.',
      },
    },
  },
};

export const ManyPresets = {
  args: {
    presets: manyPresets,
    currentFilters,
    getNextShortcut: () => getNextShortcut(manyPresets),
  },
};

export const OpenSaveModal = {
  args: {
    ...Default.args,
  },
  play: async ({ canvasElement }) => {
    const saveButton = canvasElement.querySelector(
      '[aria-label="Salvar filtros atuais como predefinição"]'
    );
    saveButton?.click();
    await new Promise((r) => setTimeout(r, 100));
  },
  parameters: {
    docs: {
      description: {
        story:
          'Abre o PresetModal (nome + atalho Alt+1–9). Validações: nome obrigatório, máx. 30 caracteres, nome único.',
      },
    },
  },
};
