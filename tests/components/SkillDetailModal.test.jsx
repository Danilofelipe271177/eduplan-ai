/**
 * Modal de habilidade compacto azul (prévia aprovada por Danilo em
 * 2026-12-26): texto oficial sem caixa, metadados em faixa,
 * objetivos numerados, comentários recolhíveis e ações intactas.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
window.ModalBase = function ModalBaseStub({ children, labelledBy }) {
  return React.createElement('div', { role: 'dialog', 'aria-labelledby': labelledBy }, children);
};
require('../../app/static/js/components/SkillDetailModal.jsx');

afterEach(() => cleanup());

const habilidade = {
  codigo: 'EF01CO04',
  componente: 'Computação',
  tag: 'BNCC Computação',
  etapa: 'Ensino Fundamental',
  habilidade: 'Reconhecer o que é a informação.',
  unidade_tematica: 'Mundo Digital',
  objeto_conhecimento: 'Conteúdo Curricular',
  eixo: 'Mundo Digital',
  mapa_foco: {
    fonte: 'reuna',
    objetivos_aprendizagem: '• Primeiro objetivo.\n• Segundo objetivo.',
    comentarios: 'Comentário oficial de exemplo.'
  }
};

function renderModal(props) {
  return render(React.createElement(window.SkillDetailModal, Object.assign({
    isModalOpen: true,
    activeSkillModal: habilidade,
    setIsModalOpen: jest.fn(),
    showNotification: jest.fn(),
    toggleBasket: jest.fn(),
    basket: [],
    formatGradeLabel: () => '1º Ano (EF)',
    cleanAndFormatSkillText: (texto) => [texto]
  }, props || {})));
}

test('mostra código, texto oficial, metadados e objetivos numerados', () => {
  const { container } = renderModal();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByText('EF01CO04')).toBeInTheDocument();
  expect(screen.getByText('Mapa de Foco')).toBeInTheDocument();
  expect(screen.getByText('Reconhecer o que é a informação.')).toBeInTheDocument();
  expect(screen.getByText('Unidade Temática')).toBeInTheDocument();
  expect(screen.getByText('Objeto de Conhecimento')).toBeInTheDocument();
  expect(screen.getByText('Eixo do conhecimento')).toBeInTheDocument();
  const itens = container.querySelectorAll('.skill-modal__objectives ol li');
  expect(itens).toHaveLength(2);
  expect(itens[0].textContent).toBe('Primeiro objetivo.');
});

test('comentários recolhem e expandem pelo botão', () => {
  renderModal();
  const toggle = screen.getByRole('button', { name: /Comentários Pedagógicos Oficiais/ });
  expect(screen.getByText('Comentário oficial de exemplo.')).toBeInTheDocument();
  fireEvent.click(toggle);
  expect(screen.queryByText('Comentário oficial de exemplo.')).not.toBeInTheDocument();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  expect(screen.getByText('Comentário oficial de exemplo.')).toBeInTheDocument();
});

test('fechar tem rótulo e incluir no plano segue funcionando', () => {
  const setIsModalOpen = jest.fn();
  const toggleBasket = jest.fn();
  renderModal({ setIsModalOpen, toggleBasket });
  fireEvent.click(screen.getByRole('button', { name: 'Fechar detalhes da habilidade' }));
  expect(setIsModalOpen).toHaveBeenCalledWith(false);
  fireEvent.click(screen.getByRole('button', { name: /Incluir no Plano de Aula/ }));
  expect(toggleBasket).toHaveBeenCalledWith('EF01CO04');
});
