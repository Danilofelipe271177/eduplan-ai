/**
 * Painel do piloto (BI, 2026-12-24): seção "Administração" na
 * sidebar só para papel administrador e tela com os agregados
 * do bi_agregado. Professor comum não vê o item e, forçando a
 * tela, não busca nem recebe dado algum.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/components/Sidebar.jsx');
require('../../app/static/js/components/MobileNav.jsx');
require('../../app/static/js/views/PainelPiloto.jsx');

window.EduPlanLogo = function EduPlanLogoStub() { return React.createElement('div', null, 'DocenteIA'); };
window.ThemeToggle = function ThemeToggleStub() { return React.createElement('button', { type: 'button' }, 'Tema'); };

afterEach(() => { cleanup(); delete window.DocenteConta; });

const AGREGADOS = {
  ok: true,
  periodo: { dias: 7, inicio: '2026-12-17T12:00:00.000Z', fim: '2026-12-24T15:00:00.000Z' },
  funil: {
    cadastrados: 9, cadastrados_periodo: 8,
    confirmados: 7, confirmados_periodo: 7,
    pendentes: 2, pendentes_mais_48h: 1,
    ativados: 5, ativos_periodo: 6,
    taxa_confirmacao: 0.78, taxa_ativacao: 0.71
  },
  producao: {
    planos_total: 14, planos_periodo: 11,
    planos_por_professor_ativo: 1.83, planos_por_ativado: 2.8,
    planos_por_disciplina: { 'Matemática': 6 },
    planos_por_disciplina_periodo: { 'Matemática': 5, 'Língua Portuguesa': 4, 'Ciências': 2 },
    turmas_total: 8, turmas_atualizadas_periodo: 6,
    diario_total: 4, diario_atualizados_periodo: 3
  },
  colaboracao: {
    compartilhamentos_total: 5, compartilhamentos_periodo: 4,
    compartilhamentos_por_nivel: { visualizar: 3, comentar: 1, editar: 0, outro: 0 },
    comentarios_total: 6, comentarios_periodo: 5
  },
  ia: { geracoes_periodo: 23, professores_periodo: 5, geracoes_por_professor_ativo: 3.83 },
  atrito: {
    falhas_login_total: 4, usuarios_com_falhas_login: 2,
    bloqueados_agora: 0, logins_falha_periodo: 3, exclusoes_periodo: 1
  }
};

function renderSidebar(authPapel) {
  return render(React.createElement(window.Sidebar, {
    currentView: 'explorer',
    setCurrentView: jest.fn(),
    savedPlans: [],
    isDarkMode: false,
    setIsDarkMode: jest.fn(),
    setIsAiSettingsModalOpen: jest.fn(),
    authUser: 'Danilo',
    authPapel,
    onLoginClick: jest.fn(),
    onLogout: jest.fn(),
    onProfileClick: jest.fn(),
    syncEstado: null,
    onSyncRetry: jest.fn()
  }));
}

test('sidebar: seção Administração só aparece para administrador', () => {
  renderSidebar('administrador');
  expect(screen.getByText('Administração')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Painel do piloto/ })).toBeInTheDocument();
  cleanup();
  renderSidebar('professor');
  expect(screen.queryByText('Administração')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Painel do piloto/ })).not.toBeInTheDocument();
  cleanup();
  renderSidebar('');
  expect(screen.queryByText('Administração')).not.toBeInTheDocument();
});

test('mobile: aba Piloto só para administrador', () => {
  const props = { currentView: 'explorer', setCurrentView: jest.fn(), savedPlans: [] };
  render(React.createElement(window.MobileNav, { ...props, authPapel: 'administrador' }));
  expect(screen.getByRole('button', { name: /Piloto/ })).toBeInTheDocument();
  cleanup();
  render(React.createElement(window.MobileNav, { ...props, authPapel: 'professor' }));
  expect(screen.queryByRole('button', { name: /Piloto/ })).not.toBeInTheDocument();
});

test('professor forçando a tela não busca nem recebe dado', () => {
  const biAgregado = jest.fn();
  window.DocenteConta = { biAgregado };
  render(React.createElement(window.PainelPiloto, { authPapel: 'professor' }));
  expect(screen.getByText('Esta área é só para a administração do piloto.')).toBeInTheDocument();
  expect(biAgregado).not.toHaveBeenCalled();
});

test('administrador vê funil, produção, colaboração, IA e atrito âmbar', async () => {
  window.DocenteConta = { biAgregado: jest.fn().mockResolvedValue(AGREGADOS) };
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('Funil dos professores'));
  expect(window.DocenteConta.biAgregado).toHaveBeenCalledWith(7);
  expect(document.body.textContent).toContain('78% confirmam');
  expect(document.body.textContent).toContain('71% dos confirmados');
  expect(document.body.textContent).toContain('Matemática');
  expect(document.body.textContent).toContain('Língua Portuguesa');
});

test('seletor de período chama de novo com 30 dias', async () => {
  window.DocenteConta = { biAgregado: jest.fn().mockResolvedValue(AGREGADOS) };
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('Funil dos professores'));
  fireEvent.click(screen.getByRole('button', { name: '30 dias' }));
  await waitFor(() => expect(window.DocenteConta.biAgregado).toHaveBeenCalledWith(30));
});

test('piloto sem dados mostra estado vazio honesto, sem cartões zerados', async () => {
  const vazio = JSON.parse(JSON.stringify(AGREGADOS));
  vazio.funil.cadastrados = 0;
  window.DocenteConta = { biAgregado: jest.fn().mockResolvedValue(vazio) };
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('O piloto ainda não começou'));
  expect(document.body.textContent).not.toContain('Funil dos professores');
});

test('erro da ponte mostra aviso com tentar de novo, sem número inventado', async () => {
  const erro = new Error('sem conexão');
  window.DocenteConta = { biAgregado: jest.fn().mockRejectedValue(erro) };
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('Não consegui atualizar os números agora.'));
  expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  expect(document.body.textContent).not.toContain('Funil dos professores');
});

test('sessão expirada pede novo login, sem mostrar número', async () => {
  const erro = new Error('expirou');
  erro.codigo = 'sessao_invalida';
  window.DocenteConta = { biAgregado: jest.fn().mockRejectedValue(erro) };
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  expect(await screen.findByText('Sua sessão expirou. Entre novamente para ver o painel.')).toBeInTheDocument();
  expect(document.body.textContent).not.toContain('Funil dos professores');
});

test('sem pendentes >48h e sem disciplinas, atrito fica neutro', async () => {
  const dados = JSON.parse(JSON.stringify(AGREGADOS));
  dados.atrito.pendentes_mais_48h = 0;
  dados.producao.planos_por_disciplina_periodo = {};
  window.DocenteConta = { biAgregado: jest.fn().mockResolvedValue(dados) };
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('Nenhum plano no período.'));
  expect(document.body.textContent).not.toContain('provável código preso no spam');
});

test('sem cliente da conta, erro genérico com tentar de novo', async () => {
  delete window.DocenteConta;
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('Não consegui atualizar os números agora.'));
});

test('glassmorphism v2: tela usa tema de vidro e atrito zero é calmo', async () => {
  const dados = JSON.parse(JSON.stringify(AGREGADOS));
  dados.atrito.pendentes_mais_48h = 0;
  window.DocenteConta = { biAgregado: jest.fn().mockResolvedValue(dados) };
  const { container } = render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('Funil dos professores'));
  expect(container.querySelector('main.painel-bi')).not.toBeNull();
  expect(container.querySelectorAll('.painel-bi__cartao--funil')).toHaveLength(4);
  expect(container.querySelectorAll('.painel-bi__anel')).toHaveLength(2);
  expect(document.body.textContent).toContain('nenhum cadastro pendente');
  expect(document.body.textContent).not.toContain('provável código preso no spam');
});

test('rótulo de escopo: somente professores, administrador fora dos números', async () => {
  window.DocenteConta = { biAgregado: jest.fn().mockResolvedValue(AGREGADOS) };
  render(React.createElement(window.PainelPiloto, { authPapel: 'administrador' }));
  await waitFor(() => expect(document.body.textContent).toContain('Funil dos professores'));
  expect(document.body.textContent).toContain('somente professores');
  expect(document.body.textContent).toContain('administrador não entra nestes números');
});
