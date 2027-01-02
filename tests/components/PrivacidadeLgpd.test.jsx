/**
 * Adequação LGPD código/produto (2027-01-02): aviso de privacidade
 * honesto no cadastro/login/perfil, ciência obrigatória no cadastro,
 * exportar meus dados sem segredo e exclusão com confirmação forte.
 * Sem inventar controlador/DPO/base legal/canal oficial.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
window.ModalBase = function ModalBase({ children, labelledBy }) {
  return <div role="dialog" aria-labelledby={labelledBy}>{children}</div>;
};
require('../../app/static/js/components/PrivacidadeModal.jsx');
require('../../app/static/js/components/LoginModal.jsx');
require('../../app/static/js/components/PerfilModal.jsx');
require('../../app/static/js/utils/exportar-dados.js');

afterEach(cleanup);

test('aviso declara o real e marca pendências sem inventar instituição', () => {
  const texto = JSON.stringify(window.PRIVACIDADE_SECOES);
  expect(window.PRIVACIDADE_VERSAO).toBe('1.0');
  expect(texto).toContain('piloto fechado');
  expect(texto).toContain('hash com salt');
  expect(texto).toContain('planilha privada do Google Sheets');
  expect(texto).toContain('Não existe link público');
  expect(texto).toContain('Não vendemos dados, não mostramos publicidade');
  expect(texto).toContain('só a contagem de gerações por dia');
  expect(texto).toContain('Isso não é anonimização completa');
  expect(texto).toContain('Não registre nome, foto, nota, diagnóstico');
  expect(texto).toContain('Exportar meus dados');
  expect(texto).toContain('Excluir minha conta');
  expect(texto).toContain('em definição institucional');
  expect(texto).toContain('controlador');
  expect(texto).toContain('encarregado (DPO)');
  // Nada de promessa inventada:
  expect(texto).not.toMatch(/controlador é|encarregado é|base legal é|em conformidade com a LGPD/i);
});

test('modal do aviso abre com seções e fecha', () => {
  const onClose = jest.fn();
  render(React.createElement(window.PrivacidadeModal, { isOpen: true, onClose }));
  expect(screen.getByRole('heading', { name: 'Aviso de privacidade' })).toBeInTheDocument();
  expect(screen.getByText(/Versão 1\.0/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Seus direitos/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

function montarLogin(contaMock) {
  window.DocenteConta = Object.assign({
    emailInstitucionalValido: (e) => /^[^\\s@]+@educar\.rn\.gov\.br$/.test(String(e || '').trim().toLowerCase()),
    login: jest.fn(), cadastrar: jest.fn(), confirmar: jest.fn(),
    recuperar: jest.fn(), reenviarCodigo: jest.fn()
  }, contaMock || {});
  render(React.createElement(window.LoginModal, {
    isLoginModalOpen: true, setIsLoginModalOpen: jest.fn(),
    onLoginSuccess: jest.fn(), showNotification: jest.fn()
  }));
}

test('cadastro exige ciência e envia versão/data à ponte', async () => {
  montarLogin({ cadastrar: jest.fn().mockResolvedValue({ ok: true, mensagem: 'código enviado' }) });
  fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
  fireEvent.change(screen.getByLabelText(/Nome completo/i), { target: { value: 'Prof Teste' } });
  fireEvent.change(screen.getByLabelText(/E-mail institucional/i),
    { target: { value: 'prof@educar.rn.gov.br' } });
  fireEvent.change(screen.getByLabelText(/Senha \(mínimo/i), { target: { value: 'segredo123' } });
  fireEvent.change(screen.getByLabelText(/Confirmar senha/i), { target: { value: 'segredo123' } });
  const botao = screen.getByRole('button', { name: /^Criar conta$/ });
  expect(botao).toBeDisabled();
  expect(window.DocenteConta.cadastrar).not.toHaveBeenCalled();

  // Abrir o aviso pelo link não marca o checkbox sozinho.
  fireEvent.click(screen.getByRole('button', { name: 'aviso de privacidade' }));
  expect(screen.getByRole('heading', { name: 'Aviso de privacidade' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: /estou ciente/i })).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));

  fireEvent.click(screen.getByRole('checkbox', { name: /estou ciente/i }));
  expect(botao).toBeEnabled();
  fireEvent.click(botao);
  expect(await screen.findByRole('heading', { name: 'Confirmar código' })).toBeInTheDocument();
  const chamada = window.DocenteConta.cadastrar.mock.calls[0];
  expect(chamada[3].versao).toBe('1.0');
  expect(chamada[3].data).toMatch(/^\d{4}-\d{2}-\d{2}T/);
});

test('tela Entrar também dá acesso ao aviso', () => {
  montarLogin();
  fireEvent.click(screen.getByRole('button', { name: 'Aviso de privacidade' }));
  expect(screen.getByRole('heading', { name: 'Aviso de privacidade' })).toBeInTheDocument();
});

const usuario = { id: 'u1', nome: 'Prof Teste', email: 'prof@educar.rn.gov.br', papel: 'professor' };

test('perfil: exportar e aviso; excluir exige EXCLUIR + senha', async () => {
  const onExportarDados = jest.fn().mockResolvedValue(undefined);
  const onExcluirConta = jest.fn().mockResolvedValue(undefined);
  render(React.createElement(window.PerfilModal, {
    isOpen: true, onClose: jest.fn(), usuario, syncEstado: null,
    onTrocarSenha: jest.fn(), onLogout: jest.fn(), onExportarDados, onExcluirConta
  }));
  fireEvent.click(screen.getByRole('button', { name: /Exportar meus dados/ }));
  await waitFor(() => expect(onExportarDados).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Aviso de privacidade' }));
  expect(screen.getByRole('heading', { name: 'Aviso de privacidade' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));

  fireEvent.click(screen.getByRole('button', { name: 'Excluir minha conta' }));
  expect(screen.getByText(/somem também para os convidados/)).toBeInTheDocument();
  expect(screen.getByText(/não apaga backups no mesmo instante/)).toBeInTheDocument();
  const excluir = screen.getByRole('button', { name: /Excluir conta definitivamente/ });
  fireEvent.change(screen.getByLabelText(/Confirme com sua senha/i), { target: { value: 'segredo123' } });
  expect(excluir).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Digite EXCLUIR/i), { target: { value: 'EXCLUIR' } });
  expect(excluir).toBeEnabled();
  fireEvent.click(excluir);
  await waitFor(() => expect(onExcluirConta).toHaveBeenCalledWith('segredo123'));
});

test('exportação monta JSON completo sem senha/hash/token em nenhum nível', () => {
  const pacote = window.DocenteExportarDados.montarExportacao({
    usuario: { nome: 'Prof', email: 'prof@educar.rn.gov.br', papel: 'professor', token: 'segredo' },
    planos: [{ id: 'p1', tema: 'Frações', senha: 'x', aninhado: { hash: 'y', ok: 1 } }],
    turmas: [{ id: 't1', nome: '5º A' }],
    diario: [{ id: 'd1', texto: 'reflexão' }],
    compartilhamentos: [{ plano_id: 'p1', email: 'colega@educar.rn.gov.br', nivel: 'comentar' }],
    comentarios: [{ plano_id: 'p1', texto: 'bom plano' }],
    cienciaPrivacidade: { versao: '1.0', data: '2027-01-02T12:00:00.000Z' },
    fonte: 'teste',
    geradoEm: '2027-01-02T12:00:00.000Z'
  });
  expect(pacote.conta).toEqual({ nome: 'Prof', email: 'prof@educar.rn.gov.br', papel: 'professor' });
  expect(pacote.totais).toEqual({ planos: 1, turmas: 1, diario: 1, compartilhamentos: 1, comentarios: 1 });
  expect(pacote.ciencia_aviso_privacidade.versao).toBe('1.0');
  const texto = JSON.stringify(pacote);
  expect(texto).not.toContain('segredo');
  expect(texto).not.toMatch(/"(senha|hash|token)"/);
  expect(pacote.planos[0].aninhado).toEqual({ ok: 1 });
});
