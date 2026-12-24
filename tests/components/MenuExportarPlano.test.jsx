/**
 * Menu Exportar do cabeçalho do plano (prévia aprovada em 2026-12-24):
 * agrupa Imprimir A4, PDF, DOCX e Google Docs num botão azul primário,
 * chamando as mesmas funções de antes. Acessível por teclado, fecha
 * clicando fora ou com Esc e devolve o foco ao botão.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/views/LessonPlan.jsx');

afterEach(() => cleanup());

function renderMenu() {
  const acoes = {
    onImprimir: jest.fn(),
    onBaixarPdf: jest.fn(),
    onBaixarDocx: jest.fn(),
    onGoogleDocs: jest.fn(),
  };
  render(React.createElement(window.MenuExportarPlano, acoes));
  return acoes;
}

test('fechado por padrão; abre no clique com os 4 itens na ordem aprovada', () => {
  renderMenu();
  const botao = screen.getByRole('button', { name: 'Exportar' });
  expect(botao).toHaveAttribute('aria-haspopup', 'menu');
  expect(botao).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();

  fireEvent.click(botao);
  expect(botao).toHaveAttribute('aria-expanded', 'true');
  const itens = screen.getAllByRole('menuitem');
  expect(itens.map((item) => item.getAttribute('aria-label'))).toEqual([
    'Imprimir A4', 'Baixar PDF', 'Baixar DOCX', 'Google Docs',
  ]);
  expect(screen.getByText('Prévia paginada, pronta para a impressora')).toBeInTheDocument();
  expect(screen.getByText('Editável no Word ou LibreOffice da escola')).toBeInTheDocument();
});

test('cada item chama a mesma função de antes e fecha o menu', () => {
  const acoes = renderMenu();
  const botao = screen.getByRole('button', { name: 'Exportar' });

  fireEvent.click(botao);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Baixar PDF' }));
  expect(acoes.onBaixarPdf).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(botao).toHaveFocus();

  fireEvent.click(botao);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir A4' }));
  expect(acoes.onImprimir).toHaveBeenCalledTimes(1);

  fireEvent.click(botao);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Baixar DOCX' }));
  expect(acoes.onBaixarDocx).toHaveBeenCalledTimes(1);

  fireEvent.click(botao);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Google Docs' }));
  expect(acoes.onGoogleDocs).toHaveBeenCalledTimes(1);
});

test('Esc fecha e devolve o foco; clique fora fecha sem chamar função', () => {
  const acoes = renderMenu();
  const botao = screen.getByRole('button', { name: 'Exportar' });

  fireEvent.click(botao);
  const primeiro = screen.getByRole('menuitem', { name: 'Imprimir A4' });
  primeiro.focus();
  fireEvent.keyDown(primeiro, { key: 'Escape' });
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(botao).toHaveFocus();

  fireEvent.click(botao);
  expect(screen.getByRole('menu')).toBeInTheDocument();
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(acoes.onImprimir).not.toHaveBeenCalled();
});

test('setas, Home e End navegam entre os itens', () => {
  jest.useFakeTimers();
  try {
    renderMenu();
    const botao = screen.getByRole('button', { name: 'Exportar' });
    botao.focus();
    fireEvent.keyDown(botao, { key: 'ArrowDown' });
    jest.runOnlyPendingTimers();
    const itens = screen.getAllByRole('menuitem');
    expect(itens[0]).toHaveFocus();

    fireEvent.keyDown(itens[0], { key: 'ArrowDown' });
    expect(itens[1]).toHaveFocus();
    fireEvent.keyDown(itens[1], { key: 'End' });
    expect(itens[3]).toHaveFocus();
    fireEvent.keyDown(itens[3], { key: 'ArrowDown' });
    expect(itens[0]).toHaveFocus();
    fireEvent.keyDown(itens[0], { key: 'ArrowUp' });
    expect(itens[3]).toHaveFocus();
    fireEvent.keyDown(itens[3], { key: 'Home' });
    expect(itens[0]).toHaveFocus();
  } finally {
    jest.useRealTimers();
  }
});
