/**
 * Boas-vindas como porta de entrada (2026-12-25, pedido do
 * Danilo: retirar "Explorar sem conta"): sem sessão mostra
 * sempre, mesmo com a dispensa antiga guardada; as únicas
 * ações são criar conta e entrar.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/components/WelcomeScreen.jsx');

afterEach(() => { cleanup(); localStorage.clear(); });

test('decisão de exibição: sem sessão mostra, logado/restaurando não', () => {
  const { deveMostrar } = window.BoasVindas;
  expect(deveMostrar({ authUser: '', temToken: false })).toBe(true);
  // Dispensa antiga não abre mais o app sem conta.
  expect(deveMostrar({ authUser: '', temToken: false, dispensada: true })).toBe(true);
  expect(deveMostrar({ authUser: 'Prof', temToken: true })).toBe(false);
  expect(deveMostrar({ authUser: '', temToken: true })).toBe(false);
});

test('tela apresenta proposta, números reais e só as duas ações de conta', () => {
  const onCriarConta = jest.fn();
  const onEntrar = jest.fn();
  render(React.createElement(window.WelcomeScreen, { onCriarConta, onEntrar }));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/planejada com o currículo da rede/i);
  expect(screen.getByText('2.330')).toBeInTheDocument();
  expect(screen.getByText('609')).toBeInTheDocument();
  expect(screen.getByText('141')).toBeInTheDocument();
  expect(screen.getByText(/@educar\.rn\.gov\.br/)).toBeInTheDocument();
  expect(screen.getByText(/acesso à DocenteIA é com a sua conta/i)).toBeInTheDocument();

  expect(screen.queryByRole('button', { name: /Explorar sem conta/i })).not.toBeInTheDocument();
  expect(screen.getAllByRole('button')).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: /Criar minha conta/i }));
  expect(onCriarConta).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: /Já tenho conta/i }));
  expect(onEntrar).toHaveBeenCalledTimes(1);
});

test('Esc não dispensa a porta de entrada', () => {
  const onCriarConta = jest.fn();
  const onEntrar = jest.fn();
  render(React.createElement(window.WelcomeScreen, { onCriarConta, onEntrar }));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(onCriarConta).not.toHaveBeenCalled();
  expect(onEntrar).not.toHaveBeenCalled();
});
