/**
 * Fase 1 conta DocenteIA: telas Entrar/Criar conta/Recuperar ligadas
 * à ponte (DocenteConta mockado — nenhum e-mail real).
 */
import React from 'react';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
window.ModalBase = function ModalBase({ children, labelledBy }) {
  return <div role="dialog" aria-labelledby={labelledBy}>{children}</div>;
};
require('../../app/static/js/components/LoginModal.jsx');

afterEach(cleanup);

function montar(contaMock) {
  window.DocenteConta = Object.assign({
    emailInstitucionalValido: (e) => /^[^\s@]+@educar\.rn\.gov\.br$/.test(String(e || '').trim().toLowerCase()),
    login: jest.fn(), cadastrar: jest.fn(), confirmar: jest.fn(),
    recuperar: jest.fn(), redefinir: jest.fn(), reenviarCodigo: jest.fn()
  }, contaMock || {});
  const props = {
    isLoginModalOpen: true,
    setIsLoginModalOpen: jest.fn(),
    onLoginSuccess: jest.fn(),
    showNotification: jest.fn()
  };
  render(React.createElement(window.LoginModal, props));
  return props;
}

test('tela Entrar: e-mail pessoal é recusado na tela, sem chamar a ponte', () => {
  montar();
  expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/E-mail institucional/i),
    { target: { value: 'prof@gmail.com' } });
  expect(screen.getByText(/Use seu e-mail institucional/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Entrar$/ })).toBeDisabled();
  expect(window.DocenteConta.login).not.toHaveBeenCalled();
});

test('login com sucesso fecha o modal e avisa o app', async () => {
  const usuario = { id: 'u1', email: 'prof@educar.rn.gov.br', nome: 'Prof' };
  const props = montar({ login: jest.fn().mockResolvedValue({ ok: true, usuario }) });
  fireEvent.change(screen.getByLabelText(/E-mail institucional/i),
    { target: { value: 'prof@educar.rn.gov.br' } });
  fireEvent.change(screen.getByLabelText(/^Senha$/i), { target: { value: 'segredo123' } });
  fireEvent.click(screen.getByRole('button', { name: /^Entrar$/ }));
  await waitFor(() => expect(props.onLoginSuccess).toHaveBeenCalledWith(usuario));
  expect(props.setIsLoginModalOpen).toHaveBeenCalledWith(false);
});

test('senha errada mostra erro genérico e mantém o modal aberto', async () => {
  const props = montar({
    login: jest.fn().mockRejectedValue(new Error('E-mail ou senha incorretos.'))
  });
  fireEvent.change(screen.getByLabelText(/E-mail institucional/i),
    { target: { value: 'prof@educar.rn.gov.br' } });
  fireEvent.change(screen.getByLabelText(/^Senha$/i), { target: { value: 'errada123' } });
  fireEvent.click(screen.getByRole('button', { name: /^Entrar$/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  expect(props.setIsLoginModalOpen).not.toHaveBeenCalledWith(false);
});

test('criar conta leva à confirmação por código', async () => {
  montar({ cadastrar: jest.fn().mockResolvedValue({ ok: true, mensagem: 'código enviado' }) });
  fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
  expect(screen.getByRole('heading', { name: 'Criar conta' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Nome completo/i), { target: { value: 'Prof Teste' } });
  fireEvent.change(screen.getByLabelText(/E-mail institucional/i),
    { target: { value: 'prof@educar.rn.gov.br' } });
  fireEvent.change(screen.getByLabelText(/Senha \(mínimo/i), { target: { value: 'segredo123' } });
  fireEvent.change(screen.getByLabelText(/Confirmar senha/i), { target: { value: 'segredo123' } });
  fireEvent.click(screen.getByRole('button', { name: /^Criar conta$/ }));
  expect(await screen.findByRole('heading', { name: 'Confirmar código' })).toBeInTheDocument();
  expect(screen.getByLabelText(/Código de 6 dígitos/i)).toBeInTheDocument();
});

test('esqueci minha senha leva à redefinição com código', async () => {
  montar({ recuperar: jest.fn().mockResolvedValue({ ok: true, mensagem: 'código enviado' }) });
  fireEvent.click(screen.getByRole('button', { name: 'Esqueci minha senha' }));
  fireEvent.change(screen.getByLabelText(/E-mail institucional/i),
    { target: { value: 'prof@educar.rn.gov.br' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }));
  expect(await screen.findByRole('heading', { name: 'Redefinir senha' })).toBeInTheDocument();
});
