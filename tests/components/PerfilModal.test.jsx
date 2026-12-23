/**
 * Modal de perfil do professor (2026-12-23): clicar no nome na
 * sidebar (ou no avatar da topbar mobile) abre o perfil com os
 * dados reais da conta — nome, e-mail institucional e papel —
 * sem campo inventado. Ações: trocar senha e sair.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
window.ModalBase = function ModalBaseStub({ children, labelledBy }) {
  return React.createElement('div', { role: 'dialog', 'aria-labelledby': labelledBy }, children);
};
require('../../app/static/js/components/Sidebar.jsx');
require('../../app/static/js/components/PerfilModal.jsx');

window.EduPlanLogo = function EduPlanLogoStub() { return React.createElement('div', null, 'DocenteIA'); };
window.ThemeToggle = function ThemeToggleStub() { return React.createElement('button', { type: 'button' }, 'Tema'); };

afterEach(() => cleanup());

const usuario = {
  id: 'u1',
  nome: 'Danilo Arruda Felipe',
  email: 'danilofelipe862@educar.rn.gov.br',
  papel: 'professor'
};

function renderPerfil(props) {
  return render(React.createElement(window.PerfilModal, Object.assign({
    isOpen: true,
    onClose: jest.fn(),
    usuario,
    syncEstado: { fase: 'salvo' },
    onTrocarSenha: jest.fn(),
    onLogout: jest.fn()
  }, props || {})));
}

test('mostra nome, e-mail institucional e papel reais da conta', () => {
  renderPerfil();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Meu perfil' })).toBeInTheDocument();
  expect(screen.getAllByText('Danilo Arruda Felipe').length).toBeGreaterThan(0);
  expect(screen.getAllByText('danilofelipe862@educar.rn.gov.br').length).toBeGreaterThan(0);
  expect(screen.getByText('Professor')).toBeInTheDocument();
  expect(screen.getByText('Salvo na sua conta')).toBeInTheDocument();
});

test('fechado ou sem usuário não renderiza nada', () => {
  const { container, rerender } = renderPerfil({ isOpen: false });
  expect(container).toBeEmptyDOMElement();
  rerender(React.createElement(window.PerfilModal, { isOpen: true, usuario: null }));
  expect(container).toBeEmptyDOMElement();
});

test('trocar senha e sair chamam as ações', () => {
  const onTrocarSenha = jest.fn();
  const onLogout = jest.fn();
  renderPerfil({ onTrocarSenha, onLogout });
  fireEvent.click(screen.getByRole('button', { name: /Trocar senha/ }));
  expect(onTrocarSenha).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: /Sair da conta/ }));
  expect(onLogout).toHaveBeenCalledTimes(1);
});

test('nome na sidebar é botão que abre o perfil, sem perder o Sair', () => {
  const onProfileClick = jest.fn();
  const onLogout = jest.fn();
  render(React.createElement(window.Sidebar, {
    currentView: 'explorer',
    setCurrentView: jest.fn(),
    savedPlans: [],
    isDarkMode: false,
    setIsDarkMode: jest.fn(),
    setIsAiSettingsModalOpen: jest.fn(),
    authUser: 'Danilo Arruda Felipe',
    onLoginClick: jest.fn(),
    onLogout,
    onProfileClick,
    syncEstado: { fase: 'salvo' },
    onSyncRetry: jest.fn()
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Ver perfil de Danilo Arruda Felipe' }));
  expect(onProfileClick).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
  expect(onLogout).toHaveBeenCalledTimes(1);
});
