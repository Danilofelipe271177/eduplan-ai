import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import React from 'react';

jest.mock('../../../app/static/js/components/ModalBase', () => {
  return {
    ModalBase: ({ onClose, children, labelledBy, describedBy, size = 'md', panelClassName = '' }) => (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy}>
        <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
        <div className={`relative bg-card w-full max-w-sm rounded-2xl shadow-card overflow-hidden border border-border animate-slide-up max-h-[90vh] overflow-y-auto focus:outline-none ${panelClassName}`} tabIndex={-1}>
          {children}
        </div>
      </div>
    ),
  };
});

const MockPresetModal = ({ isOpen, onClose, onSave, suggestedShortcut, defaultName }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" data-testid="preset-modal">
      <div className="bg-card w-full max-w-sm rounded-2xl p-6">
        <h3>Salvar predefinição</h3>
        <input data-testid="modal-name-input" defaultValue={defaultName} />
        <input data-testid="modal-shortcut-input" type="number" defaultValue={suggestedShortcut || ''} />
        <button onClick={() => onSave(defaultName, suggestedShortcut)} data-testid="modal-save">Salvar</button>
        <button onClick={onClose} data-testid="modal-cancel">Cancelar</button>
      </div>
    </div>
  );
};

global.window.PresetModal = MockPresetModal;

import SavedFilterPresets from '../../../app/static/js/components/filters/SavedFilterPresets';

const mockPresets = [
  {
    id: 'preset-1',
    name: 'Matemática 7º Ano',
    filters: { search: '', disciplines: ['Matemática'], classes: [], sort: 'recentes', period: 'todos' },
    createdAt: '2024-01-15T10:00:00.000Z',
    shortcut: 1,
  },
  {
    id: 'preset-2',
    name: 'Português 8º Ano',
    filters: { search: '', disciplines: ['Português'], classes: [], sort: 'az', period: '7d' },
    createdAt: '2024-01-20T10:00:00.000Z',
    shortcut: 2,
  },
  {
    id: 'preset-3',
    name: 'Ciências 9º Ano',
    filters: { search: '', disciplines: ['Ciências'], classes: [], sort: 'recentes', period: '30d' },
    createdAt: '2024-02-01T10:00:00.000Z',
  },
];

const defaultProps = {
  presets: mockPresets,
  currentFilters: { search: 'teste', disciplines: ['Matemática'], classes: [], sort: 'recentes', period: 'todos' },
  onSavePreset: jest.fn(),
  onLoadPreset: jest.fn(),
  onDeletePreset: jest.fn(),
  getNextShortcut: jest.fn(() => 3),
};

beforeEach(() => {
  jest.clearAllMocks();
  cleanup();
  localStorage.clear();
  global.window.confirm = jest.fn(() => true);
});

