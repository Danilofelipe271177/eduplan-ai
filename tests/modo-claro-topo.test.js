/**
 * Toggle Modo Claro no topo direito (2026-12-30): pedido de Danilo —
 * sai da sidebar, vive na barra superior direita (desktop) e na
 * topbar (celular), sempre por último no cluster de ações.
 * Indicador de sincronização e perfil continuam na sidebar.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const sidebar = ler('app/static/js/components/Sidebar.jsx');
const app = ler('app/static/app.jsx');
const css = ler('app/static/styles.css');

test('sidebar não renderiza mais o toggle de tema', () => {
  expect(sidebar).not.toContain('<window.ThemeToggle');
  expect(sidebar).toContain('SyncStatusIndicator');
  expect(sidebar).toContain('onProfileClick');
});

test('barra superior desktop existe com tema por último', () => {
  const inicio = app.indexOf('topbar-desktop-app');
  expect(inicio).toBeGreaterThan(-1);
  const trecho = app.slice(inicio, app.indexOf('TOP BAR MOBILE', inicio));
  expect(trecho).toContain('topbar-estado');
  expect(trecho.indexOf('topbar-estado')).toBeLessThan(trecho.indexOf('<window.ThemeToggle'));
  expect(trecho).not.toContain('showLabel={false}');
});

test('celular mantém tema por último, depois do perfil', () => {
  const inicio = app.indexOf('TOP BAR MOBILE');
  const trecho = app.slice(inicio, app.indexOf('TELA: NOVO PLANO', inicio));
  expect(trecho.indexOf('topbar-perfil')).toBeLessThan(trecho.indexOf('<window.ThemeToggle'));
  expect(trecho).toContain('showLabel={false}');
});

test('CSS organiza o cluster e gruda o cabeçalho abaixo da barra', () => {
  expect(css).toContain('.topbar-acoes');
  expect(css).toContain('.topbar-acoes .tt-root');
  expect(css).toMatch(/@media \(min-width: 768px\) \{\s*\.plan-header \{ top: 52px; \}/);
  expect(css).toContain('.bi-glass-ativo .topbar-desktop-app');
});
