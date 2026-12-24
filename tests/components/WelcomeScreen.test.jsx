/**
 * Boas-vindas da primeira abertura (2026-12-23): mostra só sem
 * sessão e sem dispensa; ações chamam cadastro/entrar/explorar.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/components/WelcomeScreen.jsx');

afterEach(() => { cleanup(); localStorage.clear(); });

test('decisão de exibição: primeira vez mostra, dispensado/logado não', () => {
  const { deveMostrar } = window.BoasVindas;
  expect(deveMostrar({ authUser: '', temToken: false, dispensada: false })).toBe(true);
  expect(deveMostrar({ authUser: '', temToken: false, dispensada: true })).toBe(false);
  expect(deveMostrar({ authUser: 'Prof', temToken: true, dispensada: false })).toBe(false);
  expect(deveMostrar({ authUser: '', temToken: true, dispensada: false })).toBe(false);
});

test('dispensa fica lembrada no localStorage', () => {
  expect(window.BoasVindas.dispensada()).toBe(false);
  window.BoasVindas.marcarVista();
  expect(window.BoasVindas.dispensada()).toBe(true);
});

test('tela apresenta proposta, números reais e as três ações', () => {
  const onCriarConta = jest.fn();
  const onEntrar = jest.fn();
  const onExplorar = jest.fn();
  render(React.createElement(window.WelcomeScreen, { onCriarConta, onEntrar, onExplorar }));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/planejada com o currículo da rede/i);
  expect(screen.getByText('2.330')).toBeInTheDocument();
  expect(screen.getByText('609')).toBeInTheDocument();
  expect(screen.getByText('141')).toBeInTheDocument();
  expect(screen.getByText(/@educar\.rn\.gov\.br/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Criar minha conta/i }));
  expect(onCriarConta).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: /Já tenho conta/i }));
  expect(onEntrar).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: /Explorar sem conta/i }));
  expect(onExplorar).toHaveBeenCalledTimes(1);
});

test('Esc dispensa para explorar sem prender o usuário', () => {
  const onExplorar = jest.fn();
  render(React.createElement(window.WelcomeScreen, {
    onCriarConta: jest.fn(), onEntrar: jest.fn(), onExplorar
  }));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onExplorar).toHaveBeenCalledTimes(1);
});