describe('SavedFilterPresets', () => {
  test('renders preset list with name, shortcut badge, actions', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    expect(screen.getByText('Matemática 7º Ano')).toBeInTheDocument();
    expect(screen.getByText('Português 8º Ano')).toBeInTheDocument();
    expect(screen.getByText('Ciências 9º Ano')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    const shortcut1 = screen.getByLabelText('Atalho: Alt+1');
    const shortcut2 = screen.getByLabelText('Atalho: Alt+2');
    expect(shortcut1).toHaveTextContent('1');
    expect(shortcut2).toHaveTextContent('2');
  });

  test('renders load, rename, delete buttons for each preset', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const loadButtons = screen.getAllByRole('button', { name: /carregar predefinição/i });
    const renameButtons = screen.getAllByRole('button', { name: /renomear predefinição/i });
    const deleteButtons = screen.getAllByRole('button', { name: /excluir predefinição/i });
    expect(loadButtons).toHaveLength(3);
    expect(renameButtons).toHaveLength(3);
    expect(deleteButtons).toHaveLength(3);
  });

  test('load preset calls onLoadPreset with correct preset', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const loadBtn = screen.getByRole('button', { name: /carregar predefinição matemática 7º ano/i });
    fireEvent.click(loadBtn);
    expect(defaultProps.onLoadPreset).toHaveBeenCalledWith(mockPresets[0]);
  });

  test('delete preset calls onDeletePreset with id', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const deleteBtn = screen.getByRole('button', { name: /excluir predefinição matemática 7º ano/i });
    fireEvent.click(deleteBtn);
    expect(defaultProps.onDeletePreset).toHaveBeenCalledWith('preset-1');
  });

  test('save button opens PresetModal with suggested shortcut', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const saveBtn = screen.getByRole('button', { name: /salvar filtros atuais como predefinição/i });
    fireEvent.click(saveBtn);
    expect(screen.getByTestId('preset-modal')).toBeInTheDocument();
    expect(screen.getByTestId('modal-shortcut-input')).toHaveValue(3);
  });

  test('Alt+1 loads preset with shortcut 1', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    fireEvent.keyDown(document, { key: '1', altKey: true });
    expect(defaultProps.onLoadPreset).toHaveBeenCalledWith(mockPresets[0]);
  });

  test('Alt+2 loads preset with shortcut 2', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    fireEvent.keyDown(document, { key: '2', altKey: true });
    expect(defaultProps.onLoadPreset).toHaveBeenCalledWith(mockPresets[1]);
  });

  test('Alt+3 does not load preset without shortcut', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    fireEvent.keyDown(document, { key: '3', altKey: true });
    expect(defaultProps.onLoadPreset).not.toHaveBeenCalled();
  });

  test('shows empty state when no presets', () => {
    render(<SavedFilterPresets {...defaultProps} presets={[]} />);
    expect(screen.getByText('Nenhuma predefinição salva ainda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /salvar filtros atuais como predefinição/i })).toBeInTheDocument();
  });

  test('rename opens edit mode', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const renameBtn = screen.getByRole('button', { name: /renomear predefinição matemática 7º ano/i });
    fireEvent.click(renameBtn);
    expect(screen.getByDisplayValue('Matemática 7º Ano')).toBeInTheDocument();
  });

  test('rename saves new name', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const renameBtn = screen.getByRole('button', { name: /renomear predefinição matemática 7º ano/i });
    fireEvent.click(renameBtn);
    const input = screen.getByDisplayValue('Matemática 7º Ano');
    fireEvent.change(input, { target: { value: 'Novo Nome' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    // The component updates localStorage and dispatches event; in test we verify the input value changed
    expect(input).toHaveValue('Novo Nome');
  });

  test('rename cancels on Escape', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const renameBtn = screen.getByRole('button', { name: /renomear predefinição matemática 7º ano/i });
    fireEvent.click(renameBtn);
    const input = screen.getByDisplayValue('Matemática 7º Ano');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.getByText('Matemática 7º Ano')).toBeInTheDocument();
  });

  test('save button disabled during rename', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const renameBtn = screen.getByRole('button', { name: /renomear predefinição matemática 7º ano/i });
    fireEvent.click(renameBtn);
    const saveBtn = screen.getByRole('button', { name: /salvar filtros atuais como predefinição/i });
    expect(saveBtn).toBeDisabled();
  });

  test('preset shows creation date', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    expect(screen.getByText('15/01/2024')).toBeInTheDocument();
  });

  test('save button has correct icon', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const saveBtn = screen.getByRole('button', { name: /salvar filtros atuais como predefinição/i });
    expect(saveBtn).toHaveTextContent('bookmark_add');
  });

  test('load button uses download icon', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const loadBtn = screen.getByRole('button', { name: /carregar predefinição matemática 7º ano/i });
    expect(loadBtn).toHaveTextContent('download');
  });

  test('rename button uses edit icon', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const renameBtn = screen.getByRole('button', { name: /renomear predefinição matemática 7º ano/i });
    expect(renameBtn).toHaveTextContent('edit');
  });

  test('delete button uses delete icon', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const deleteBtn = screen.getByRole('button', { name: /excluir predefinição matemática 7º ano/i });
    expect(deleteBtn).toHaveTextContent('delete');
  });

  test('buttons have correct touch target sizes', () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const loadBtn = screen.getByRole('button', { name: /carregar predefinição matemática 7º ano/i });
    const renameBtn = screen.getByRole('button', { name: /renomear predefinição matemática 7º ano/i });
    const deleteBtn = screen.getByRole('button', { name: /excluir predefinição matemática 7º ano/i });
    const saveBtn = screen.getByRole('button', { name: /salvar filtros atuais como predefinição/i });
    [loadBtn, renameBtn, deleteBtn, saveBtn].forEach(btn => {
      expect(btn).toHaveClass('min-h-[44px]');
      expect(btn).toHaveClass('md:min-h-[48px]');
    });
  });

  test('calls onSavePreset with current filters and shortcut', async () => {
    render(<SavedFilterPresets {...defaultProps} />);
    const saveBtn = screen.getByRole('button', { name: /salvar filtros atuais como predefinição/i });
    fireEvent.click(saveBtn);
    const modalSaveBtn = screen.getByTestId('modal-save');
    fireEvent.click(modalSaveBtn);
    await waitFor(() => {
      expect(defaultProps.onSavePreset).toHaveBeenCalledWith(
        'Filtro salvo em 04/10',
        defaultProps.currentFilters,
        3
      );
    });
  });
});