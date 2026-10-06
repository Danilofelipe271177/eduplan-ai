/**
 * Task 3 — página "Meus Planos de Aula": cards do PlainPlanListFallback
 * acessíveis por teclado + stats bento de carga horária.
 *
 * Render real em jsdom (flag OFF => PlainPlanListFallback), mesmos stubs de
 * window.* usados por __tests__/savedplans-filters.test.js.
 */
import React from 'react';
import { render, screen, fireEvent, cleanup, createEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom';

global.React = React;

// utils de data compartilhados (window.parsePlanDate/formatPlanDate/...)
require('../../app/static/js/utils/plan-date.js');

window.PageHero = function PageHeroStub(props) {
  return React.createElement('div', null, props.title);
};

require('../../public/static/js/views/SavedPlans.jsx');

const noop = () => {};

const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', class_name: 'Turma A', data: 'lixo', duracao: '50 min', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: '2026-10-24', duracao: '50 min', habilidades: [] },
];

function baseProps(overrides) {
  return Object.assign(
    {
      currentView: 'planos',
      setCurrentView: noop,
      savedPlans: PLANS,
      setSavedPlans: noop,
      savedPlansSearch: '',
      setSavedPlansSearch: noop,
      savedPlansFilterDisc: 'todas',
      setSavedPlansFilterDisc: noop,
      savedPlansFilterClass: 'todas',
      setSavedPlansFilterClass: noop,
      savedPlansSort: 'recentes',
      setSavedPlansSort: noop,
      savedPlansDateFilter: 'todos',
      setSavedPlansDateFilter: noop,
      classesList: [{ id: 'a', name: 'Turma A' }, { id: 'b', name: 'Turma B' }],
      activeDropdownPlanId: null,
      setActiveDropdownPlanId: noop,
      viewPlanDetail: jest.fn(),
      setActivePlanView: noop,
      handleOpenEditPlan: noop,
      setSharePlanModal: noop,
      setDeleteConfirmPlan: noop,
      setIsBackupModalOpen: noop,
      exportPlanToA4PDF: jest.fn(),
      getSubjectColors: () => ({ border: '', bg: '', text: '', icon: 'school' }),
      NEW_FILTERS_ENABLED: false,
    },
    overrides
  );
}

function renderPlans(overrides) {
  const props = baseProps(overrides);
  const utils = render(React.createElement(window.SavedPlans, props));
  return { ...utils, props };
}

afterEach(cleanup);

describe('SavedPlans — stats bento de carga horária (Task 3)', () => {
  test('aceita o formato "<n> min" gravado por app.jsx e não mostra 0', () => {
    renderPlans();
    const carga = screen.getByText(/^\d+ Horas\/Aula$/);
    // 2 planos x 50 min = 100 min -> 2 Horas/Aula (antes: regex só cobria
    // "minutos", o bento mostrava 0 Horas/Aula).
    expect(carga).toHaveTextContent('2 Horas/Aula');
    expect(carga).not.toHaveTextContent(/^0 Horas\/Aula$/);
  });

  test('mantém o formato legado "2 Aulas (100 minutos)"', () => {
    renderPlans({
      savedPlans: [
        { id: 'p9', tema: 'Cacto', disciplina: 'História', serie: '2º Ano', class_name: 'Turma A', data: '2026-10-22', duracao: '2 Aulas (100 minutos)', habilidades: [] },
      ],
    });
    expect(screen.getByText(/^\d+ Horas\/Aula$/)).toHaveTextContent('2 Horas/Aula');
  });
});

describe('PlainPlanListFallback — cards acessíveis por teclado (Task 3)', () => {
  test('estrutura de lista preservada: role=list com filhos listitem', () => {
    renderPlans();
    expect(screen.getByRole('list', { name: 'Lista de planos de aula' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(PLANS.length);
  });

  test('card raiz é focável (tabIndex 0), role=button e aria-label com o tema', () => {
    renderPlans();
    const card = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });
    expect(card).toHaveAttribute('tabindex', '0');
    expect(card.className).toContain('focus-visible:ring-2');
    expect(card.closest('[role="listitem"]')).not.toBeNull();
    expect(card.closest('[role="list"]')).not.toBeNull();
  });

  test('Enter e Espaço abrem o detalhe; Espaço tem preventDefault', () => {
    const { props } = renderPlans();
    const card = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });

    fireEvent.keyDown(card, { key: 'Enter' });
    expect(props.viewPlanDetail).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));

    props.viewPlanDetail.mockClear();
    const spaceEvent = createEvent.keyDown(card, { key: ' ' });
    fireEvent(card, spaceEvent);
    expect(props.viewPlanDetail).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));
    expect(spaceEvent.defaultPrevented).toBe(true);
  });

  test('botões internos (PDF/opções) não abrem o detalhe', () => {
    const { props } = renderPlans();
    // ordem da lista vem do sort "recentes" — localizar pelo card, não pelo índice
    const card = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });
    const firstCard = card.closest('[role="listitem"]');
    const pdfButton = within(firstCard).getByRole('button', { name: 'Baixar PDF (.pdf)' });

    fireEvent.click(pdfButton);
    expect(props.exportPlanToA4PDF).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));
    expect(props.viewPlanDetail).not.toHaveBeenCalled();

    fireEvent.keyDown(pdfButton, { key: 'Enter' });
    expect(props.viewPlanDetail).not.toHaveBeenCalled();
  });

  test('separadores • são aria-hidden com cor de texto acessível (≥4.5:1)', () => {
    const { container } = renderPlans();
    const bullets = Array.from(container.querySelectorAll('span')).filter(
      (el) => el.textContent.trim() === '•'
    );
    expect(bullets.length).toBeGreaterThanOrEqual(4);
    bullets.forEach((bullet) => expect(bullet).toHaveAttribute('aria-hidden', 'true'));

    const list = screen.getByRole('list', { name: 'Lista de planos de aula' });
    const listSeparators = Array.from(list.querySelectorAll('span')).filter(
      (el) => el.textContent.trim() === '•'
    );
    expect(listSeparators.length).toBeGreaterThanOrEqual(4);
    listSeparators.forEach((separator) => {
      // text-muted-foreground (#475569) tem 7.58:1 sobre branco.
      expect(separator.className).toContain('text-muted-foreground');
      expect(separator.className).not.toContain('text-border');
    });
  });

  test('nenhum card renderiza "Invalid Date" (formatter seguro da página)', () => {
    const { container } = renderPlans();
    expect(container.textContent).not.toContain('Invalid Date');
    expect(container.textContent).toContain('24/10/2026');
  });
});
