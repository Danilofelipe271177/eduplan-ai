import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/components/ModalBase.jsx');
require('../../app/static/js/components/PlanOptionsModal.jsx');

const plan = { id: 'p1', tema: 'Frações equivalentes' };

function makeProps() {
  return {
    plan,
    onClose: jest.fn(),
    onViewDetail: jest.fn(),
    onEdit: jest.fn(),
    onExportPDF: jest.fn(),
    onShare: jest.fn(),
    onDelete: jest.fn(),
  };
}

afterEach(cleanup);

describe('PlanOptionsModal — modal "Mais opções" dos cards', () => {
  test('plan null não renderiza nada', () => {
    const { container } = render(
      React.createElement(window.PlanOptionsModal, { plan: null, onClose: jest.fn() })
    );
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('abre como dialog com as 5 opções', () => {
    render(React.createElement(window.PlanOptionsModal, makeProps()));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('Opções do plano');

    ['Visualizar Plano', 'Editar Plano', 'Baixar PDF', 'Compartilhar', 'Deletar Plano'].forEach(
      (label) => {
        expect(screen.getByRole('button', { name: new RegExp(label, 'i') })).toBeInTheDocument();
      }
    );
    expect(screen.getByText(plan.tema)).toBeInTheDocument();
  });

  test('cada ação chama o handler com o plan e fecha o modal', () => {
    const cases = [
      ['Visualizar Plano', 'onViewDetail'],
      ['Editar Plano', 'onEdit'],
      ['Baixar PDF', 'onExportPDF'],
      ['Compartilhar', 'onShare'],
      ['Deletar Plano', 'onDelete'],
    ];

    cases.forEach(([label, handlerKey]) => {
      const props = makeProps();
      render(React.createElement(window.PlanOptionsModal, props));
      fireEvent.click(screen.getByRole('button', { name: new RegExp(label, 'i') }));
      expect(props[handlerKey]).toHaveBeenCalledWith(plan);
      expect(props.onClose).toHaveBeenCalledTimes(1);
      cleanup();
    });
  });

  test('botão Fechar (✕) fecha o modal', () => {
    const props = makeProps();
    render(React.createElement(window.PlanOptionsModal, props));
    fireEvent.click(screen.getByRole('button', { name: /fechar/i }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  test('Escape fecha o modal (ModalBase)', () => {
    const props = makeProps();
    render(React.createElement(window.PlanOptionsModal, props));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  test('clique no overlay fecha o modal (ModalBase)', () => {
    const props = makeProps();
    render(React.createElement(window.PlanOptionsModal, props));
    const overlay = document.querySelector('[aria-hidden="true"].bg-black\\/40');
    expect(overlay).not.toBeNull();
    fireEvent.click(overlay);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });
});
