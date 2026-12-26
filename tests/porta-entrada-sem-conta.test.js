/**
 * Porta de entrada sem conta (2026-12-25): o botão "Explorar
 * sem conta" saiu e o app não renderiza para visitante —
 * sem sessão, só boas-vindas e modal de conta.
 */
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

test('nenhum caminho de explorar sem conta no frontend', () => {
  const boasVindas = ler('app/static/js/components/WelcomeScreen.jsx');
  const app = ler('app/static/app.jsx');
  expect(boasVindas).not.toMatch(/Explorar sem conta/);
  expect(boasVindas).not.toMatch(/onExplorar/);
  expect(app).not.toMatch(/onExplorar/);
  expect(app).not.toMatch(/fecharBoasVindas/);
});

test('app só renderiza logado; sem sessão, boas-vindas e conta', () => {
  const app = ler('app/static/app.jsx');
  const porta = app.indexOf('if (!authUser && !authUsuario)');
  const sidebar = app.indexOf('<window.Sidebar');
  expect(porta).toBeGreaterThan(-1);
  expect(sidebar).toBeGreaterThan(porta);
  const trechoPorta = app.slice(porta, sidebar);
  expect(trechoPorta).toMatch(/window\.WelcomeScreen/);
  expect(trechoPorta).toMatch(/window\.LoginModal/);
  expect(trechoPorta).not.toMatch(/window\.Sidebar/);
  expect(trechoPorta).not.toMatch(/currentView === 'explorer'/);
});
