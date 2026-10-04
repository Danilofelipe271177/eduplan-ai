import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import PresetModal from '../../../app/static/js/components/filters/PresetModal';
import React from 'react';

const MockModalBase = ({ onClose, children, labelledBy, describedBy, size = 'md', panelClassName = '' }) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy}>
    <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
    <div className={`relative bg-card w-full max-w-sm rounded-2xl shadow-card overflow-hidden border border-border animate-slide-up max-h-[90vh] overflow-y-auto focus:outline-none ${panelClassName}`} tabIndex={-1}>
      {children}
    </div>
  </div>
);

global.window.ModalBase = MockModalBase;

const defaultProps = {
  isOpen: true,
  onClose: jest.fn(),
  onSave: jest.fn(),
  suggestedShortcut: 1,
  defaultName: 'Filtro salvo em 04/10',
};

beforeEach(() => {
  jest.clearAllMocks();
  cleanup();
});

describe('PresetModal', () => {
  test('opens with suggested shortcut displayed in input', () => {
    render(<PresetModal {...defaultProps} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Salvar predefinição')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Filtro salvo em 04/10')).toBeInTheDocument();
    expect(screen.getByDisplayValue(1)).toBeInTheDocument();
  });

  test('closes when cancel button clicked', () => {
    render(<PresetModal {...defaultProps} />);
    const cancelBtn = screen.getByRole('button', { name: /cancelar/i });
    fireEvent.click(cancelBtn);
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  test('closes when Escape pressed', () => {
    render(<PresetModal {...defaultProps} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  test('validates name is required on blur', async () => {
    render(<PresetModal {...defaultProps} />);
    const input = screen.getByLabelText('Nome da predefinição');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    await waitFor(() => {
      expect(screen.getByText('Nome é obrigatório')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /salvar/i })).toBeDisabled();
  });

  test('validates name max 30 characters on blur', async () => {
    render(<PresetModal {...defaultProps} />);
    const input = screen.getByLabelText('Nome da predefinição');
    const longName = 'A'.repeat(31);
    fireEvent.change(input, { target: { value: longName } });
    fireEvent.blur(input);
    await waitFor(() => {
      expect(screen.getByText('Nome deve ter no máximo 30 caracteres')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /salvar/i })).toBeDisabled();
  });

  test('saves with name and optional shortcut', async () => {
    render(<PresetModal {...defaultProps} />);
    const input = screen.getByLabelText('Nome da predefinição');
    fireEvent.change(input, { target: { value: 'Meu Filtro' } });
    const shortcutInput = screen.getByLabelText('Número do atalho Alt+1 a Alt+9');
    fireEvent.change(shortcutInput, { target: { value: '3' } });
    const saveBtn = screen.getByRole('button', { name: /salvar/i });
    fireEvent.click(saveBtn);
    await waitFor(() => {
      expect(defaultProps.onSave).toHaveBeenCalledWith('Meu Filtro', 3);
    });
  });

  test('saves without shortcut when empty', async () => {
    render(<PresetModal {...defaultProps} />);
    const input = screen.getByLabelText('Nome da predefinição');
    fireEvent.change(input, { target: { value: 'Meu Filtro' } });
    const shortcutInput = screen.getByLabelText('Número do atalho Alt+1 a Alt+9');
    fireEvent.change(shortcutInput, { target: { value: '' } });
    const saveBtn = screen.getByRole('button', { name: /salvar/i });
    fireEvent.click(saveBtn);
    await waitFor(() => {
      expect(defaultProps.onSave).toHaveBeenCalledWith('Meu Filtro', undefined);
    });
  });

  test('cancel closes without saving', () => {
    render(<PresetModal {...defaultProps} />);
    const cancelBtn = screen.getByRole('button', { name: /cancelar/i });
    fireEvent.click(cancelBtn);
    expect(defaultProps.onClose).toHaveBeenCalled();
    expect(defaultProps.onSave).not.toHaveBeenCalled();
  });

  test('Enter key saves when valid', async () => {
    render(<PresetModal {...defaultProps} />);
    const input = screen.getByLabelText('Nome da predefinição');
    fireEvent.change(input, { target: { value: 'Meu Filtro' } });
    fireEvent.keyDown(document, { key: 'Enter' });
    await waitFor(() => {
      expect(defaultProps.onSave).toHaveBeenCalledWith('Meu Filtro', 1);
    });
  });

  test('Enter key does not save when invalid', async () => {
    render(<PresetModal {...defaultProps} />);
    const input = screen.getByLabelText('Nome da predefinição');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.keyDown(document, { key: 'Enter' });
    await waitFor(() => {
      expect(defaultProps.onSave).not.toHaveBeenCalled();
    });
  });

  test('has correct accessibility attributes', () => {
    render(<PresetModal {...defaultProps} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'preset-modal-title');
    expect(dialog).toHaveAttribute('aria-describedby', 'preset-modal-desc');
  });

  test('input has correct aria-invalid when error', async () => {
    render(<PresetModal {...defaultProps} />);
    const input = screen.getByLabelText('Nome da predefinição');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });
  });

  test('buttons have correct touch target sizes', () => {
    render(<PresetModal {...defaultProps} />);
    const cancelBtn = screen.getByRole('button', { name: /cancelar/i });
    const saveBtn = screen.getByRole('button', { name: /salvar/i });
    expect(cancelBtn).toHaveClass('min-h-[44px]');
    expect(cancelBtn).toHaveClass('md:min-h-[48px]');
    expect(saveBtn).toHaveClass('min-h-[44px]');
    expect(saveBtn).toHaveClass('md:min-h-[48px]');
  });

  test('does not render when isOpen is false', () => {
    render(<PresetModal {...defaultProps} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('shows suggested shortcut text when no shortcut selected', () => {
    render(<PresetModal {...defaultProps} suggestedShortcut={3} />);
    const shortcutInput = screen.getByLabelText('Número do atalho Alt+1 a Alt+9');
    fireEvent.change(shortcutInput, { target: { value: '' } });
    expect(screen.getByText('Sugerido: Alt+3')).toBeInTheDocument();
  });
});