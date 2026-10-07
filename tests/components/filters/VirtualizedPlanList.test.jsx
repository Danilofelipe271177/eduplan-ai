/**
 * Task 3 — VirtualizedPlanList: cards acessíveis por teclado, separadores
 * `•` ocultos para leitores de tela e datas sempre formatadas (sem
 * "Invalid Date").
 *
 * O virtualizer é substituído por um stub determinístico: o jsdom não tem
 * ResizeObserver/layout, então o @tanstack/react-virtual real não renderiza
 * itens no ambiente de teste.
 */
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import axe from 'axe-core';

jest.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: (options) => ({
    getVirtualItems: () =>
      Array.from({ length: options.count }, (_, i) => ({
        index: i,
        key: i,
        start: i * 150,
        size: 150,
        end: (i + 1) * 150,
      })),
    getTotalSize: () => options.count * 150,
  }),
}));

import VirtualizedPlanList from '../../../app/static/js/components/filters/VirtualizedPlanList';

// Datas: inválida ('lixo'), legada sem data ('Editado ontem'), ISO e created_at.
const PLANS = [
  { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', duracao: '50 min', data: 'lixo', habilidades: [] },
  { id: 'p2', tema: 'Baleia', disciplina: 'Ciências', serie: '1º Ano', duracao: '100 min', data: '2026-10-24', habilidades: ['EF07CI07'] },
  { id: 'p3', tema: 'Cacto', disciplina: 'História', serie: '2º Ano', duracao: '2 Aulas (100 minutos)', created_at: '2026-10-22', habilidades: [] },
  { id: 'p4', tema: 'Duna', disciplina: 'Matemática', serie: '1º Ano', duracao: '50 min', data: 'Editado ontem', habilidades: [] },
];

const noop = () => {};

function renderList(overrides = {}) {
  const props = Object.assign(
    {
      plans: PLANS,
      onViewDetail: jest.fn(),
      onExportPDF: jest.fn(),
      getSubjectColors: () => ({ border: '', bg: '', text: '', icon: 'school' }),
      onOpenOptions: jest.fn(),
    },
    overrides
  );
  const utils = render(<VirtualizedPlanList {...props} />);
  return { ...utils, props };
}

function cardSeparators(container) {
  return Array.from(container.querySelectorAll('span')).filter((el) => el.textContent.trim() === '•');
}

afterEach(cleanup);

describe('VirtualizedPlanList — Task 3 (cards, datas e separadores)', () => {
  test('estrutura de lista preservada: role=list com filhos listitem', () => {
    const { container } = renderList();
    expect(screen.getByRole('list', { name: 'Lista de planos de aula' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(PLANS.length);
  });

  test('título do card é <button type=button> focável, com anel e alvo ≥44px', () => {
    const { container } = renderList();
    const title = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });
    expect(title.tagName).toBe('BUTTON');
    expect(title).toHaveAttribute('type', 'button');
    // focável nativamente (não precisa de tabindex explícito; -1 seria removido)
    expect(title).not.toHaveAttribute('tabindex', '-1');
    title.focus();
    expect(title).toHaveFocus();
    expect(title.className).toContain('focus-visible:ring-2');
    expect(title.className).toContain('min-h-[44px]');
    expect(title.closest('[role="listitem"]')).not.toBeNull();
    // o contêiner do card deixou de ser widget (axe: childrenPresentational
    // escondia os metadados do plano da árvore de acessibilidade).
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
  });

  test('nenhum widget/contêiner anintra elemento focável (axe nested-interactive)', () => {
    const { container } = renderList();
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

  test('axe-core 4.13: nenhuma violação no card renderizado (nested-interactive incluso)', async () => {
    const { container } = renderList();
    const results = await axe.run(container, {
      // color-contrast exige canvas, ausente no jsdom (regra coberta pelo
      // teste de contraste dos separadores).
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id} (${v.impact})`)).toEqual([]);
  });

  test('Enter e Espaço (nativos do <button>) e clique abrem o detalhe uma única vez', async () => {
    const { props } = renderList();
    const user = userEvent.setup();
    const title = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });

    title.focus();
    await user.keyboard('{Enter}');
    expect(props.onViewDetail).toHaveBeenCalledTimes(1);
    expect(props.onViewDetail).toHaveBeenCalledWith(PLANS[0]);

    props.onViewDetail.mockClear();
    await user.keyboard(' ');
    expect(props.onViewDetail).toHaveBeenCalledTimes(1);

    props.onViewDetail.mockClear();
    await user.click(title);
    expect(props.onViewDetail).toHaveBeenCalledTimes(1);
  });

  test('clique do mouse no resto do card NÃO abre o detalhe (só o botão-título abre; sem nested-interactive)', () => {
    const { props } = renderList();
    const listitem = screen.getAllByRole('listitem')[0];
    fireEvent.click(listitem.firstElementChild);
    expect(props.onViewDetail).not.toHaveBeenCalled();
    // o botão-título continua sendo o único ponto de abertura
    fireEvent.click(screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' }));
    expect(props.onViewDetail).toHaveBeenCalledTimes(1);
    expect(props.onViewDetail).toHaveBeenCalledWith(PLANS[0]);
  });

  test('botões internos (PDF/opções) não abrem o detalhe', () => {
    const { props } = renderList();
    const pdfButton = screen.getByRole('button', { name: 'Baixar PDF do plano Abelha' });
    const optionsButton = screen.getByRole('button', { name: 'Mais opções para Abelha' });

    fireEvent.click(pdfButton);
    expect(props.onExportPDF).toHaveBeenCalledWith(PLANS[0]);
    expect(props.onViewDetail).not.toHaveBeenCalled();

    fireEvent.keyDown(pdfButton, { key: 'Enter' });
    expect(props.onViewDetail).not.toHaveBeenCalled();

    fireEvent.click(optionsButton);
    expect(props.onOpenOptions).toHaveBeenCalledWith(PLANS[0]);
    expect(props.onViewDetail).not.toHaveBeenCalled();
  });

  test('separadores • são aria-hidden com cor de texto acessível (≥4.5:1)', () => {
    const { container } = renderList();
    const separators = cardSeparators(container);
    expect(separators.length).toBeGreaterThanOrEqual(4);
    separators.forEach((separator) => {
      expect(separator).toHaveAttribute('aria-hidden', 'true');
      // text-muted-foreground (#475569) tem 7.58:1 sobre branco.
      expect(separator.className).toContain('text-muted-foreground');
      expect(separator.className).not.toContain('text-border');
    });
  });

  test('nenhum card renderiza "Invalid Date"; datas ISO saem dd/mm/aaaa', () => {
    const { container } = renderList();
    expect(container.textContent).not.toContain('Invalid Date');
    expect(container.textContent).toContain('24/10/2026');
    expect(container.textContent).toContain('22/10/2026');
    // Rótulo legado não-data cai no fallback seguro do formatter da página.
    expect(container.textContent).toContain('Hoje');
  });

  test('resumo do plano usa line-clamp-2 e é visível em mobile (sem hidden sm:block)', () => {
    const plansWithSummary = [
      { id: 'p1', tema: 'Abelha', disciplina: 'Matemática', serie: '3º Ano', duracao: '50 min', data: 'lixo', habilidades: [], visao_geral: 'Resumo longo do plano de aula que deve ocupar duas linhas no card para testar o clamp.' },
    ];
    const { container } = renderList({ plans: plansWithSummary });
    const summary = container.querySelector('p[class*="line-clamp-2"]');
    expect(summary).toBeInTheDocument();
    expect(summary).toHaveTextContent('Resumo longo do plano de aula que deve ocupar duas linhas no card para testar o clamp.');
    // Verifica que NÃO tem as classes antigas (hidden sm:block line-clamp-1)
    expect(summary.className).not.toContain('hidden');
    expect(summary.className).not.toContain('sm:block');
    expect(summary.className).not.toContain('line-clamp-1');
    // Verifica que TEM as classes novas
    expect(summary.className).toContain('block');
    expect(summary.className).toContain('line-clamp-2');
  });
});
