/**
 * Indicador de sincronização na sidebar (2026-12-23): saiu do selo
 * flutuante sobre o conteúdo e foi para junto da identidade do
 * professor — rodapé da sidebar no desktop, topbar no mobile.
 * Visitante não vê; erro mantém "Tentar de novo" clicável.
 */
import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/components/Sidebar.jsx');

window.EduPlanLogo = function EduPlanLogoStub() { return React.createElement('div', null, 'DocenteIA'); };
window.ThemeToggle = function ThemeToggleStub() { return React.createElement('button', { type: 'button' }, 'Tema'); };

afterEach(() => cleanup());

function renderIndicador(syncEstado, variant, onRetry) {
  return render(React.createElement(window.SyncStatusIndicator, {
    syncEstado, variant: variant || 'sidebar', onRetry: onRetry || jest.fn()
  }));
}

test.each([
  ['carregando', 'Carregando seus dados…'],
  ['salvando', 'Sincronizando com sua conta…'],
  ['pendente', 'Salvo neste aparelho…'],
  ['offline', 'Sem conexão — salvo neste aparelho'],
  ['salvo', 'Salvo na sua conta'],
  ['erro', 'Não foi possível sincronizar']
])('estado %s mostra "%s" como status acessível', (fase, rotulo) => {
  renderIndicador({ fase });
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent(rotulo);
  expect(status).toHaveAttribute('aria-live', 'polite');
  expect(status).toHaveClass('sync-status--sidebar');
  expect(status.className).not.toMatch(/fixed/);
});

test('visitante e ausência de estado não mostram indicador', () => {
  const { container, rerender } = renderIndicador({ fase: 'visitante' });
  expect(container).toBeEmptyDOMElement();
  rerender(React.createElement(window.SyncStatusIndicator, { syncEstado: null }));
  expect(container).toBeEmptyDOMElement();
});

test('erro mantém "Tentar de novo" clicável', () => {
  const onRetry = jest.fn();
  renderIndicador({ fase: 'erro' }, 'sidebar', onRetry);
  fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('variante mobile usa o lugar da topbar, sem flutuar', () => {
  renderIndicador({ fase: 'salvo' }, 'mobile');
  const status = screen.getByRole('status');
  expect(status).toHaveClass('sync-status--mobile');
  expect(status.className).not.toMatch(/fixed/);
});

function renderSidebar(props) {
  return render(React.createElement(window.Sidebar, Object.assign({
    currentView: 'saved_plans',
    setCurrentView: jest.fn(),
    savedPlans: [],
    isDarkMode: false,
    setIsDarkMode: jest.fn(),
    setIsAiSettingsModalOpen: jest.fn(),
    authUser: '',
    onLoginClick: jest.fn(),
    onLogout: jest.fn(),
    chromeAiStatus: { available: 'readily', supported: true },
    aiProvider: 'auto'
  }, props || {})));
}

test('sidebar logada mostra o indicador junto do nome do professor', () => {
  renderSidebar({
    authUser: 'Danilo Arruda Felipe',
    syncEstado: { fase: 'salvo' },
    onSyncRetry: jest.fn()
  });
  expect(screen.getByText('Danilo Arruda Felipe')).toBeInTheDocument();
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('Salvo na sua conta');
  expect(status.closest('aside')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
});

test('sidebar de visitante não mostra indicador', () => {
  renderSidebar({ syncEstado: { fase: 'visitante' } });
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.queryByText(/Salvo na sua conta/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Entrar/ })).toBeInTheDocument();
});

test('app não tem mais selo flutuante e usa a topbar no mobile', () => {
  const app = fs.readFileSync(
    path.join(__dirname, '../../app/static/app.jsx'), 'utf8'
  );
  expect(app).not.toMatch(/fixed bottom-24/);
  expect(app).toMatch(/SyncStatusIndicator[^>]*variant="mobile"/);
  expect(app).toMatch(/syncEstado=\{authUsuario \? syncEstado : null\}/);
});
