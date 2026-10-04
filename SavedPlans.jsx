const { useState, useEffect, useMemo, useCallback, Suspense, lazy } = React;

const UnifiedSearchBar = lazy(() => import('../components/filters/UnifiedSearchBar').then(m => ({ default: m.default || m.UnifiedSearchBar })));
const ActiveFiltersBar = lazy(() => import('../components/filters/ActiveFiltersBar').then(m => ({ default: m.default || m.ActiveFiltersBar })));
const MobileFilterSheet = lazy(() => import('../components/filters/MobileFilterSheet').then(m => ({ default: m.default || m.MobileFilterSheet })));
const FilterSidebar = lazy(() => import('../components/filters/FilterSidebar').then(m => ({ default: m.default || m.FilterSidebar })));
const PresetModal = lazy(() => import('../components/filters/PresetModal').then(m => ({ default: m.default || m.PresetModal })));
const VirtualizedPlanList = lazy(() => import('../components/filters/VirtualizedPlanList').then(m => ({ default: m.default || m.VirtualizedPlanList })));

const useMediaQuery = (typeof window !== 'undefined' && window.useMediaQuery)
  ? window.useMediaQuery
  : function useMediaQueryFallback() {
      return false;
    };

const SkeletonLoader = () => (
  <div className="animate-pulse space-y-3">
    {[...Array(5)].map((_, i) => (
      <div key={i} className="flex items-center gap-3 px-3.5 py-3 border-l-4 border-border">
        <div className="w-10 h-10 rounded-xl bg-muted" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-muted rounded w-1/4" />
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-2 bg-muted rounded w-1/2" />
        </div>
      </div>
    ))}
  </div>
);

