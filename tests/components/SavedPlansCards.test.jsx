/**
 * Task 3 — página "Meus Planos de Aula": cards do PlainPlanListFallback
 * acessíveis por teclado + stats bento de carga horária.
 *
 * Render real em jsdom (flag OFF => PlainPlanListFallback), mesmos stubs de
 * window.* usados por __tests__/savedplans-filters.test.js.
 */
import React from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import axe from 'axe-core';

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

  test('título do card é <button type=button> focável, com anel e alvo ≥44px', () => {
    const { container } = renderPlans();
    const title = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });
    expect(title.tagName).toBe('BUTTON');
    expect(title).toHaveAttribute('type', 'button');
    // focável nativamente (não precisa de tabindex explícito; -1 seria removido)
    expect(title).not.toHaveAttribute('tabindex', '-1');
    title.focus();
    expect(title).toHaveFocus();
    expect(title.className).toContain('focus-visible:ring-2');
    // alvo ≥44px em classe min-h ÚNICA (48px; sem conflito de especificidade)
    expect(title.className).toContain('min-h-[48px]');
    expect(title.className).not.toContain('min-h-[44px]');
    expect(title.closest('[role="listitem"]')).not.toBeNull();
    expect(title.closest('[role="list"]')).not.toBeNull();
    // contêiner do card não é mais widget (role=button explícito sumiu)
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
  });

  test('nenhum widget/contêiner anintra elemento focável (axe nested-interactive)', () => {
    const { container } = renderPlans();
    const focusable = 'a[href], button, input, select, textarea, [tabindex]';
    const interactive = Array.from(
      container.querySelectorAll('button, [role="button"], a[href], [tabindex]')
    );
    expect(interactive.length).toBeGreaterThan(0);
    const offenders = interactive
      .filter((el) => el.querySelector(focusable))
      .map((el) => `${el.tagName}[${el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30)}]`);
    expect(offenders).toEqual([]);
  });

  test('axe-core 4.13: nenhuma violação na lista de cards (nested-interactive incluso)', async () => {
    renderPlans();
    const list = screen.getByRole('list', { name: 'Lista de planos de aula' });
    const results = await axe.run(list, {
      // color-contrast exige canvas, ausente no jsdom (regra coberta pelo
      // teste de contraste dos separadores).
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id} (${v.impact})`)).toEqual([]);
  });

  test('Enter e Espaço (nativos do <button>) e clique abrem o detalhe uma única vez', async () => {
    const { props } = renderPlans();
    const user = userEvent.setup();
    const title = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });

    title.focus();
    await user.keyboard('{Enter}');
    expect(props.viewPlanDetail).toHaveBeenCalledTimes(1);
    expect(props.viewPlanDetail).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));

    props.viewPlanDetail.mockClear();
    await user.keyboard(' ');
    expect(props.viewPlanDetail).toHaveBeenCalledTimes(1);

    props.viewPlanDetail.mockClear();
    await user.click(title);
    expect(props.viewPlanDetail).toHaveBeenCalledTimes(1);
  });

  test('clique do mouse no resto do card NÃO abre o detalhe (só o botão-título abre; sem nested-interactive)', () => {
    const { props } = renderPlans();
    const title = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });
    fireEvent.click(title.closest('[role="listitem"]').firstElementChild);
    expect(props.viewPlanDetail).not.toHaveBeenCalled();
    fireEvent.click(title);
    expect(props.viewPlanDetail).toHaveBeenCalledTimes(1);
    expect(props.viewPlanDetail).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));
  });

  test('botões internos (PDF/opções) não abrem o detalhe', () => {
    const { props } = renderPlans();
    // ordem da lista vem do sort "recentes" — localizar pelo card, não pelo índice
    const card = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });
    const firstCard = card.closest('[role="listitem"]');
    const pdfButton = within(firstCard).getByRole('button', { name: 'Baixar PDF do plano Abelha' });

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

describe('PlainPlanListFallback — cards altura fixa + clamp (Task 1: titulo-2 resumo-3)', () => {
  const LONG_TITLE =
    'Revolução Industrial e suas consequências sociais e econômicas no Brasil contemporâneo e no mundo globalizado atual em debate';
  const LONG_RESUMO =
    'Nesta aula os estudantes investigam as transformações provocadas pela Revolução Industrial, analisando fontes históricas, gráficos de produção e relatos de trabalhadores para compreender as mudanças sociais e econômicas que moldaram o mundo contemporâneo em que vivemos hoje.';
  const LONG_SERIE = '3º Ano do Ensino Fundamental — Turma Extraordinária Longa';

  function renderFixedCards() {
    return renderPlans({
      savedPlans: [
        { id: 'c1', tema: LONG_TITLE, disciplina: 'História', serie: LONG_SERIE, class_name: 'Turma A', data: '2026-10-24', duracao: '50 min', habilidades: [], visao_geral: LONG_RESUMO },
        { id: 'c2', tema: 'Plano curto', disciplina: 'Ciências', serie: '1º Ano', class_name: 'Turma B', data: '2026-10-23', duracao: '50 min', habilidades: [] },
      ],
    });
  }

  test('cards têm altura fixa igual (h-[312px] flex flex-col overflow-hidden)', () => {
    expect(LONG_TITLE.length).toBeGreaterThan(120);
    expect(LONG_RESUMO.length).toBeGreaterThan(200);
    const { container } = renderFixedCards();
    const articles = Array.from(container.querySelectorAll('article'));
    expect(articles).toHaveLength(2);
    articles.forEach((article) => {
      expect(article.className).toContain('h-[312px]');
      expect(article.className).toContain('plan-card-fixed');
      expect(article.className).toContain('flex');
      expect(article.className).toContain('flex-col');
      expect(article.className).toContain('overflow-hidden');
    });
    // mesma altura para conteúdos diferentes (sem CLS entre cards)
    expect(articles[0].className).toContain('h-[312px]');
    expect(articles[1].className).toContain('h-[312px]');
  });

  test('título com 120+ chars corta em 2 linhas (line-clamp-2, min-h 48px, a11y intacta)', () => {
    const { container } = renderFixedCards();
    const title = container.querySelector('#plan-title-c1');
    expect(title).not.toBeNull();
    expect(title.tagName).toBe('BUTTON');
    expect(title.className).toContain('line-clamp-2');
    expect(title.className).toContain('break-words');
    // min-h ÚNICO de 48px (ruling: 48≥44 cumpre a11y; sem min-h-[44px] conflitante)
    expect(title.className).toContain('min-h-[48px]');
    expect(title.className).not.toContain('min-h-[44px]');
    const minHPx = Number(title.className.match(/min-h-\[(\d+)px\]/)[1]);
    expect(minHPx).toBeGreaterThanOrEqual(44);
    // aria-label congelado intacto
    expect(title).toHaveAttribute('aria-label', `Ver detalhes do plano ${LONG_TITLE}`);
  });

  test('resumo com 200+ chars corta em 3 linhas (line-clamp-3, min-h 66px)', () => {
    renderFixedCards();
    const resumo = screen.getByText(LONG_RESUMO);
    expect(resumo.tagName).toBe('P');
    expect(resumo.className).toContain('line-clamp-3');
    expect(resumo.className).not.toContain('line-clamp-2');
    expect(resumo.className).toContain('leading-[22px]');
    expect(resumo.className).toContain('min-h-[66px]');
    expect(resumo.className).toContain('break-words');
    expect(resumo.className).toContain('overflow-hidden');
  });

  test('card sem visao_geral mantém a mesma altura fixa (espaço reservado, sem CLS)', () => {
    const { container } = renderFixedCards();
    const articles = Array.from(container.querySelectorAll('article'));
    expect(articles).toHaveLength(2);
    const shortCard = container.querySelector('#plan-title-c2').closest('article');
    expect(shortCard.textContent).not.toContain(LONG_RESUMO);
    expect(shortCard.className).toContain('h-[312px]');
    expect(shortCard.className).toContain('plan-card-fixed');
  });

  test('card sem visao_geral reserva o miolo com placeholder aria-hidden (ritmo interno)', () => {
    const { container } = renderFixedCards();
    const shortCard = container.querySelector('#plan-title-c2').closest('article');
    // um único slot de resumo: placeholder vazio, fora da a11y tree, com as
    // mesmas classes de clamp/min-h do resumo real
    const slots = shortCard.querySelectorAll('p');
    expect(slots).toHaveLength(1);
    const slot = slots[0];
    expect(slot).toHaveAttribute('aria-hidden', 'true');
    expect(slot.textContent).toBe('');
    expect(slot.className).toContain('line-clamp-3');
    expect(slot.className).toContain('leading-[22px]');
    expect(slot.className).toContain('min-h-[66px]');
    expect(slot.className).toContain('break-words');
    expect(slot.className).toContain('overflow-hidden');
    // footer continua ancorado no fim do card (mt-auto) com o miolo reservado
    expect(shortCard.querySelector('.mt-auto')).not.toBeNull();
  });

  test('série mantém truncate (sem estourar o card)', () => {
    renderFixedCards();
    const serie = screen.getByText(LONG_SERIE);
    expect(serie.className).toContain('truncate');
  });
});
