/**
 * Modal de habilidade compacto azul (prévia aprovada por Danilo em
 * 2026-12-26): texto oficial sem caixa, metadados em faixa,
 * objetivos numerados, comentários recolhíveis e ações intactas.
 */
import React from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;
window.ModalBase = function ModalBaseStub({ children, labelledBy }) {
  return React.createElement('div', { role: 'dialog', 'aria-labelledby': labelledBy }, children);
};
require('../../app/static/js/components/SkillDetailModal.jsx');

afterEach(() => cleanup());

const habilidade = {
  codigo: 'EF01CO04',
  componente: 'Computação',
  tag: 'BNCC Computação',
  etapa: 'Ensino Fundamental',
  habilidade: 'Reconhecer o que é a informação.',
  unidade_tematica: 'Mundo Digital',
  objeto_conhecimento: 'Conteúdo Curricular',
  eixo: 'Mundo Digital',
  conteudo_complementar: {
    fonte: 'eduplan_complementar',
    objetivos_aprendizagem: '• Primeiro objetivo.\n• Segundo objetivo.',
    comentarios: 'Comentário complementar de exemplo.'
  }
};

function renderModal(props) {
  return render(React.createElement(window.SkillDetailModal, Object.assign({
    isModalOpen: true,
    activeSkillModal: habilidade,
    setIsModalOpen: jest.fn(),
    showNotification: jest.fn(),
    toggleBasket: jest.fn(),
    basket: [],
    formatGradeLabel: () => '1º Ano (EF)',
    cleanAndFormatSkillText: (texto) => [texto]
  }, props || {})));
}

test('mostra código, texto oficial, metadados e objetivos numerados', () => {
  const { container } = renderModal();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByText('EF01CO04')).toBeInTheDocument();
  expect(screen.queryByText('Mapa de Foco')).not.toBeInTheDocument();
  expect(screen.getByText('Reconhecer o que é a informação.')).toBeInTheDocument();
  expect(screen.getByText('Unidade Temática')).toBeInTheDocument();
  expect(screen.getByText('Objeto de Conhecimento')).toBeInTheDocument();
  expect(screen.getByText('Eixo do conhecimento')).toBeInTheDocument();
  const itens = container.querySelectorAll('.skill-modal__objectives ol li');
  expect(itens).toHaveLength(2);
  expect(itens[0].textContent).toBe('Primeiro objetivo.');
});

test('comentários recolhem e expandem pelo botão', () => {
  renderModal();
  const toggle = screen.getByRole('button', { name: /Comentários Pedagógicos/ });
  expect(screen.getByText('Comentário complementar de exemplo.')).toBeInTheDocument();
  fireEvent.click(toggle);
  expect(screen.queryByText('Comentário complementar de exemplo.')).not.toBeInTheDocument();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  expect(screen.getByText('Comentário complementar de exemplo.')).toBeInTheDocument();
});

test('fechar tem rótulo e incluir no plano segue funcionando', () => {
  const setIsModalOpen = jest.fn();
  const toggleBasket = jest.fn();
  renderModal({ setIsModalOpen, toggleBasket });
  fireEvent.click(screen.getByRole('button', { name: 'Fechar detalhes da habilidade' }));
  expect(setIsModalOpen).toHaveBeenCalledWith(false);
  fireEvent.click(screen.getByRole('button', { name: /Incluir no Plano de Aula/ }));
  expect(toggleBasket).toHaveBeenCalledWith('EF01CO04');
});

test('matriz EDM: bloco com objeto, eixo cognitivo e descritor nas 109', async () => {
  window.loadMatrizEdm = () => Promise.resolve({});
  window.matrizEdmDaHabilidade = () => ({
    etapa: 'Anos Iniciais do Ensino Fundamental',
    celulas: [{
      objeto: 'Pesquisa e avaliação de informações',
      eixo_conhecimento: 'Cultura Digital',
      eixo_cognitivo: 'Avaliar',
      enunciado: 'Avaliar a confiabilidade de uma informação, considerando fonte, autoria, propósito e evidências.',
      tipo: 'desdobramento_e_complemento',
      referencia_normativa: 'CNE/CEB nº 2/2025, art. 33, § único, III'
    }],
    descritores: [{
      codigo: 'AI-PA04', eixo_cognitivo: 'Avaliar', complexidade: 'Alta',
      descritor: 'Julgar se as evidências sustentam uma afirmação.',
      contexto: 'Comparação de notícias sobre um mesmo tema.',
      evidencia_esperada: 'Seleciona o julgamento fundamentado sobre a confiabilidade.',
      tipo: 'desdobramento_e_complemento',
      referencia_normativa: 'CNE/CEB nº 2/2025, art. 33, § único, III'
    }]
  });
  renderModal();
  expect(await screen.findByText('Na Matriz de Competências Digitais e Midiáticas')).toBeInTheDocument();
  expect(screen.getByText('Pesquisa e avaliação de informações')).toBeInTheDocument();
  expect(screen.getByText(/fonte, autoria, propósito e evidências/)).toBeInTheDocument();
  expect(screen.getByText(/AI-PA04/)).toBeInTheDocument();
  expect(screen.getByText(/complexidade do descritor: Alta/)).toBeInTheDocument();
  delete window.loadMatrizEdm;
  delete window.matrizEdmDaHabilidade;
});

test('matriz EDM: fora das 109 nenhum bloco aparece', async () => {
  window.loadMatrizEdm = () => Promise.resolve({});
  window.matrizEdmDaHabilidade = () => null;
  renderModal();
  await screen.findByText('EF01CO04');
  expect(screen.queryByText('Na Matriz de Competências Digitais e Midiáticas')).not.toBeInTheDocument();
  delete window.loadMatrizEdm;
  delete window.matrizEdmDaHabilidade;
});

test('sem conteúdo complementar: sem seções vazias nem título órfão', () => {
  const semComplementar = Object.assign({}, habilidade);
  delete semComplementar.conteudo_complementar;
  renderModal({ activeSkillModal: semComplementar });
  expect(screen.getByText('Reconhecer o que é a informação.')).toBeInTheDocument();
  expect(screen.queryByText(/Objetivos de Aprendizagem/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Comentários Pedagógicos/)).not.toBeInTheDocument();
  expect(screen.queryByText(/BNCC \/ MEC/)).not.toBeInTheDocument();
});
