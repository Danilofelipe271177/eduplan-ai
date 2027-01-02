/**
 * Selo Matriz EDM (MEC) no card do Conector Transversal Computação
 * (aprovado por Danilo em 2027-01-01): selo + objeto de aprendizagem
 * só nas 109 da matriz, ranking intacto — nenhuma habilidade sobe
 * ou desce, e fora das 109 o card fica como hoje, sem buraco.
 */
import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';
import fs from 'fs';
import path from 'path';

global.React = React;
window.ModalBase = function ModalBaseStub({ children, labelledBy }) {
  return React.createElement('div', { role: 'dialog', 'aria-labelledby': labelledBy }, children);
};
require('../../app/static/js/utils/matriz-edm.js');
window.__matrizEdmDados = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', '..', 'app/static/matriz-edm-mec-2026.json'), 'utf8'));
require('../../app/static/js/utils/grafo-derivado.js');
window.__grafoDerivadoDados = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', '..', 'app/static/grafo-derivado.json'), 'utf8'));
require('../../app/static/js/components/ComputacaoConnectorModal.jsx');

afterEach(() => cleanup());

const sugestoes = [
  {
    skill: { codigo: 'EF03CO10RN', habilidade: 'Habilidade RN fora da matriz.' },
    conectaCom: ['EF05LP01'],
  },
  {
    skill: { codigo: 'EF05CO08', habilidade: 'Avaliar a confiabilidade de informações.' },
    conectaCom: ['EF05LP01'],
  },
  {
    skill: { codigo: 'EI03CO01', habilidade: 'Habilidade de EI fora da matriz.' },
    conectaCom: [],
  },
];

function renderModal(props) {
  return render(React.createElement(window.ComputacaoConnectorModal, Object.assign({
    open: true,
    onClose: jest.fn(),
    suggestions: sugestoes,
    loading: false,
    error: null,
    basketCount: 1,
    onAdd: jest.fn(),
    onAddAll: jest.fn(),
    onRegenerate: jest.fn(),
  }, props || {})));
}

test('selo e objeto só na habilidade das 109, ordem das sugestões intacta', async () => {
  const { container } = renderModal();
  expect(await screen.findByText('Matriz EDM (MEC)')).toBeInTheDocument();
  expect(screen.getByText(
    'Objeto de aprendizagem: Pesquisa e avaliação de informações')).toBeInTheDocument();
  expect(screen.getAllByText('Matriz EDM (MEC)')).toHaveLength(1);
  const codigos = [...container.querySelectorAll('.connector-card')]
    .map((card) => card.getAttribute('data-code'));
  expect(codigos).toEqual(['EF03CO10RN', 'EF05CO08', 'EI03CO01']);
  expect(screen.getByText(/recorte avaliativo sobre 109 das/)).toBeInTheDocument();
  expect(screen.getByText(/não muda a\s+ordem das sugestões/)).toBeInTheDocument();
});

test('sem nenhuma habilidade da matriz, sem selo, sem objeto e sem nota', async () => {
  renderModal({ suggestions: [sugestoes[0], sugestoes[2]] });
  expect(await screen.findByText('EF03CO10RN')).toBeInTheDocument();
  expect(screen.queryByText('Matriz EDM (MEC)')).not.toBeInTheDocument();
  expect(screen.queryByText(/Objeto de aprendizagem:/)).not.toBeInTheDocument();
  expect(screen.queryByText(/recorte avaliativo/)).not.toBeInTheDocument();
});

test('explicação do grafo só com relação oficial, ranking intacto', async () => {
  const { container } = renderModal({
    suggestions: [
      // Cesta de Computação no mesmo eixo: explica com fonte.
      { skill: { codigo: 'EF09CO07', habilidade: 'Cultura digital.' },
        conectaCom: ['EF05CO08'] },
      // Cesta de LP sem relação oficial: nenhum texto inventado.
      { skill: { codigo: 'EF05CO08', habilidade: 'Avaliar informações.' },
        conectaCom: ['EF05LP01'] },
    ],
    basketCount: 2,
  });
  const explicacoes = await screen.findAllByText(/conecta porque:/);
  expect(explicacoes).toHaveLength(1);
  expect(explicacoes[0].textContent).toContain('mesmo eixo do conhecimento');
  expect(explicacoes[0].textContent).toContain('com EF05CO08');
  const codigos = [...container.querySelectorAll('.connector-card')]
    .map((card) => card.getAttribute('data-code'));
  expect(codigos).toEqual(['EF09CO07', 'EF05CO08']);
});