function SavedPlansInner(props) {
  const {
    currentView, setCurrentView,
    savedPlans, setSavedPlans,
    classesList,
    activeDropdownPlanId, setActiveDropdownPlanId,
    viewPlanDetail,
    setActivePlanView,
    handleOpenEditPlan,
    setSharePlanModal,
    setDeleteConfirmPlan,
    setIsBackupModalOpen,
    exportPlanToA4PDF,
    getSubjectColors,
    NEW_FILTERS_ENABLED = true,
    savedPlansSearch: legacySearch,
    setSavedPlansSearch: legacySetSearch,
    savedPlansFilterDisc: legacyDisc,
    setSavedPlansFilterDisc: legacySetDisc,
    savedPlansFilterClass: legacyClass,
    setSavedPlansFilterClass: legacySetClass,
    savedPlansSort = 'recentes',
    setSavedPlansSort = () => {},
    savedPlansDateFilter = 'todos',
    setSavedPlansDateFilter = () => {},
  } = props;

  const { state, actions } = window.useFilters();
  const { recentSearches, add: addRecentSearch } = window.useRecentSearches();

  const search = NEW_FILTERS_ENABLED ? state.search : legacySearch;
  const disciplines = NEW_FILTERS_ENABLED ? state.disciplines : (legacyDisc === 'todas' ? [] : [legacyDisc]);
  const classes = NEW_FILTERS_ENABLED ? state.classes : (legacyClass === 'todas' ? [] : [legacyClass]);
  const sort = NEW_FILTERS_ENABLED ? state.sort : savedPlansSort;
  const period = NEW_FILTERS_ENABLED ? state.period : savedPlansDateFilter;
  const customPeriod = NEW_FILTERS_ENABLED ? state.customPeriod : null;
  const sidebarCollapsed = NEW_FILTERS_ENABLED ? state.sidebarCollapsed : false;
  const collapsedSections = NEW_FILTERS_ENABLED ? state.collapsedSections : new Set();

  const setSearch = useCallback((v) => {
    if (NEW_FILTERS_ENABLED) actions.setSearch(v);
    else legacySetSearch(v);
  }, [NEW_FILTERS_ENABLED, actions, legacySetSearch]);

  const toggleDiscipline = useCallback((d) => {
    if (NEW_FILTERS_ENABLED) actions.toggleDiscipline(d);
    else legacySetDisc(legacyDisc === d ? 'todas' : d);
  }, [NEW_FILTERS_ENABLED, actions, legacyDisc, legacySetDisc]);

  const toggleClass = useCallback((c) => {
    if (NEW_FILTERS_ENABLED) actions.toggleClass(c);
    else legacySetClass(legacyClass === c ? 'todas' : c);
  }, [NEW_FILTERS_ENABLED, actions, legacyClass, legacySetClass]);

  const setSort = useCallback((s) => {
    if (NEW_FILTERS_ENABLED) actions.setSort(s);
    else setSavedPlansSort(s);
  }, [NEW_FILTERS_ENABLED, actions, setSavedPlansSort]);

  const setPeriod = useCallback((p) => {
    if (NEW_FILTERS_ENABLED) actions.setPeriod(p);
    else setSavedPlansDateFilter(p);
  }, [NEW_FILTERS_ENABLED, actions, setSavedPlansDateFilter]);

  const clearAll = useCallback(() => {
    if (NEW_FILTERS_ENABLED) {
      actions.clearAll();
    } else {
      legacySetSearch('');
      legacySetDisc('todas');
      legacySetClass('todas');
      setSavedPlansSort('recentes');
      setSavedPlansDateFilter('todos');
    }
  }, [NEW_FILTERS_ENABLED, actions, legacySetSearch, legacySetDisc, legacySetClass, setSavedPlansSort, setSavedPlansDateFilter]);

  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => { setSearchInput(search); }, [search]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== search) setSearch(searchInput);
    }, 200);
    return () => clearTimeout(t);
  }, [searchInput, search, setSearch]);

  const _parsePlanDate = (typeof window !== 'undefined' && typeof window.parsePlanDate === 'function')
    ? window.parsePlanDate
    : function (plan) {
        try {
          if (!plan || typeof plan !== 'object') return null;
          const raw = (plan.data !== undefined && plan.data !== null && plan.data !== '')
            ? plan.data : plan.created_at;
          if (raw === undefined || raw === null) return null;
          if (typeof raw !== 'string') return null;
          const s = raw.trim();
          if (!s) return null;
          if (s.toLowerCase() === 'hoje') return new Date();
          const br = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
          if (br) return new Date(parseInt(br[3], 10), parseInt(br[2], 10) - 1, parseInt(br[1], 10));
          const d = new Date(s);
          return isNaN(d.getTime()) ? null : d;
        } catch (e) { return null; }
      };

  const _matchDatePreset = (typeof window !== 'undefined' && typeof window.matchDatePreset === 'function')
    ? window.matchDatePreset
    : function (plan, preset) {
        if (preset === 'todos' || preset === undefined || preset === null) return true;
        const dt = _parsePlanDate(plan);
        if (!dt) return false;
        const now = new Date();
        const day = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (preset === 'hoje') return day.getTime() === today.getTime();
        if (preset === '7d' || preset === '30d') {
          const n = preset === '7d' ? 7 : 30;
          const start = new Date(today.getTime());
          start.setDate(start.getDate() - (n - 1));
          return day.getTime() >= start.getTime() && day.getTime() <= today.getTime();
        }
        if (preset === 'mes') return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
        if (preset === 'custom' && customPeriod) {
          const start = new Date(customPeriod.start.getFullYear(), customPeriod.start.getMonth(), customPeriod.start.getDate());
          const end = new Date(customPeriod.end.getFullYear(), customPeriod.end.getMonth(), customPeriod.end.getDate());
          return day.getTime() >= start.getTime() && day.getTime() <= end.getTime();
        }
        return true;
      };

  const _sortPlans = (typeof window !== 'undefined' && typeof window.sortPlans === 'function')
    ? window.sortPlans
    : function (plans, sortKey) {
        const copy = Array.isArray(plans) ? plans.slice() : [];
        const tema = (p) => (p && (p.tema || p.title)) || '';
        const cmp = (a, b) => String(a).localeCompare(String(b), 'pt-BR');
        copy.sort((a, b) => {
          if (sortKey === 'az') return cmp(tema(a), tema(b));
          if (sortKey === 'za') return cmp(tema(b), tema(a));
          if (sortKey === 'disciplina') return cmp(a.disciplina || '', b.disciplina || '') || cmp(tema(a), tema(b));
          if (sortKey === 'serie') return cmp(a.serie || '', b.serie || '') || cmp(tema(a), tema(b));
          const da = _parsePlanDate(a);
          const db = _parsePlanDate(b);
          if (!da && !db) return cmp(tema(a), tema(b));
          if (!da) return 1;
          if (!db) return -1;
          const diff = da.getTime() - db.getTime();
          return sortKey === 'antigos' ? diff : -diff;
        });
        return copy;
      };

  const _formatPlanDate = (typeof window !== 'undefined' && typeof window.formatPlanDate === 'function')
    ? window.formatPlanDate
    : function (plan) {
        try {
          var dt = _parsePlanDate(plan);
          if (!dt || !(dt instanceof Date) || isNaN(dt.getTime())) return 'Hoje';
          var dd = String(dt.getDate()).padStart(2, '0');
          var mm = String(dt.getMonth() + 1).padStart(2, '0');
          return dd + '/' + mm + '/' + dt.getFullYear();
        } catch (e) { return 'Hoje'; }
      };

  const uniqueDisciplinas = useMemo(
    () => [...new Set(savedPlans.map(p => p.disciplina).filter(Boolean))],
    [savedPlans]
  );

  const uniqueSkills = useMemo(
    () => [...new Set(savedPlans.flatMap(p => (p.habilidades || []).map(h => typeof h === 'string' ? h : h.codigo).filter(Boolean)))],
    [savedPlans]
  );

  const filteredSavedPlans = useMemo(() => {
    const base = savedPlans.filter(plan => {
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
        classes.some(cls => {
          const matchedClass = classesList.find(c => c.id === cls);
          return plan.class_id === cls ||
            plan.class_name === (matchedClass ? matchedClass.name : cls) ||
            (matchedClass && (plan.turmaDescricao || '').includes(matchedClass.name));
        });

      return matchesSearch && matchesDisc && matchesClass;
    });

    const byDate = base.filter(plan => _matchDatePreset(plan, period));
    return _sortPlans(byDate, sort);
  }, [savedPlans, search, disciplines, classes, period, sort, classesList, customPeriod]);

  const isFiltering = search.trim() !== '' || disciplines.length > 0 || classes.length > 0 || sort !== 'recentes' || period !== 'todos';

  const activeFilterCount = (disciplines.length > 0 ? 1 : 0) + (classes.length > 0 ? 1 : 0) + (search.trim() ? 1 : 0) + (sort !== 'recentes' ? 1 : 0) + (period !== 'todos' ? 1 : 0);

  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1023px)');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const filterSidebarProps = useMemo(() => ({
    disciplines: uniqueDisciplinas,
    classes: classesList,
    activeFilters: { search, disciplines, classes, sort, period, periodStart: customPeriod?.start, periodEnd: customPeriod?.end },
    onFilterChange: (filters) => {
      Object.entries(filters).forEach(([key, value]) => {
        switch (key) {
          case 'search': setSearch(value); break;
          case 'disciplines': value.forEach(d => toggleDiscipline(d)); break;
          case 'classes': value.forEach(c => toggleClass(c)); break;
          case 'sort': setSort(value); break;
          case 'period': setPeriod(value); break;
          case 'periodStart': 
          case 'periodEnd': actions.setCustomPeriod({ start: customPeriod?.start || new Date(), end: customPeriod?.end || new Date() }); break;
        }
      });
    },
    collapsedSections,
    onToggleSection: actions.toggleSection,
    presets: state.presets,
    onSavePreset: actions.savePreset,
    onLoadPreset: actions.loadPreset,
    onDeletePreset: actions.deletePreset,
    getSubjectColors,
    savedPlans,
    classesList,
    isFiltering,
    onClearAll: clearAll,
  }), [uniqueDisciplinas, classesList, search, disciplines, classes, sort, period, customPeriod, collapsedSections, state.presets, actions, getSubjectColors, savedPlans, isFiltering, clearAll, setSearch, toggleDiscipline, toggleClass, setSort, setPeriod]);

  const handleOpenFilters = useCallback(() => {
    if (isMobile) {
      setIsSheetOpen(true);
    } else {
      setIsDrawerOpen(true);
    }
  }, [isMobile]);

  const handleCloseFilters = useCallback(() => {
    setIsDrawerOpen(false);
    setIsSheetOpen(false);
  }, []);

  return (
    <div key="saved-plans-view" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-8 w-full min-w-0 max-w-full overflow-x-hidden space-y-5 pb-40 md:pb-12">

      {/* ── MOBILE BOTTOM SHEET ── */}
      <Suspense fallback={null}>
        <MobileFilterSheet
          isOpen={isSheetOpen}
          onClose={handleCloseFilters}
          {...filterSidebarProps}
        />
      </Suspense>

      {/* ── TABLET DRAWER OVERLAY ── */}
      {isTablet && isDrawerOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/50 backdrop-blur-sm"
          onClick={handleCloseFilters}
          aria-hidden="true"
        />
      )}

      {/* ── TABLET DRAWER ── */}
      {isTablet && (
        <aside
          className={`fixed inset-y-0 right-0 w-[320px] max-w-full bg-card border-l border-border shadow-2xl z-50 lg:hidden flex flex-col transform transition-transform duration-200 ease-out will-change-transform ${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}`}
          role="dialog"
          aria-modal="true"
          aria-label="Filtros de planos de aula"
        >
          <div className="flex items-center justify-between p-4 border-b border-border flex-shrink-0">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">filter_list</span>
              <span className="font-label-lg text-label-lg text-foreground font-semibold">Filtros</span>
              {isFiltering && (
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  {activeFilterCount}
                </span>
              )}
            </div>
            <button
              onClick={handleCloseFilters}
              className="min-h-[48px] min-w-[48px] p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer flex items-center justify-center"
              aria-label="Fechar filtros"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[24px]">close</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <Suspense fallback={<div className="animate-pulse space-y-4 p-4">{[...Array(3)].map((_, i) => <div key={i} className="h-8 bg-muted rounded" />)}</div>}>
              <FilterSidebar {...filterSidebarProps} />
            </Suspense>
          </div>
        </aside>
      )}

      {/* ── HEADER RESPONSIVO ── */}
      <div className="w-full min-w-0">
        <window.PageHero
          badgeIcon="collections_bookmark"
          badge="Acervo Pessoal"
          title="Meus Planos de Aula"
          titleId="saved-plans-title"
          subtitle={savedPlans.length === 0 ? 'Nenhum plano criado ainda' : `${savedPlans.length} plano${savedPlans.length > 1 ? 's' : ''} catalogado${savedPlans.length > 1 ? 's' : ''}`}
          actions={<>
            <button
              onClick={() => setIsBackupModalOpen(true)}
              className="rounded-full border border-border bg-background text-foreground font-bold text-xs sm:text-sm px-3.5 py-2 transition hover:bg-muted flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95 min-h-[48px] min-w-[48px]"
              title="Exportar ou Importar Backup de Planos (.json)"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">backup_table</span>
              <span className="hidden sm:inline">Backup & Restaurar</span>
            </button>
            <button
              onClick={() => setCurrentView('novo_plano')}
              className="rounded-full bg-primary text-primary-foreground font-bold text-xs sm:text-sm px-4 py-2 transition hover:brightness-95 flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer min-h-[48px]"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary-foreground">add</span>
              <span className="hidden sm:inline">Criar Novo Plano</span>
            </button>
            {(!isMobile && !isTablet) ? null : savedPlans.length > 0 && (
              <button
                onClick={handleOpenFilters}
                className="min-h-[48px] min-w-[48px] p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer flex items-center justify-center lg:hidden"
                aria-label={isMobile ? 'Abrir filtros' : 'Abrir filtros'}
                aria-expanded={isMobile ? isSheetOpen : isDrawerOpen}
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[24px]">filter_list</span>
                {isFiltering && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                    {activeFilterCount > 9 ? '9+' : activeFilterCount}
                  </span>
                )}
              </button>
            )}
          </>}
        />
      </div>

      {/* ── MAIN CONTENT AREA ── */}
      <div className={`w-full min-w-0 ${!isMobile && !isTablet ? 'lg:grid lg:grid-cols-[280px_1fr] lg:gap-6' : ''}`}>
        
        {/* ── DESKTOP SIDEBAR (>=1024px) ── */}
        {!isMobile && !isTablet && savedPlans.length > 0 && (
          <aside
            className="w-[280px] w-[17.5rem] flex-shrink-0 border-r border-border bg-card overflow-y-auto h-[calc(100vh-200px)] max-h-[calc(100vh-200px)] sticky top-24 lg:sticky"
            role="complementary"
            aria-label="Filtros de planos de aula"
          >
            <div className="p-4 space-y-4">
              <Suspense fallback={<div className="animate-pulse space-y-4 p-4">{[...Array(3)].map((_, i) => <div key={i} className="h-8 bg-muted rounded" />)}</div>}>
                <FilterSidebar {...filterSidebarProps} />
              </Suspense>
            </div>
          </aside>
        )}

        {/* ── MAIN CONTENT ── */}
        <main className="w-full min-w-0 flex-1 lg:min-w-0">
          {/* Mobile/Tablet: Search bar in header area */}
          {(isMobile || isTablet) && savedPlans.length > 0 && (
            <div className="bg-card rounded-2xl border border-border p-4 sm:p-6 shadow-xs space-y-4 w-full min-w-0 lg:hidden">
              <Suspense fallback={<div className="h-14 w-full animate-pulse bg-muted rounded-xl" />}>
                <UnifiedSearchBar
                  value={search}
                  onChange={setSearch}
                  onSubmit={setSearch}
                  suggestions={{
                    disciplines: uniqueDisciplinas,
                    classes: classesList,
                    skills: uniqueSkills,
                  }}
                  recentSearches={recentSearches}
                  onDisciplineSelect={(disc) => { actions.addRecentSearch(disc); toggleDiscipline(disc); }}
                  onClassSelect={(classId) => { const cls = classesList.find(c => c.id === classId); if (cls) { actions.addRecentSearch(cls.name); toggleClass(classId); } }}
                  onSkillSelect={(skill) => actions.addRecentSearch(skill)}
                />
              </Suspense>
            </div>
          )}

          {/* Desktop: Filter bar with search */}
          {!isMobile && !isTablet && savedPlans.length > 0 && (
            <div className="bg-card rounded-2xl border border-border p-4 sm:p-6 shadow-xs space-y-4 w-full min-w-0">
              <Suspense fallback={<div className="h-14 w-full animate-pulse bg-muted rounded-xl" />}>
                <UnifiedSearchBar
                  value={search}
                  onChange={setSearch}
                  onSubmit={setSearch}
                  suggestions={{
                    disciplines: uniqueDisciplinas,
                    classes: classesList,
                    skills: uniqueSkills,
                  }}
                  recentSearches={recentSearches}
                  onDisciplineSelect={(disc) => { actions.addRecentSearch(disc); toggleDiscipline(disc); }}
                  onClassSelect={(classId) => { const cls = classesList.find(c => c.id === classId); if (cls) { actions.addRecentSearch(cls.name); toggleClass(classId); } }}
                  onSkillSelect={(skill) => actions.addRecentSearch(skill)}
                />
              </Suspense>

              {/* Active Filters Bar */}
              {isFiltering && (
                <Suspense fallback={<div className="h-10 w-full animate-pulse bg-muted rounded-lg" />}>
                  <ActiveFiltersBar
                    filters={{
                      search,
                      disciplines,
                      classes,
                      sort,
                      period,
                    }}
                    onRemoveFilter={(key, value) => {
                      if (key === 'search') {
                        setSearch('');
                      } else if (key === 'disciplines') {
                        toggleDiscipline(value);
                      } else if (key === 'classes') {
                        toggleClass(value);
                      } else if (key === 'sort') {
                        setSort('recentes');
                      } else if (key === 'period') {
                        setPeriod('todos');
                      }
                    }}
                    onClearAll={clearAll}
                    totalResults={filteredSavedPlans.length}
                    totalPlans={savedPlans.length}
                  />
                </Suspense>
              )}
            </div>
          )}

          {/* ── CONTEÚDO DA LISTA ── */}
          <div className="w-full min-w-0">
            {savedPlans.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center w-full min-w-0">
                <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 shadow-xs">
                  <span aria-hidden="true" className="material-symbols-outlined text-[36px] text-primary">description</span>
                </div>
                <div role="status" aria-live="polite">
                <h3 className="font-bold text-lg text-foreground mb-1">Nenhum plano ainda</h3>
                <p className="text-muted-foreground text-xs max-w-xs mb-6">Crie seu primeiro plano com a IA pedagógica integrada à BNCC.</p>
                <button
                  onClick={() => setCurrentView('novo_plano')}
                  className="rounded-full bg-primary text-primary-foreground font-bold text-xs px-5 py-2.5 transition hover:brightness-95 flex items-center gap-1.5 cursor-pointer active:scale-95 mx-auto min-h-[48px]"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">auto_fix_high</span>
                  <span>Criar Primeiro Plano</span>
                </button>
                </div>
              </div>
            ) : filteredSavedPlans.length === 0 ? (
              <div className="bg-card rounded-2xl border border-border p-8 text-center shadow-xs w-full min-w-0 space-y-3">
                <span aria-hidden="true" className="material-symbols-outlined text-[32px] text-muted-foreground">search_off</span>
                <h3 className="font-bold text-sm text-foreground">Nenhum plano encontrado</h3>
                <p className="text-muted-foreground text-xs">Ajuste os filtros ou o termo de busca.</p>
                <button
                  onClick={clearAll}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-border text-foreground text-xs font-bold transition hover:bg-muted cursor-pointer min-h-[48px]"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">restart_alt</span>
                  <span>Restaurar todos</span>
                </button>
              </div>
            ) : (
              <div className="w-full min-w-0">
                <Suspense fallback={<SkeletonLoader />}>
                  <VirtualizedPlanList
                    plans={filteredSavedPlans}
                    onViewDetail={viewPlanDetail}
                    onEdit={handleOpenEditPlan}
                    onExportPDF={exportPlanToA4PDF}
                    onShare={setSharePlanModal}
                    onDelete={setDeleteConfirmPlan}
                    getSubjectColors={getSubjectColors}
                    activeDropdownId={activeDropdownPlanId}
                    setActiveDropdownId={setActiveDropdownPlanId}
                  />
                </Suspense>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

window.SavedPlans = function SavedPlans(props) {
  const NEW_FILTERS_ENABLED = typeof window !== 'undefined' && window.NEW_FILTERS_ENABLED === true;

  if (!NEW_FILTERS_ENABLED) {
    return <SavedPlansInner {...props} NEW_FILTERS_ENABLED={false} />;
  }

  return (
    <window.FilterProvider
      initialState={{
        search: props.savedPlansSearch || '',
        disciplines: props.savedPlansFilterDisc && props.savedPlansFilterDisc !== 'todas' ? [props.savedPlansFilterDisc] : [],
        classes: props.savedPlansFilterClass && props.savedPlansFilterClass !== 'todas' ? [props.savedPlansFilterClass] : [],
        sort: props.savedPlansSort || 'recentes',
        period: props.savedPlansDateFilter || 'todos',
      }}
      classesList={props.classesList || []}
    >
      <SavedPlansInner {...props} NEW_FILTERS_ENABLED={true} />
    </window.FilterProvider>
  );
};