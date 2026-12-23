import React from 'react';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
require('../../app/static/js/components/ModalBase.jsx');
require('../../app/static/js/components/CompartilharPlanoModal.jsx');
require('../../app/static/js/components/PlanOptionsModal.jsx');

const plan = { id: 'p1', tema: 'Frações equivalentes' };

function contaMock() {
  return {
    emailInstitucionalValido: (e) => /^[^\s@]+@educar\.rn\.gov\.br$/.test(String(e || '').trim().toLowerCase()),
    listarCompartilhamentos: jest.fn(() => Promise.resolve({
      ok: true,
      compartilhamentos: [
        { email: 'maria@educar.rn.gov.br', nome: 'Maria Souza', nivel: 'editar', pendente: false },
        { email: 'joao@educar.rn.gov.br', nome: '', nivel: 'visualizar', pendente: true }
      ]
    })),
    compartilhar: jest.fn(() => Promise.resolve({
      ok: true, compartilhamento: { email: 'ana@educar.rn.gov.br', nivel: 'comentar', pendente: true }
    })),
    removerAcesso: jest.fn(() => Promise.resolve({ ok: true })),
    listarComentarios: jest.fn(() => Promise.resolve({
      ok: true,
      comentarios: [{ id: 'c1', autor_id: 'u2', autor_nome: 'Maria Souza', texto: 'Ótimo plano!', criado_em: '2026-12-23T10:00:00Z' }]
    })),
    comentar: jest.fn(() => Promise.resolve({ ok: true })),
    excluirComentario: jest.fn(() => Promise.resolve({ ok: true }))
  };
}

afterEach(cleanup);

describe('CompartilharPlanoModal — níveis estilo Google Docs', () => {
  test('lista quem tem acesso com nível e convite pendente', async () => {
    const conta = contaMock();
    render(React.createElement(window.CompartilharPlanoModal, {
      plan, onClose: jest.fn(), conta
    }));
    expect(await screen.findByText('Maria Souza')).toBeInTheDocument();
    expect(screen.getByText(/convite pendente/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Nível de maria@educar/)).toHaveValue('editar');
  });

  test('convidar exige e-mail institucional e manda o nível escolhido', async () => {
    const conta = contaMock();
    render(React.createElement(window.CompartilharPlanoModal, {
      plan, onClose: jest.fn(), conta, showNotification: jest.fn()
    }));
    await screen.findByText('Maria Souza');
    const botao = screen.getByRole('button', { name: 'Compartilhar' });
    fireEvent.change(screen.getByLabelText('E-mail institucional'),
      { target: { value: 'ana@gmail.com' } });
    expect(botao).toBeDisabled();
    fireEvent.change(screen.getByLabelText('E-mail institucional'),
      { target: { value: 'ana@educar.rn.gov.br' } });
    fireEvent.change(screen.getByLabelText('Nível de acesso'),
      { target: { value: 'comentar' } });
    expect(botao).toBeEnabled();
    fireEvent.click(botao);
    await waitFor(() => expect(conta.compartilhar)
      .toHaveBeenCalledWith('p1', 'ana@educar.rn.gov.br', 'comentar'));
    expect(await screen.findByText(/vale quando a pessoa criar a conta/)).toBeInTheDocument();
  });

  test('remover acesso chama a ponte', async () => {
    const conta = contaMock();
    render(React.createElement(window.CompartilharPlanoModal, {
      plan, onClose: jest.fn(), conta
    }));
    await screen.findByText('Maria Souza');
    fireEvent.click(screen.getByRole('button', { name: /Remover acesso de maria/ }));
    await waitFor(() => expect(conta.removerAcesso)
      .toHaveBeenCalledWith('p1', 'maria@educar.rn.gov.br'));
  });

  test('ponte antiga: erro claro de ativação, sem quebrar o modal', async () => {
    const conta = contaMock();
    conta.listarCompartilhamentos = jest.fn(() => Promise.reject(
      new Error('O compartilhamento ainda não foi ativado no servidor. É preciso atualizar o script-ponte (nova versão) para liberar.')));
    render(React.createElement(window.CompartilharPlanoModal, {
      plan, onClose: jest.fn(), conta
    }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/ainda não foi ativado/);
  });
});

describe('PlanOptionsModal — leitura sem edição', () => {
  function propsComNivel(nivel) {
    return {
      plan: { ...plan, _compartilhamento: { nivel, donoNome: 'Maria' } },
      onClose: jest.fn(), onViewDetail: jest.fn(), onEdit: jest.fn(),
      onExportPDF: jest.fn(), onShare: jest.fn(), onDelete: jest.fn(),
      onCompartilharProfessores: jest.fn()
    };
  }

  test('visualizar: sem Editar, sem Deletar, sem gerenciar acesso', () => {
    render(React.createElement(window.PlanOptionsModal, propsComNivel('visualizar')));
    expect(screen.getByRole('button', { name: /Visualizar Plano/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar Plano/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Deletar Plano/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Compartilhar com professores/ })).not.toBeInTheDocument();
  });

  test('editar: edita, mas não deleta nem gerencia acesso', () => {
    render(React.createElement(window.PlanOptionsModal, propsComNivel('editar')));
    expect(screen.getByRole('button', { name: /Editar Plano/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Deletar Plano/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Compartilhar com professores/ })).not.toBeInTheDocument();
  });

  test('dono: compartilha com professores e deleta', () => {
    const props = {
      plan, onClose: jest.fn(), onViewDetail: jest.fn(), onEdit: jest.fn(),
      onExportPDF: jest.fn(), onShare: jest.fn(), onDelete: jest.fn(),
      onCompartilharProfessores: jest.fn()
    };
    render(React.createElement(window.PlanOptionsModal, props));
    fireEvent.click(screen.getByRole('button', { name: /Compartilhar com professores/ }));
    expect(props.onCompartilharProfessores).toHaveBeenCalledWith(plan);
  });
});

describe('ComentariosPlano', () => {
  test('quem pode comentar escreve; visualizador só lê', async () => {
    const conta = contaMock();
    const { rerender } = render(React.createElement(window.ComentariosPlano, {
      plan, podeComentar: true, usuarioId: 'u1', conta
    }));
    expect(await screen.findByText('Ótimo plano!')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Escrever comentário'),
      { target: { value: 'Concordo!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comentar' }));
    await waitFor(() => expect(conta.comentar).toHaveBeenCalledWith('p1', 'Concordo!'));

    rerender(React.createElement(window.ComentariosPlano, {
      plan, podeComentar: false, usuarioId: 'u1', conta
    }));
    expect(screen.queryByLabelText('Escrever comentário')).not.toBeInTheDocument();
    expect(screen.getByText(/somente|visualização/)).toBeInTheDocument();
  });
});
