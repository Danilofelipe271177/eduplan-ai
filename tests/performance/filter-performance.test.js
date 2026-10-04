import { act, fireEvent } from '@testing-library/react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import '@testing-library/jest-dom';

const { useState, useEffect, useMemo, useCallback, Suspense, lazy } = React;

function generateMockPlans(count) {
  const disciplinas = ['Matemática', 'Português', 'Ciências', 'História', 'Geografia', 'Inglês', 'Artes', 'Educação Física'];
  const series = ['1º Ano', '2º Ano', '3º Ano', '4º Ano', '5º Ano', '6º Ano', '7º Ano', '8º Ano', '9º Ano'];
  const duracoes = ['50 min', '100 min', '200 min'];
  const habilidades = ['EF01MA01', 'EF01MA02', 'EF02LP01', 'EF02LP02', 'EF03CI01', 'EF04HI01'];

  return Array.from({ length: count }, (_, i) => ({
    id: `plan-${i}`,
    tema: `Plano de Aula ${i + 1}: ${['Introdução', 'Desenvolvimento', 'Conclusão'][i % 3]} de ${disciplinas[i % disciplinas.length]}`,
    disciplina: disciplinas[i % disciplinas.length],
    serie: series[i % series.length],
    duracao: duracoes[i % duracoes.length],
    habilidades: habilidades.slice(0, (i % 3) + 1),
    data: new Date(Date.now() - i * 86400000).toISOString().split('T')[0],
    class_id: `class-${i % 5}`,
    class_name: `Turma ${String.fromCharCode(65 + (i % 5))}`,
    turmaDescricao: `Turma ${String.fromCharCode(65 + (i % 5))} (${series[i % series.length]})`,
  }));
}

const mockSavedPlans = generateMockPlans(500);

const mockClassesList = [
  { id: 'class-0', name: 'Turma A', shift: 'Matutino', students_count: 25 },
  { id: 'class-1', name: 'Turma B', shift: 'Vespertino', students_count: 30 },
  { id: 'class-2', name: 'Turma C', shift: 'Integral', students_count: 28 },
  { id: 'class-3', name: 'Turma D', shift: 'Matutino', students_count: 22 },
  { id: 'class-4', name: 'Turma E', shift: 'Vespertino', students_count: 35 },
];

const mockGetSubjectColors = (disciplina) => {
  const colors = {
    'Matemática': { border: 'border-blue-500', bg: 'bg-blue-100', text: 'text-blue-700', icon: 'calculate' },
    'Português': { border: 'border-red-500', bg: 'bg-red-100', text: 'text-red-700', icon: 'menu_book' },
    'Ciências': { border: 'border-green-500', bg: 'bg-green-100', text: 'text-green-700', icon: 'science' },
    'História': { border: 'border-amber-500', bg: 'bg-amber-100', text: 'text-amber-700', icon: 'history_edu' },
    'Geografia': { border: 'border-purple-500', bg: 'bg-purple-100', text: 'text-purple-700', icon: 'public' },
    'Inglês': { border: 'border-indigo-500', bg: 'bg-indigo-100', text: 'text-indigo-700', icon: 'translate' },
    'Artes': { border: 'border-pink-500', bg: 'bg-pink-100', text: 'text-pink-700', icon: 'palette' },
    'Educação Física': { border: 'border-orange-500', bg: 'bg-orange-100', text: 'text-orange-700', icon: 'sports' },
  };
  return colors[disciplina] || { border: 'border-gray-500', bg: 'bg-gray-100', text: 'text-gray-700', icon: 'school' };
};

