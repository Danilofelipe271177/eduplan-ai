/**
 * Manual de utilização + botão "i" (pedido de Danilo, 2027-01-02):
 * manual passo a passo fiel ao sistema real em modal navegável,
 * aberto pelo botão "i" no canto superior direito.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/components/ModalBase.jsx');
require('../../app/static/js/components/ManualModal.jsx');

afterEach(() => cleanup());

test('estrutura: 13 seções numeradas, cada uma com passos', () => {
  const secoes = window.MANUAL_SECOES;
  expect(secoes).toHaveLength(13);
  secoes.forEach((s, i) => {
    expect(s.titulo.startsWith((i + 1) + '.')).toBe(true);
    expect(s.passos.length).toBeGreaterThanOrEqual(3);
    expect(s.resumo.length).toBeGreaterThan(20);
  });
  const ids = secoes.map((s) => s.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test('declarações honestas: sem visitante, Docs copiar-colar, Nano vazio', () => {
  const texto = JSON.stringify(window.MANUAL_SECOES);
  expect(texto).toContain('Não há acesso de visitante nem login com Google');
  expect(texto).toContain('cole no documento');
  expect(texto).toContain('estado vazio honesto');
  expect(texto).toContain('recorte avaliativo');
  expect(texto).toContain('Não existe link público');
  expect(texto).toContain('Privacidade e seus dados (LGPD)');
  expect(texto).toContain('Exportar meus dados (JSON)');
  expect(texto).toContain('em definição institucional');
});

test('botão "i" acessível dispara a abertura', () => {
  const onClick = jest.fn();
  render(React.createElement(window.ManualBotao, { onClick }));
  const botao = screen.getByRole('button', { name: 'Abrir manual de utilização' });
  expect(botao).toHaveAttribute('aria-haspopup', 'dialog');
  fireEvent.click(botao);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test('modal abre com índice e seções; busca filtra; fechar chama onClose', () => {
  const onClose = jest.fn();
  render(React.createElement(window.ManualModal, { isOpen: true, onClose }));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Manual de utilização' })).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Índice do manual' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Comece aqui: sua conta/ })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Buscar no manual'), {
    target: { value: 'compartilhar' },
  });
  expect(screen.getByRole('heading', { name: /Compartilhar planos/ })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /Cesta de habilidades/ })).toBeNull();

  fireEvent.change(screen.getByLabelText('Buscar no manual'), {
    target: { value: 'xyzzy-inexistente' },
  });
  expect(screen.getByText(/Nada encontrado/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Fechar manual' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('fechado não renderiza nada', () => {
  const { container } = render(
    React.createElement(window.ManualModal, { isOpen: false, onClose: jest.fn() }));
  expect(container.firstChild).toBeNull();
});
