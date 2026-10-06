const { useMemo, useCallback, useEffect, useState, useRef } = React;

const SORT_OPTIONS = [
  { key: 'recentes', label: 'Recentes', icon: 'arrow_downward' },
  { key: 'antigos', label: 'Antigos', icon: 'arrow_upward' },
  { key: 'az', label: 'A-Z', icon: 'sort_by_alpha' },
  { key: 'za', label: 'Z-A', icon: 'sort_by_alpha' },
  { key: 'disciplina', label: 'Por disciplina', icon: 'menu_book' },
  { key: 'serie', label: 'Por série', icon: 'grade' },
];

const PERIOD_OPTIONS = [
  { key: 'todos', label: 'Todos', icon: 'apps' },
  { key: 'hoje', label: 'Hoje', icon: 'today' },
  { key: '7d', label: 'Últimos 7 dias', icon: 'date_range' },
  { key: '30d', label: 'Últimos 30 dias', icon: 'date_range' },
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
  presets = [],
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  getSubjectColors,
  savedPlans = [],
  classesList = [],
  isFiltering = false,
  onClearAll,
}) {
  const { search = '', disciplines: selectedDisciplines = [], classes: selectedClasses = [], sort = 'recentes', period = 'todos', periodStart, periodEnd } = activeFilters;
  const [customPeriodStart, setCustomPeriodStart] = useState(periodStart || '');
  const [customPeriodEnd, setCustomPeriodEnd] = useState(periodEnd || '');

  const uniqueDisciplinas = useMemo(
    () => [...new Set(savedPlans.map(p => p.disciplina).filter(Boolean))],
    [savedPlans]
  );

  const disciplineCounts = useMemo(() => {
    const counts = {};
    savedPlans.forEach(p => {
      if (p.disciplina) {
        counts[p.disciplina] = (counts[p.disciplina] || 0) + 1;
      }
    });
    return counts;
  }, [savedPlans]);

  const classCounts = useMemo(() => {
    const counts = {};
    classesList.forEach(cls => {
      const matchedPlans = savedPlans.filter(p => p.class_id === cls.id || p.class_name === cls.name);
      counts[cls.id] = matchedPlans.length;
    });
    return counts;
  }, [savedPlans, classesList]);

  const sortCounts = useMemo(() => {
    const counts = {};
    SORT_OPTIONS.forEach(opt => {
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

  const totalDisciplines = uniqueDisciplinas.length;
  const totalClasses = classesList.length;
  const totalSortOptions = SORT_OPTIONS.length;
  const totalPeriodOptions = PERIOD_OPTIONS.length;

  const isDisciplinesCollapsed = collapsedSections.has('disciplinas');
  const isClassesCollapsed = collapsedSections.has('turmas');
  const isSortCollapsed = collapsedSections.has('ordenacao');
  const isPeriodCollapsed = collapsedSections.has('periodo');

  const handleToggleDiscipline = useCallback((disc) => {
    if (disc === '__all__') {
      onFilterChange({ disciplines: [] });
    } else {
      const newDisciplines = selectedDisciplines.includes(disc)
        ? selectedDisciplines.filter(d => d !== disc)
        : [...selectedDisciplines, disc];
      onFilterChange({ disciplines: newDisciplines });
    }
  }, [selectedDisciplines, onFilterChange]);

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

  const handleSetSort = useCallback((sortKey) => {
    onFilterChange({ sort: sortKey });
  }, [onFilterChange]);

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

  const disciplineChips = useMemo(() => {
    const chips = [];
    const allCount = savedPlans.length;
    const allSelected = selectedDisciplines.length === 0;

    chips.push({
      key: '__all__',
      label: 'Todas',
      selected: allSelected,
      count: allCount,
      icon: 'apps',
      color: {},
      onClick: () => handleToggleDiscipline('__all__'),
    });

    uniqueDisciplinas.forEach(disc => {
      const colors = getSubjectColors(disc);
      chips.push({
        key: disc,
        label: disc,
        selected: selectedDisciplines.some(d => d.toLowerCase() === disc.toLowerCase()),
        count: disciplineCounts[disc] || 0,
        icon: colors.icon || 'school',
        color: {
          border: colors.border_light || colors.border || '',
          bg: colors.bg || '',
          text: colors.text || '',
          icon: colors.icon || 'school',
        },
        onClick: () => handleToggleDiscipline(disc),
      });
    });

    return chips;
  }, [uniqueDisciplinas, selectedDisciplines, disciplineCounts, savedPlans.length, getSubjectColors, handleToggleDiscipline]);

  const classChips = useMemo(() => {
    const chips = [];

    chips.push({
      key: '__all__',
      label: 'Todas',
      selected: selectedClasses.length === 0,
      count: savedPlans.length,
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

  const sortChips = useMemo(() => {
    return SORT_OPTIONS.map(opt => ({
      key: opt.key,
      label: opt.label,
      selected: sort === opt.key,
      count: sortCounts[opt.key] || 0,
      icon: opt.icon,
      color: {},
      onClick: () => handleSetSort(opt.key),
    }));
  }, [sort, sortCounts, handleSetSort]);

  const periodChips = useMemo(() => {
    return PERIOD_OPTIONS.filter(opt => !opt.isCustom).map(opt => ({
      key: opt.key,
      label: opt.label,
      selected: period === opt.key,
      count: periodCounts[opt.key] || 0,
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
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 min-w-0">
        <FilterSection
          title="Disciplinas"
          sectionKey="disciplinas"
          isCollapsed={isDisciplinesCollapsed}
          onToggle={onToggleSection}
          totalCount={totalDisciplines}
          icon="menu_book"
        >
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por disciplina">
            {disciplineChips.map(chip => (
              <FilterChip
                key={chip.key}
                label={chip.label}
                selected={chip.selected}
                count={chip.count}
                icon={chip.icon}
                color={chip.color}
                onClick={chip.onClick}
                type="checkbox"
                aria-label={`Disciplina ${chip.label}${chip.count > 0 ? `, ${chip.count} plano${chip.count > 1 ? 's' : ''}` : ''}`}
              />
            ))}
          </div>
        </FilterSection>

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
                  icon={chip.icon}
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
          title="Ordenação"
          sectionKey="ordenacao"
          isCollapsed={isSortCollapsed}
          onToggle={onToggleSection}
          totalCount={totalSortOptions}
          icon="sort"
        >
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Ordenar planos">
            {sortChips.map(chip => (
              <FilterChip
                key={chip.key}
                label={chip.label}
                selected={chip.selected}
                count={chip.count}
                icon={chip.icon}
                color={chip.color}
                onClick={chip.onClick}
                type="radio"
                aria-label={`Ordenar por ${chip.label}${chip.count > 0 ? `, ${chip.count} plano${chip.count > 1 ? 's' : ''}` : ''}`}
              />
            ))}
          </div>
        </FilterSection>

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
                icon={chip.icon}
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
              count={periodCounts.custom || 0}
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
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-primary bg-primary/10 border border-primary/20 hover:bg-primary/15 transition-colors cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">check</span>
                <span>Aplicar</span>
              </button>
            </div>
          )}
        </FilterSection>

        {/* Wrapper incondicional (col-span-full): (a) prédefinições e limpar
            ocupam a largura da grade; (b) nunca ser o :last-child de uma
            seção mantém a borda inferior uniforme nas 4 seções (sem wrapper,
            "last:border-0" tiraria só do Período e a linha ficaria assimétrica
            no grid 2 colunas). */}
        <div className="col-span-full space-y-4">
          {presets.length > 0 && (
          <FilterSection
            title="Predefinições"
            sectionKey="predefinicoes"
            isCollapsed={collapsedSections.has('predefinicoes')}
            onToggle={onToggleSection}
            totalCount={presets.length}
            icon="bookmark"
          >
            <div className="space-y-2" role="group" aria-label="Predefinições salvas">
              {presets.map(preset => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg bg-muted/50 border border-border hover:bg-muted transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-body-sm text-body-sm font-medium text-foreground truncate">{preset.name}</span>
                      {preset.shortcut && (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                          {preset.shortcut}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {new Date(preset.createdAt).toLocaleDateString('pt-BR')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => onLoadPreset?.(preset)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background transition-colors"
                      aria-label={`Carregar predefinição ${preset.name}`}
                      title="Carregar"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">download</span>
                    </button>
                    <button
                      onClick={() => onDeletePreset?.(preset.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-[#f4245e]/10 transition-colors"
                      aria-label={`Excluir predefinição ${preset.name}`}
                      title="Excluir"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </FilterSection>
        )}

        {isFiltering && (
          <div className="pt-4 border-t border-border">
            <button
              onClick={handleClearAll}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-destructive bg-[#e0245e]/10 border border-[#e0245e]/20 hover:bg-[#e0245e]/15 transition-colors cursor-pointer"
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