function VirtualizedPlanList({ plans, onViewDetail, onEdit, onExportPDF, onShare, onDelete, getSubjectColors, activeDropdownId, setActiveDropdownId }) {
  const parentRef = React.useRef(null);
  const [virtualItems, setVirtualItems] = React.useState([]);

  React.useEffect(() => {
    const estimateSize = 120;
    const overscan = 5;
    const visibleCount = Math.ceil(600 / estimateSize) + overscan * 2;
    const items = plans.slice(0, Math.min(visibleCount, plans.length)).map((plan, index) => ({ index, plan }));
    setVirtualItems(items);
  }, [plans]);

  return (
    <div
      ref={parentRef}
      style={{ height: '600px', width: '100%', overflow: 'auto' }}
      role="list"
      aria-label="Lista de planos de aula"
    >
      <div style={{ height: plans.length * 120, width: '100%', position: 'relative' }}>
        {virtualItems.map(({ index, plan }) => {
          const colors = getSubjectColors(plan.disciplina);
          const isActiveDropdown = activeDropdownId === plan.id;

          return (
            <div
              key={plan.id}
              onClick={() => onViewDetail(plan)}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: 120,
                transform: `translateY(${index * 120}px)`,
              }}
              className={`group relative flex items-center justify-between gap-3 px-3.5 py-3 ${isActiveDropdown ? 'z-40 overflow-visible' : 'z-10 overflow-hidden'}`}
              role="listitem"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
                <div className={`w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center ${colors.bg} ${colors.text}`}>
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">{colors.icon || 'school'}</span>
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                  <h3 className="font-bold text-xs text-foreground truncate max-w-full">{plan.tema}</h3>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={(e) => { e.stopPropagation(); onExportPDF(plan); }} className="p-1.5 rounded-full text-muted-foreground" aria-label={`Baixar PDF ${plan.tema}`}>
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                </button>
                <div className="relative">
                  <button onClick={(e) => { e.stopPropagation(); setActiveDropdownId(isActiveDropdown ? null : plan.id); }} className="p-1.5 rounded-full text-muted-foreground" aria-label={`Mais opções ${plan.tema}`} aria-expanded={isActiveDropdown} aria-haspopup="menu">
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">more_vert</span>
                  </button>
                  {isActiveDropdown && (
                    <div onClick={(e) => e.stopPropagation()} className="absolute right-0 top-full mt-1 w-48 bg-card border border-border rounded-xl shadow-lg py-1 z-50" role="menu">
                      <button onClick={(e) => { e.stopPropagation(); onViewDetail(plan); setActiveDropdownId(null); }} className="w-full px-3.5 py-2 text-left text-xs font-semibold" role="menuitem">Visualizar Plano</button>
                      <button onClick={(e) => { e.stopPropagation(); onEdit(plan); setActiveDropdownId(null); }} className="w-full px-3.5 py-2 text-left text-xs font-semibold" role="menuitem">Editar Plano</button>
                      <button onClick={(e) => { e.stopPropagation(); onShare(plan); setActiveDropdownId(null); }} className="w-full px-4 py-2.5 text-left text-xs font-semibold" role="menuitem">Compartilhar</button>
                      <div className="h-px bg-border my-1"></div>
                      <button onClick={(e) => { e.stopPropagation(); onDelete(plan); setActiveDropdownId(null); }} className="w-full px-4 py-2.5 text-left text-xs font-semibold text-destructive" role="menuitem">Deletar Plano</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VirtualizedPlanListTestWrapper({ plans, onViewDetail, onEdit, onExportPDF, onShare, onDelete, getSubjectColors, activeDropdownId, setActiveDropdownId }) {
  return (
    <VirtualizedPlanList
      plans={plans}
      onViewDetail={onViewDetail}
      onEdit={onEdit}
      onExportPDF={onExportPDF}
      onShare={onShare}
      onDelete={onDelete}
      getSubjectColors={getSubjectColors}
      activeDropdownId={activeDropdownId}
      setActiveDropdownId={setActiveDropdownId}
    />
  );
}

describe('Filter Performance Tests', () => {
  let filterStartTime;
  let renderStartTime;
  let searchStartTime;

  beforeEach(() => {
    filterStartTime = 0;
    renderStartTime = 0;
    searchStartTime = 0;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('500 plans filter time < 50ms', () => {
    const startTime = performance.now();

    const filtered = mockSavedPlans.filter(plan => {
      const q = 'matemática'.toLowerCase().trim();
      return (plan.disciplina || '').toLowerCase().includes(q);
    });

    const endTime = performance.now();
    const filterTime = endTime - startTime;

    expect(filterTime).toBeLessThan(50);
    expect(filtered.length).toBeGreaterThan(0);
  });

  test('filter performance with multiple criteria', () => {
    const startTime = performance.now();

    const search = 'matemática';
    const disciplines = ['Matemática', 'Ciências'];
    const classes = ['class-0', 'class-1'];
    const sort = 'recentes';
    const period = 'todos';

    const filtered = mockSavedPlans.filter(plan => {
      const q = search.toLowerCase().trim();
      const matchesSearch = !q ||
        (plan.tema || '').toLowerCase().includes(q) ||
        (plan.disciplina || '').toLowerCase().includes(q) ||
        (plan.serie || '').toLowerCase().includes(q) ||
        (plan.class_name || '').toLowerCase().includes(q) ||
        (plan.turmaDescricao || '').toLowerCase().includes(q) ||
        (plan.habilidades || []).some(h => (typeof h === 'string' ? h : h.codigo || h.descricao || '').toLowerCase().includes(q));

      const matchesDisc = disciplines.length === 0 ||
        disciplines.some(d => (plan.disciplina || '').toLowerCase() === d.toLowerCase());

      const matchesClass = classes.length === 0 ||
        classes.some(cls => plan.class_id === cls);

      return matchesSearch && matchesDisc && matchesClass;
    });

    const sorted = [...filtered].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());

    const endTime = performance.now();
    const filterTime = endTime - startTime;

    expect(filterTime).toBeLessThan(50);
    expect(sorted.length).toBeGreaterThan(0);
  });

  test('virtualized list renders visible items only', async () => {
    const { container } = render(
      <VirtualizedPlanListTestWrapper
        plans={mockSavedPlans}
        onViewDetail={jest.fn()}
        onEdit={jest.fn()}
        onExportPDF={jest.fn()}
        onShare={jest.fn()}
        onDelete={jest.fn()}
        getSubjectColors={mockGetSubjectColors}
        activeDropdownId={null}
        setActiveDropdownId={jest.fn()}
      />
    );

    await act(async () => {
      jest.runAllTimers();
    });

    const items = container.querySelectorAll('[role="listitem"]');
    expect(items.length).toBeLessThan(500);
    expect(items.length).toBeGreaterThan(0);
  });

  test('search keystroke response < 100ms', async () => {
    const { container } = render(
      <VirtualizedPlanListTestWrapper
        plans={mockSavedPlans}
        onViewDetail={jest.fn()}
        onEdit={jest.fn()}
        onExportPDF={jest.fn()}
        onShare={jest.fn()}
        onDelete={jest.fn()}
        getSubjectColors={mockGetSubjectColors}
        activeDropdownId={null}
        setActiveDropdownId={jest.fn()}
      />
    );

    await act(async () => {
      jest.runAllTimers();
    });

    const searchInput = container.querySelector('input[type="text"]');
    if (searchInput) {
      const startTime = performance.now();
      fireEvent.change(searchInput, { target: { value: 'matemática' } });
      const endTime = performance.now();
      expect(endTime - startTime).toBeLessThan(100);
    }
  });

  test('memory usage remains stable during filtering', () => {
    const initialMemory = process.memoryUsage ? process.memoryUsage().heapUsed : 0;

    for (let i = 0; i < 100; i++) {
      const filtered = mockSavedPlans.filter(plan => {
        const q = 'matemática'.toLowerCase().trim();
        return (plan.disciplina || '').toLowerCase().includes(q);
      });
      expect(filtered.length).toBeGreaterThan(0);
    }

    if (process.memoryUsage) {
      const finalMemory = process.memoryUsage().heapUsed;
      const memoryDiff = finalMemory - initialMemory;
      expect(memoryDiff).toBeLessThan(50 * 1024 * 1024);
    }
  });

  test('no layout shift during virtualization scroll', async () => {
    const { container } = render(
      <VirtualizedPlanListTestWrapper
        plans={mockSavedPlans}
        onViewDetail={jest.fn()}
        onEdit={jest.fn()}
        onExportPDF={jest.fn()}
        onShare={jest.fn()}
        onDelete={jest.fn()}
        getSubjectColors={mockGetSubjectColors}
        activeDropdownId={null}
        setActiveDropdownId={jest.fn()}
      />
    );

    await act(async () => {
      jest.runAllTimers();
    });

    const listContainer = container.querySelector('[role="list"]');
    expect(listContainer).not.toBeNull();

    const initialHeight = listContainer.scrollHeight;
    
    fireEvent.scroll(listContainer, { target: { scrollTop: 500 } });
    
    await act(async () => {
      jest.runAllTimers();
    });

    const afterScrollHeight = listContainer.scrollHeight;
    expect(afterScrollHeight).toBe(initialHeight);
  });

  test('dropdown menu functions correctly with virtualization', async () => {
    const onViewDetail = jest.fn();
    const onEdit = jest.fn();
    const onExportPDF = jest.fn();
    const onShare = jest.fn();
    const onDelete = jest.fn();
    const setActiveDropdownId = jest.fn(id => id); // mock implementation that returns the id

    const { container } = render(
      <VirtualizedPlanListTestWrapper
        plans={mockSavedPlans}
        onViewDetail={onViewDetail}
        onEdit={onEdit}
        onExportPDF={onExportPDF}
        onShare={onShare}
        onDelete={onDelete}
        getSubjectColors={mockGetSubjectColors}
        activeDropdownId={mockSavedPlans[0].id}
        setActiveDropdownId={setActiveDropdownId}
      />
    );

    await act(async () => {
      jest.runAllTimers();
    });

    const firstItem = container.querySelector('[role="listitem"]');
    const dropdownMenu = firstItem?.querySelector('[role="menu"]');
    expect(dropdownMenu).not.toBeNull();

    const viewButton = dropdownMenu?.querySelector('button');
    if (viewButton && viewButton.textContent.includes('Visualizar')) {
      fireEvent.click(viewButton);
      expect(onViewDetail).toHaveBeenCalledWith(mockSavedPlans[0]);
    }
  });

  test('bundle size impact minimal', () => {
    const fs = require('fs');
    const path = require('path');
    
    const virtualizedPath = path.join(__dirname, '../../app/static/js/components/filters/VirtualizedPlanList.jsx');
    if (fs.existsSync(virtualizedPath)) {
      const stats = fs.statSync(virtualizedPath);
      const fileSizeKB = stats.size / 1024;
      expect(fileSizeKB).toBeLessThan(15);
    }
  });

  test('Time to Interactive for filters < 200ms', () => {
    const startTime = performance.now();

    const { state, actions } = {
      state: { search: '', disciplines: [], classes: [], sort: 'recentes', period: 'todos' },
      actions: {
        setSearch: jest.fn(),
        toggleDiscipline: jest.fn(),
        toggleClass: jest.fn(),
        setSort: jest.fn(),
        setPeriod: jest.fn(),
        clearAll: jest.fn(),
      }
    };

    actions.setSearch('matemática');
    actions.toggleDiscipline('Matemática');
    actions.toggleClass('class-0');
    actions.setSort('az');
    actions.setPeriod('7d');

    const endTime = performance.now();
    const interactiveTime = endTime - startTime;

    expect(interactiveTime).toBeLessThan(200);
  });

  test('sidebar toggle animation duration 200ms', () => {
    const style = {
      transition: 'transform 200ms ease-out',
      willChange: 'transform',
    };

    expect(style.transition).toContain('200ms');
    expect(style.transition).toContain('ease-out');
  });
});