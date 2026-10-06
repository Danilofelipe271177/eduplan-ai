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
import { render, screen, fireEvent, cleanup, createEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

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

  test('card raiz é focável (tabIndex 0), role=button e aria-label com o tema', () => {
    renderList();
    const card = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });
    expect(card).toHaveAttribute('tabindex', '0');
    expect(card.className).toContain('focus-visible:ring-2');
    expect(card.className).toContain('cursor-pointer');
  });

  test('Enter e Espaço abrem o detalhe; Espaço tem preventDefault', () => {
    const { props } = renderList();
    const card = screen.getByRole('button', { name: 'Ver detalhes do plano Abelha' });

    fireEvent.keyDown(card, { key: 'Enter' });
    expect(props.onViewDetail).toHaveBeenCalledWith(PLANS[0]);

    props.onViewDetail.mockClear();
    const spaceEvent = createEvent.keyDown(card, { key: ' ' });
    fireEvent(card, spaceEvent);
    expect(props.onViewDetail).toHaveBeenCalledWith(PLANS[0]);
    expect(spaceEvent.defaultPrevented).toBe(true);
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
});
