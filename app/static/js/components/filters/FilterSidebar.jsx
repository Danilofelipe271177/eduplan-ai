const { useMemo, useCallback, useEffect, useState, useRef } = React;

const PERIOD_OPTIONS = [
  { key: 'todos', label: 'Todos', icon: 'apps' },
  { key: 'hoje', label: 'Hoje', icon: 'today' },
  { key: '7d', label: '7 dias', icon: 'date_range' },
  { key: '30d', label: '30 dias', icon: 'date_range' },
  { key: 'mes', label: 'Este mês', icon: 'calendar_month' },
  { key: 'custom', label: 'Personalizado', icon: 'date_range', isCustom: true },
];

function FilterSidebar({
  variant = 'sidebar',
  disciplines = [],
  classes = [],
  activeFilters = {},
  onFilterChange,
  collapsedSections = new Set(),
  onToggleSection,
  // Task 2: predefinições NÃO moram mais aqui — a lista canônica é
  // <SavedFilterPresets> injetada como children em SavedPlans (599/780).
  getSubjectColors,
  savedPlans = [],
  classesList = [],
  isFiltering = false,
  onClearAll,
}) {
  const { search = '', disciplines: selectedDisciplines = [], classes: selectedClasses = [], period = 'todos', periodStart, periodEnd } = activeFilters;
  const [customPeriodStart, setCustomPeriodStart] = useState(periodStart || '');
  const [customPeriodEnd, setCustomPeriodEnd] = useState(periodEnd || '');

  const classCounts = useMemo(() => {
    const counts = {};
    classesList.forEach(cls => {
      const matchedPlans = savedPlans.filter(p => p.class_id === cls.id || p.class_name === cls.name);
      counts[cls.id] = matchedPlans.length;
    });
    return counts;
  }, [savedPlans, classesList]);

  const periodCounts = useMemo(() => {
    const counts = {};
    PERIOD_OPTIONS.forEach(opt => {
      const filtered = savedPlans.filter(p => {
        const q = search.toLowerCase().trim();
        const matchesSearch = !q ||
          (p.tema || '').toLowerCase().includes(q) ||
          (p.disciplina || '').toLowerCase().includes(q) ||
          (p.serie || '').toLowerCase().includes(q) ||
          (p.class_name || '').toLowerCase().includes(q) ||
          (p.turmaDescricao || '').toLowerCase().includes(q) ||
          (p.habilidades || []).some(h => (typeof h === 'string' ? h : h.codigo || h.descricao || '').toLowerCase().includes(q));
        const matchesDisc = selectedDisciplines.length === 0 ||
          selectedDisciplines.some(d => (p.disciplina || '').toLowerCase() === d.toLowerCase());
        const matchesClass = selectedClasses.length === 0 ||
          selectedClasses.some(cls => {
            const matchedClass = classesList.find(c => c.id === cls);
            return p.class_id === cls ||
              p.class_name === (matchedClass ? matchedClass.name : cls) ||
              (matchedClass && (p.turmaDescricao || '').includes(matchedClass.name));
          });
        return matchesSearch && matchesDisc && matchesClass;
      });
      counts[opt.key] = filtered.length;
    });
    return counts;
  }, [savedPlans, search, selectedDisciplines, selectedClasses, classesList]);

  const totalClasses = classesList.length;
  const totalPeriodOptions = PERIOD_OPTIONS.length;

  const isClassesCollapsed = collapsedSections.has('turmas');
  const isPeriodCollapsed = collapsedSections.has('periodo');

  const handleToggleClass = useCallback((clsId) => {
    if (clsId === '__all__') {
      onFilterChange({ classes: [] });
    } else {
      const newClasses = selectedClasses.includes(clsId)
        ? selectedClasses.filter(c => c !== clsId)
        : [...selectedClasses, clsId];
      onFilterChange({ classes: newClasses });
    }
  }, [selectedClasses, onFilterChange]);

  const handleSetPeriod = useCallback((periodKey) => {
    if (periodKey === 'custom') {
      onFilterChange({ period: 'custom', periodStart: customPeriodStart, periodEnd: customPeriodEnd });
    } else {
      onFilterChange({ period: periodKey, periodStart: undefined, periodEnd: undefined });
    }
  }, [onFilterChange, customPeriodStart, customPeriodEnd]);

  const handleClearAll = useCallback(() => {
    onClearAll?.();
  }, [onClearAll]);

  const shiftIcon = useCallback((shift) => {
    switch (shift) {
      case 'Matutino': return 'wb_sunny';
      case 'Vespertino': return 'wb_twilight';
      case 'Integral': return 'schedule';
      default: return 'groups';
    }
  }, []);

  const classChips = useMemo(() => {
    const chips = [];

    chips.push({
      key: '__all__',
      label: 'Todas',
      selected: selectedClasses.length === 0,
      count: 0,
      icon: 'school',
      color: {},
      onClick: () => handleToggleClass('__all__'),
    });

    classesList.forEach(cls => {
      const isSelected = selectedClasses.some(c => c === cls.id || c === cls.name);
      chips.push({
        key: cls.id,
        label: cls.name,
        selected: isSelected,
        count: classCounts[cls.id] || 0,
        icon: shiftIcon(cls.shift),
        color: {},
        onClick: () => handleToggleClass(cls.id),
      });
    });

    return chips;
  }, [classesList, selectedClasses, classCounts, savedPlans.length, shiftIcon, handleToggleClass]);

  const periodChips = useMemo(() => {
    return PERIOD_OPTIONS.filter(opt => !opt.isCustom).map(opt => ({
      key: opt.key,
      label: opt.label,
      selected: period === opt.key,
      count: 0,
      icon: opt.icon,
      color: {},
      onClick: () => handleSetPeriod(opt.key),
    }));
  }, [period, periodCounts, handleSetPeriod]);

  const isCustomPeriod = period === 'custom';

  const isPanel = variant === 'panel';
  const RootTag = isPanel ? 'div' : 'aside';
  const rootProps = isPanel
    ? { className: 'w-full' }
    : {
        className: 'w-[280px] w-[17.5rem] flex-shrink-0 border-r border-border bg-card overflow-y-auto h-full max-h-screen',
        role: 'complementary',
        'aria-label': 'Filtros de planos de aula',
      };

  return (
    <RootTag {...rootProps}>
      <div className="pt-1.5 flex flex-col divide-y divide-border/60 min-w-0">
        {classesList.length > 0 && (
          <FilterSection
            title="Turmas"
            sectionKey="turmas"
            isCollapsed={isClassesCollapsed}
            onToggle={onToggleSection}
            totalCount={totalClasses}
            icon="groups"
          >
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por turma">
              {classChips.map(chip => (
                <FilterChip
                  key={chip.key}
                  label={chip.label}
                  selected={chip.selected}
                  count={chip.count}
                  icon={null}
                  color={chip.color}
                  onClick={chip.onClick}
                  type="checkbox"
                  aria-label={`Turma ${chip.label}${chip.count > 0 ? `, ${chip.count} plano${chip.count > 1 ? 's' : ''}` : ''}`}
                />
              ))}
            </div>
          </FilterSection>
        )}

        <FilterSection
          title="Período"
          sectionKey="periodo"
          isCollapsed={isPeriodCollapsed}
          onToggle={onToggleSection}
          totalCount={PERIOD_OPTIONS.filter(opt => !opt.isCustom).length}
          icon="calendar_month"
        >
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Filtrar por período">
            {periodChips.map(chip => (
              <FilterChip
                key={chip.key}
                label={chip.label}
                selected={chip.selected}
                count={chip.count}
                icon={null}
                color={chip.color}
                onClick={chip.onClick}
                type="radio"
                aria-label={`Período ${chip.label}${chip.count > 0 ? `, ${chip.count} plano${chip.count > 1 ? 's' : ''}` : ''}`}
              />
            ))}
            <FilterChip
              key="custom"
              label="Personalizado"
              selected={isCustomPeriod}
              count={0}
              icon="date_range"
              color={{}}
              onClick={() => handleSetPeriod('custom')}
              type="radio"
              aria-label={`Período Personalizado${periodCounts.custom > 0 ? `, ${periodCounts.custom} plano${periodCounts.custom > 1 ? 's' : ''}` : ''}`}
            />
          </div>
          {isCustomPeriod && (
            <div className="mt-3 space-y-2 p-2 bg-muted/30 rounded-lg border border-border">
              <div>
                <label htmlFor="period-start" className="block text-xs font-medium text-muted-foreground mb-1">
                  Data inicial
                </label>
                <input
                  id="period-start"
                  type="date"
                  value={customPeriodStart}
                  onChange={(e) => setCustomPeriodStart(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  aria-label="Data inicial do período personalizado"
                />
              </div>
              <div>
                <label htmlFor="period-end" className="block text-xs font-medium text-muted-foreground mb-1">
                  Data final
                </label>
                <input
                  id="period-end"
                  type="date"
                  value={customPeriodEnd}
                  onChange={(e) => setCustomPeriodEnd(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  aria-label="Data final do período personalizado"
                />
              </div>
              <button
                type="button"
                onClick={() => handleSetPeriod('custom')}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-blue-700 bg-primary/10 border border-primary/20 hover:bg-primary/15 transition-colors cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">check</span>
                <span>Aplicar</span>
              </button>
            </div>
          )}
        </FilterSection>

        <div className="pt-2">
          {isFiltering && (
            <div className="flex justify-end">
              <button
                onClick={handleClearAll}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-bold text-blue-700 bg-primary/10 border border-primary/20 hover:bg-primary/15 transition-colors cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">filter_alt_off</span>
                <span>Limpar todos os filtros</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </RootTag>
  );
}

if (typeof window !== 'undefined') {
  window.FilterSidebar = FilterSidebar;
}

export default FilterSidebar;