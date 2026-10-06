/**
 * Task 3 — Toast acessível: região live para leitores de tela.
 */
import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';

const fs = require('fs');
const path = require('path');

global.React = React;
require('../../app/static/js/components/Toast.jsx');

afterEach(cleanup);

describe('Toast — feedback acessível (Task 3)', () => {
  test('raiz é role=status com aria-live=polite', () => {
    render(React.createElement(window.Toast, { toastMessage: 'Plano salvo com sucesso' }));
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Plano salvo com sucesso');
  });

  test('sem mensagem não renderiza nada', () => {
    const { container } = render(React.createElement(window.Toast, { toastMessage: '' }));
    expect(container).toBeEmptyDOMElement();
  });

  test('Toast.jsx: raiz, app/ e public/ byte-idênticos', () => {
    const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
    const pub = read('public/static/js/components/Toast.jsx');
    expect(pub).toBe(read('app/static/js/components/Toast.jsx'));
    expect(read('Toast.jsx')).toBe(pub);
  });
});
