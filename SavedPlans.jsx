window.SavedPlans = function SavedPlans(props) {
  const {
    currentView, setCurrentView,
    savedPlans, setSavedPlans,
    savedPlansSearch, setSavedPlansSearch,
    savedPlansFilterDisc, setSavedPlansFilterDisc,
    savedPlansFilterClass, setSavedPlansFilterClass,
    savedPlansSort = 'recentes', setSavedPlansSort = () => {},
    savedPlansDateFilter = 'todos', setSavedPlansDateFilter = () => {},
    classesList,
    activeDropdownPlanId, setActiveDropdownPlanId,
    viewPlanDetail,
    setActivePlanView,
    handleOpenEditPlan,
    setSharePlanModal,
    setDeleteConfirmPlan,
    setIsBackupModalOpen,
    exportPlanToA4PDF,
    getSubjectColors
  } = props;

  // Debounce 200ms na busca: o input local espelha a digitação e só propaga
  // para setSavedPlansSearch após pausa. O efeito de sync cobre resets
  // externos (Limpar Filtros / Restaurar todos).
  const [searchInput, setSearchInput] = React.useState(savedPlansSearch);
  React.useEffect(() => { setSearchInput(savedPlansSearch); }, [savedPlansSearch]);
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== savedPlansSearch) setSavedPlansSearch(searchInput);
    }, 200);
    return () => clearTimeout(t);
  }, [searchInput, savedPlansSearch, setSavedPlansSearch]);

  // Utils de data (Agente 2): usa window.* com typeof check + fallback local
  // mínimo para o componente funcionar mesmo sem o script plan-date.js.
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

  // Exibição de data (Agente Exibição): window.formatPlanDate com typeof
  // check + fallback local mínimo dd/mm/aaaa. Só exibição, sem mudar dados.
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

  const uniqueDisciplinas = React.useMemo(
    () => [...new Set(savedPlans.map(p => p.disciplina).filter(Boolean))],
    [savedPlans]
  );

  const filteredSavedPlans = React.useMemo(() => {
    const base = savedPlans.filter(plan => {
      const q = savedPlansSearch.toLowerCase().trim();
      const matchesSearch = !q ||
        (plan.tema || '').toLowerCase().includes(q) ||
        (plan.disciplina || '').toLowerCase().includes(q) ||
        (plan.serie || '').toLowerCase().includes(q) ||
        (plan.class_name || '').toLowerCase().includes(q) ||
        (plan.turmaDescricao || '').toLowerCase().includes(q) ||
        (plan.habilidades || []).some(h => (typeof h === 'string' ? h : h.codigo || h.descricao || '').toLowerCase().includes(q));

      const matchesDisc = savedPlansFilterDisc === 'todas' ||
        (plan.disciplina || '').toLowerCase() === savedPlansFilterDisc.toLowerCase();

      const matchedClass = classesList.find(c => c.id === savedPlansFilterClass);
      const matchesClass = savedPlansFilterClass === 'todas' ||
        plan.class_id === savedPlansFilterClass ||
        plan.class_name === (matchedClass ? matchedClass.name : savedPlansFilterClass) ||
        (matchedClass && (plan.turmaDescricao || '').includes(matchedClass.name));

      return matchesSearch && matchesDisc && matchesClass;
    });

    const byDate = base.filter(plan => _matchDatePreset(plan, savedPlansDateFilter));
    return _sortPlans(byDate, savedPlansSort);
  }, [savedPlans, savedPlansSearch, savedPlansFilterDisc, savedPlansFilterClass, savedPlansDateFilter, savedPlansSort, classesList]);

  const isFiltering = savedPlansSearch.trim() !== '' || savedPlansFilterDisc !== 'todas' || savedPlansFilterClass !== 'todas' || savedPlansSort !== 'recentes' || savedPlansDateFilter !== 'todos';

  return (
            <div key="saved-plans-view" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-8 w-full min-w-0 max-w-full overflow-x-hidden space-y-5 pb-40 md:pb-12">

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
                      className="rounded-full border border-border bg-background text-foreground font-bold text-xs sm:text-sm px-3.5 py-2 transition hover:bg-muted flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95"
                      title="Exportar ou Importar Backup de Planos (.json)"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">backup_table</span>
                      <span>Backup &amp; Restaurar</span>
                    </button>
                    <button
                      onClick={() => setCurrentView('novo_plano')}
                      className="rounded-full bg-primary text-primary-foreground font-bold text-xs sm:text-sm px-4 py-2 transition hover:brightness-95 flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary-foreground">add</span>
                      <span>Criar Novo Plano</span>
                    </button>
                  </>}
                />
              </div>

              {/* ── BARRA DE PESQUISA & FILTROS ── */}
              {savedPlans.length > 0 && (
                <div className="bg-card rounded-2xl border border-border p-4 sm:p-6 shadow-xs space-y-4 w-full min-w-0">

                  {/* Header dos Filtros */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">filter_list</span>
                      <span className="font-label-md text-label-md text-foreground font-semibold">Filtros</span>
                      {isFiltering && (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                          {(savedPlansFilterDisc !== 'todas' ? 1 : 0) + (savedPlansFilterClass !== 'todas' ? 1 : 0) + (savedPlansSearch.trim() ? 1 : 0) + (savedPlansSort !== 'recentes' ? 1 : 0) + (savedPlansDateFilter !== 'todos' ? 1 : 0)}
                        </span>
                      )}
                    </div>
                    {isFiltering && (
                      <button
                        onClick={() => {
                          setSearchInput('');
                          setSavedPlansSearch('');
                          setSavedPlansFilterDisc('todas');
                          setSavedPlansFilterClass('todas');
                          setSavedPlansSort('recentes');
                          setSavedPlansDateFilter('todos');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-destructive bg-[#e0245e]/10 border border-[#e0245e]/20 hover:bg-[#e0245e]/15 transition-colors cursor-pointer"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">filter_alt_off</span>
                        <span>Limpar Filtros</span>
                      </button>
                    )}
                  </div>

                  {/* Barra de Pesquisa */}
                  <div className="relative w-full min-w-0">
                    <span aria-hidden="true" className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-[18px] pointer-events-none">
                      search
                    </span>
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Buscar por tema, disciplina, série ou habilidade..."
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-input border border-border text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
                    />
                    {searchInput && (
                      <button
                        onClick={() => { setSearchInput(''); setSavedPlansSearch(''); }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-md hover:bg-muted transition cursor-pointer"
                        title="Limpar busca"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    )}
                  </div>

                  {/* Filtro por Disciplina — Grid Responsivo de Chips Coloridos */}
                  <div className="space-y-2 w-full min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-muted-foreground">menu_book</span>
                      <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                        Disciplina
                      </span>
                      <span className="text-xs font-medium text-muted-foreground">
                        ({uniqueDisciplinas.length})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 w-full">
                      {/* Chip "Todas" */}
                      <button
                        aria-pressed={savedPlansFilterDisc === 'todas'}
                        onClick={() => setSavedPlansFilterDisc('todas')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                          savedPlansFilterDisc === 'todas'
                            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                            : 'bg-transparent text-foreground border border-border hover:bg-muted'
                        }`}
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">apps</span>
                        <span>Todas</span>
                        <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold ${
                          savedPlansFilterDisc === 'todas'
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}>
                          {savedPlans.length}
                        </span>
                      </button>

                      {/* Chips por Disciplina */}
                      {uniqueDisciplinas.map(disc => {
                        const count = savedPlans.filter(p => p.disciplina === disc).length;
                        const colors = getSubjectColors(disc);
                        const isSelected = savedPlansFilterDisc.toLowerCase() === disc.toLowerCase();

                        return (
                          <button
                            key={disc}
                            aria-pressed={isSelected}
                            onClick={() => setSavedPlansFilterDisc(isSelected ? 'todas' : disc)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                              isSelected
                                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                                : `${colors.bg} ${colors.text} border-border hover:shadow-sm hover:scale-[1.02]`
                            }`}
                          >
                            <span aria-hidden="true" className={`material-symbols-outlined text-[14px] ${isSelected ? 'text-primary-foreground' : ''}`}>
                              {colors.icon || 'school'}
                            </span>
                            <span>{disc}</span>
                            <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold ${
                              isSelected
                                ? 'bg-primary-foreground/20 text-primary-foreground'
                                : 'bg-background/70 text-muted-foreground'
                            }`}>
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Filtro por Turma — Chips com Ícone de Turma */}
                  {classesList.length > 0 && (
                    <div className="space-y-2 w-full min-w-0 pt-3 border-t border-border">
                      <div className="flex items-center gap-1.5">
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-primary">groups</span>
                        <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                          Turma
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          ({classesList.length})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 w-full">
                        {/* Chip "Todas" */}
                        <button
                          aria-pressed={savedPlansFilterClass === 'todas'}
                          onClick={() => setSavedPlansFilterClass('todas')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                            savedPlansFilterClass === 'todas'
                              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                              : 'bg-transparent text-foreground border border-border hover:bg-muted'
                          }`}
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">school</span>
                          <span>Todas</span>
                        </button>

                        {/* Chips por Turma */}
                        {classesList.map(cls => {
                          const isSelected = savedPlansFilterClass === cls.id || savedPlansFilterClass === cls.name;
                          const plansInClass = savedPlans.filter(p => p.class_id === cls.id || p.class_name === cls.name).length;
                          const shiftIcon = cls.shift === 'Matutino' ? 'wb_sunny' : cls.shift === 'Vespertino' ? 'wb_twilight' : cls.shift === 'Integral' ? 'schedule' : 'groups';

                          return (
                            <button
                              key={cls.id}
                              aria-pressed={isSelected}
                              onClick={() => setSavedPlansFilterClass(isSelected ? 'todas' : cls.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                                isSelected
                                  ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                                  : 'bg-transparent text-foreground border border-border hover:bg-muted'
                              }`}
                            >
                              <span aria-hidden="true" className={`material-symbols-outlined text-[14px] ${isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                                {shiftIcon}
                              </span>
                              <span>{cls.name}</span>
                              {cls.students_count && (
                                <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${
                                  isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                                }`}>
                                  <span aria-hidden="true" className="material-symbols-outlined text-xs">person</span>
                                  {cls.students_count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Ordenar — Chips de Ordenação */}
                  <div className="space-y-2 w-full min-w-0 pt-3 border-t border-border">
                    <div className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-muted-foreground">sort</span>
                      <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                        Ordenar
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 w-full">
                      {[
                        { key: 'recentes', label: 'Recentes', icon: 'arrow_downward' },
                        { key: 'antigos', label: 'Antigos', icon: 'arrow_upward' },
                        { key: 'az', label: 'A-Z', icon: 'sort_by_alpha' },
                        { key: 'za', label: 'Z-A', icon: 'sort_by_alpha' },
                        { key: 'disciplina', label: 'Por disciplina', icon: 'menu_book' },
                        { key: 'serie', label: 'Por série', icon: 'grade' },
                      ].map(opt => {
                        const isSelected = savedPlansSort === opt.key;
                        return (
                          <button
                            key={opt.key}
                            aria-pressed={isSelected}
                            onClick={() => setSavedPlansSort(opt.key)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                              isSelected
                                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                                : 'bg-transparent text-foreground border border-border hover:bg-muted'
                            }`}
                          >
                            <span aria-hidden="true" className={`material-symbols-outlined text-[14px] ${isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                              {opt.icon}
                            </span>
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Período — Chips de Filtro por Data */}
                  <div className="space-y-2 w-full min-w-0 pt-3 border-t border-border">
                    <div className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-muted-foreground">calendar_month</span>
                      <span className="font-label-sm text-label-sm text-muted-foreground uppercase tracking-wider">
                        Período
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 w-full">
                      {[
                        { key: 'todos', label: 'Todos', icon: 'apps' },
                        { key: 'hoje', label: 'Hoje', icon: 'today' },
                        { key: '7d', label: 'Últimos 7 dias', icon: 'date_range' },
                        { key: '30d', label: 'Últimos 30 dias', icon: 'date_range' },
                        { key: 'mes', label: 'Este mês', icon: 'calendar_month' },
                      ].map(opt => {
                        const isSelected = savedPlansDateFilter === opt.key;
                        return (
                          <button
                            key={opt.key}
                            aria-pressed={isSelected}
                            onClick={() => setSavedPlansDateFilter(opt.key)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-xs font-semibold transition-all duration-200 border cursor-pointer ${
                              isSelected
                                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                                : 'bg-transparent text-foreground border border-border hover:bg-muted'
                            }`}
                          >
                            <span aria-hidden="true" className={`material-symbols-outlined text-[14px] ${isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                              {opt.icon}
                            </span>
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Feedback de Resultados */}
                  {isFiltering && (
                    <div className="flex items-center justify-between pt-2 border-t border-border">
                      <span className="font-body-sm text-body-sm text-muted-foreground">
                        Exibindo <strong className="text-foreground">{filteredSavedPlans.length}</strong> de <strong className="text-foreground">{savedPlans.length}</strong> plano{savedPlans.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ── CONTEÚDO DA LISTA ── */}
              <div className="w-full min-w-0">
                {savedPlans.length === 0 ? (
                  /* Empty State Geral */
                  <div className="flex flex-col items-center justify-center py-20 px-4 text-center w-full min-w-0">
                    <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 shadow-xs">
                      <span aria-hidden="true" className="material-symbols-outlined text-[36px] text-primary">description</span>
                    </div>
                    <div role="status" aria-live="polite">
                    <h3 className="font-bold text-lg text-foreground mb-1">Nenhum plano ainda</h3>
                    <p className="text-muted-foreground text-xs max-w-xs mb-6">Crie seu primeiro plano com a IA pedagógica integrada à BNCC.</p>
                    <button
                      onClick={() => setCurrentView('novo_plano')}
                      className="rounded-full bg-primary text-primary-foreground font-bold text-xs px-5 py-2.5 transition hover:brightness-95 flex items-center gap-1.5 cursor-pointer active:scale-95 mx-auto"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">auto_fix_high</span>
                      <span>Criar Primeiro Plano</span>
                    </button>
                    </div>
                  </div>
                ) : filteredSavedPlans.length === 0 ? (
                  /* Empty State de Busca/Filtro */
                  <div className="bg-card rounded-2xl border border-border p-8 text-center shadow-xs w-full min-w-0 space-y-3">
                    <span aria-hidden="true" className="material-symbols-outlined text-[32px] text-muted-foreground">search_off</span>
                    <h3 className="font-bold text-sm text-foreground">Nenhum plano encontrado</h3>
                    <p className="text-muted-foreground text-xs">Ajuste os filtros ou o termo de busca.</p>
                    <button
                      onClick={() => {
                        setSearchInput('');
                        setSavedPlansSearch('');
                        setSavedPlansFilterDisc('todas');
                        setSavedPlansFilterClass('todas');
                        setSavedPlansSort('recentes');
                        setSavedPlansDateFilter('todos');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-border text-foreground text-xs font-bold transition hover:bg-muted cursor-pointer"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">restart_alt</span>
                      <span>Restaurar todos</span>
                    </button>
                  </div>
                ) : (
                  /* Lista Minimalista & Moderna 100% Responsiva */
                  <div className={`bg-card rounded-2xl border border-border shadow-xs divide-y divide-border w-full min-w-0 max-w-full ${activeDropdownPlanId ? 'overflow-visible' : 'overflow-hidden'}`}>
                    {filteredSavedPlans.map((plan) => {
                      const colors = getSubjectColors(plan.disciplina);
                      const matchedClassName = plan.class_name || (plan.turmaDescricao && plan.turmaDescricao.startsWith('Turma: ') ? plan.turmaDescricao.split(' (')[0].replace('Turma: ', '') : null);

                      return (
                        <div
                          key={plan.id}
                          onClick={() => viewPlanDetail(plan)}
                          className={`group relative flex items-center justify-between gap-3 px-3.5 py-3 sm:px-5 sm:py-4 border-l-4 ${colors.border} hover:bg-muted/60 transition-all cursor-pointer w-full min-w-0 max-w-full ${activeDropdownPlanId === plan.id ? 'z-40 overflow-visible' : 'z-10 overflow-hidden'}`}
                        >
                          {/* Lado Esquerdo: Ícone + Textos */}
                          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 overflow-hidden">
                            {/* Ícone da disciplina */}
                            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex-shrink-0 flex items-center justify-center ${colors.bg} ${colors.text} transition-transform group-hover:scale-105`}>
                              <span aria-hidden="true" className="material-symbols-outlined text-[18px] sm:text-[20px]">{colors.icon || 'school'}</span>
                            </div>

                            {/* Detalhes do Plano */}
                            <div className="min-w-0 flex-1 overflow-hidden">
                              {/* Linha superior: Tag Disciplina + Badge Turma + Data */}
                              <div className="flex items-center gap-1.5 mb-0.5 flex-wrap min-w-0">
                                <span className={`text-xs sm:text-xs font-bold uppercase tracking-wider ${colors.text} truncate`}>
                                  {plan.disciplina || 'Geral'}
                                </span>

                                {matchedClassName && (
                                  <>
                                    <span className="text-border">•</span>
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-accent text-foreground font-bold text-xs border border-border shrink-0">
                                      <span>{matchedClassName}</span>
                                    </span>
                                  </>
                                )}

                                <span className="text-border">•</span>
                                <span className="text-xs text-muted-foreground font-medium shrink-0">
                                  {_formatPlanDate(plan)}
                                </span>
                              </div>

                              {/* Título com destaque no hover */}
                              <h3 className="font-bold text-xs sm:text-sm text-foreground group-hover:text-primary transition-colors truncate max-w-full">
                                {plan.tema}
                              </h3>

                              {/* Linha de Metadados: Série e Duração */}
                              <div className="flex items-center gap-2 mt-0.5 text-xs sm:text-xs text-muted-foreground min-w-0 truncate">
                                <span>{plan.serie}</span>
                                <span className="text-border">•</span>
                                <span>{plan.duracao}</span>
                                {plan.habilidades?.length > 0 && (
                                  <>
                                    <span className="text-border">•</span>
                                    <span>{plan.habilidades.length} hab.</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Lado Direito: Ações Rápidas */}
                          <div className="flex items-center gap-1 shrink-0">
                            {/* Botão Exportar PDF Rápido */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                exportPlanToA4PDF(plan);
                              }}
                              className="p-1.5 sm:p-2 rounded-full text-muted-foreground hover:text-destructive hover:bg-[#f4245e]/10 transition cursor-pointer"
                              title="Baixar PDF (.pdf)"
                            >
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                            </button>

                            {/* Menu 3 Pontinhos */}
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveDropdownPlanId(activeDropdownPlanId === plan.id ? null : plan.id);
                                }}
                                className={`p-1.5 sm:p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer flex items-center justify-center ${
                                  activeDropdownPlanId === plan.id ? 'bg-muted text-primary' : ''
                                }`}
                                title="Mais opções"
                              >
                                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">more_vert</span>
                              </button>

                              {/* Menu Dropdown */}
                              {activeDropdownPlanId === plan.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 top-full mt-1 w-48 bg-card border border-border rounded-xl shadow-lg py-1 z-50 animate-slide-up"
                                >
                                  <button
                                    onClick={() => {
                                      viewPlanDetail(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted hover:text-primary flex items-center gap-2 transition cursor-pointer"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">visibility</span>
                                    <span>Visualizar Plano</span>
                                  </button>

                                  <button
                                    onClick={() => handleOpenEditPlan(plan)}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted hover:text-primary flex items-center gap-2 transition cursor-pointer"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">edit</span>
                                    <span>Editar Plano</span>
                                  </button>

                                  {/* Opção Compartilhar */}
                                  <button
                                    onClick={() => {
                                      setSharePlanModal(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-foreground hover:bg-muted hover:text-primary flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">share</span>
                                    <span>Compartilhar</span>
                                  </button>

                                  <div className="h-px bg-border my-1"></div>

                                  {/* Opção Deletar */}
                                  <button
                                    onClick={() => {
                                      setDeleteConfirmPlan(plan);
                                      setActiveDropdownPlanId(null);
                                    }}
                                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-destructive hover:bg-[#f4245e]/10 flex items-center gap-2.5 transition cursor-pointer"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-destructive">delete</span>
                                    <span>Deletar Plano</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Seta indicativa de abertura no clique */}
                            <span aria-hidden="true" className="material-symbols-outlined text-border group-hover:text-primary group-hover:translate-x-1 transition-all text-[20px] ml-1">
                              chevron_right
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
};
