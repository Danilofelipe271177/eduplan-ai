window.Explorer = function Explorer(props) {
  const {
    currentView, setCurrentView,
    allLocalSkills, skills, loadingSkills,
    filters, setFilters,
    currentPage, setCurrentPage,
    totalPages, totalSkills,
    basket, toggleBasket,
    openSkillDetail,
    formatGradeLabel,
    cleanAndFormatSkillText,
    filterOptions,
    activeQuickChip, setActiveQuickChip,
    QUICK_PEDAGOGICAL_SUGGESTIONS
  } = props;

  return (
          <div key="explorer-view" className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 py-3 md:py-8 w-full min-w-0 max-w-full overflow-x-hidden space-y-4 sm:space-y-6 pb-40 md:pb-12">

            {/* Header Banner (100% Responsivo) */}
            <window.PageHero
              badgeIcon="travel_explore"
              badge="BNCC & Diretrizes RN"
              title="Explorador Curricular"
              titleId="explorer-title"
              subtitle={<>Consulte {allLocalSkills.length ? new Intl.NumberFormat('pt-BR').format(allLocalSkills.length) : '…'} habilidades com busca semântica e filtros pedagógicos.</>}
              actions={<>
                <div className="inline-flex items-center justify-center gap-1.5 bg-card border border-border rounded-full text-foreground font-semibold text-xs px-3 py-2 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-[#00b87a]"></span>
                  <span>{allLocalSkills.length ? new Intl.NumberFormat('pt-BR').format(allLocalSkills.length) : '…'} Habilidades Ativas</span>
                </div>
                <button
                  onClick={() => setCurrentView('novo_plano')}
                  className="rounded-full bg-primary text-primary-foreground font-bold text-xs sm:text-sm px-4 py-2 transition hover:brightness-95 flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary-foreground">auto_fix_high</span>
                  <span>Criar Novo Plano</span>
                </button>
              </>}
            />

            {/* Painel de Filtros e Busca Inteligente */}
            <div className="bg-card border border-border rounded-2xl p-3 sm:p-5 md:p-6 shadow-xs space-y-3.5 w-full min-w-0">

              {/* Barra de Busca Principal */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground flex items-center gap-1">
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">search</span>
                    <span>Pesquisa Curricular</span>
                  </span>
                  {filters.q && (
                    <span className="text-xs font-bold text-primary">
                      {totalSkills.toLocaleString('pt-BR')} resultado{totalSkills !== 1 ? 's' : ''} • ordenado por relevância
                    </span>
                  )}
                </div>

                <div className="relative w-full min-w-0">
                  <span aria-hidden="true" className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-[18px] pointer-events-none">search</span>
                  <input
                    type="text"
                    value={filters.q}
                    onChange={e => {
                      const val = e.target.value;
                      setFilters(prev => ({ ...prev, q: val }));
                      setActiveQuickChip('');
                      setCurrentPage(1);
                    }}
                    placeholder="Buscar por código (ex: EF01CI02) ou conceito..."
                    className="w-full bg-input border border-border rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring outline-none transition"
                  />
                  {filters.q && (
                    <button
                      onClick={() => {
                        setFilters(prev => ({ ...prev, q: '' }));
                        setActiveQuickChip('');
                        setCurrentPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Sugestões Rápidas em Duas Linhas (Sem Barra de Rolagem Horizontal) */}
              <div className="space-y-1.5 w-full">
                <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[15px] text-amber-500">tips_and_updates</span>
                  <span>Sugestões Rápidas:</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 w-full">
                  {QUICK_PEDAGOGICAL_SUGGESTIONS.map(chip => {
                    const isSelected = activeQuickChip === chip.id || (filters.q && filters.q.toLowerCase() === chip.query.toLowerCase());
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          if (isSelected) {
                            setFilters(prev => ({ ...prev, q: '' }));
                            setActiveQuickChip('');
                          } else {
                            setFilters(prev => ({ ...prev, q: chip.query }));
                            setActiveQuickChip(chip.id);
                          }
                          setCurrentPage(1);
                        }}
                        className={`quick-chip quick-chip-${chip.id}${isSelected ? ' active' : ''}`}
                        title={chip.label}
                      >
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined chip-icon"
                          style={{ fontVariationSettings: isSelected ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                        >
                          {chip.icon}
                        </span>
                        <span className="truncate">{chip.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Selects Responsivos em Grade */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 w-full min-w-0">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Ano / Faixa</label>
                  <select
                    value={filters.ano}
                    onChange={e => { setFilters(prev => ({ ...prev, ano: e.target.value })); setCurrentPage(1); }}
                    className="w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Todos os Anos / Faixas</option>
                    {(filterOptions.anos_grupos || []).map(group => (
                      <optgroup key={group.grupo || group.label} label={group.grupo || group.label}>
                        {(group.opcoes || group.options || []).map(opt => (
                          <option key={opt.valor || opt.value} value={opt.valor || opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Componente</label>
                  <select
                    value={filters.componente}
                    onChange={e => { setFilters(prev => ({ ...prev, componente: e.target.value })); setCurrentPage(1); }}
                    className="w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Todos os Componentes</option>
                    {(filterOptions.componentes || []).map(comp => (
                      <option key={comp} value={comp}>{comp}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Etapa de Ensino</label>
                  <select
                    value={filters.etapa}
                    onChange={e => { setFilters(prev => ({ ...prev, etapa: e.target.value })); setCurrentPage(1); }}
                    className="w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Todas as Etapas</option>
                    {(filterOptions.etapas || []).map(et => (
                      <option key={et} value={et}>{et}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Botões de Filtros Rápidos (Grade 2x2 no Mobile) */}
              <div className="pt-2 border-t border-border">
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_bncc: !prev.apenas_bncc, apenas_computacao: false, apenas_rn_comp: false })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_bncc
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'border border-border hover:bg-muted text-foreground'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">menu_book</span>
                    <span>BNCC</span>
                  </button>

                  <button
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_computacao: !prev.apenas_computacao, apenas_bncc: false, apenas_rn_comp: false })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_computacao
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'border border-border hover:bg-muted text-foreground'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">memory</span>
                    <span>Computação</span>
                  </button>

                  <button
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_rn_comp: !prev.apenas_rn_comp, apenas_bncc: false, apenas_computacao: false })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_rn_comp
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'border border-border hover:bg-muted text-foreground'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">label</span>
                    <span>Diretrizes RN</span>
                  </button>

                  <button
                    onClick={() => { setFilters(prev => ({ ...prev, apenas_foco: !prev.apenas_foco })); setCurrentPage(1); }}
                    className={`px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      filters.apenas_foco
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'border border-border hover:bg-muted text-foreground'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">target</span>
                    <span>Mapa de Foco</span>
                  </button>
                </div>

                {(filters.q || filters.etapa || filters.componente || filters.ano || filters.apenas_bncc || filters.apenas_foco || filters.apenas_computacao || filters.apenas_rn_comp) && (
                  <button
                    onClick={() => {
                      setFilters({ q: '', etapa: '', componente: '', ano: '', apenas_bncc: false, apenas_foco: false, apenas_computacao: false, apenas_rn_comp: false });
                      setActiveQuickChip('');
                      setCurrentPage(1);
                    }}
                    className="w-full sm:w-auto mt-2 px-3 py-1 rounded-full text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/20 hover:bg-destructive/15 transition flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">filter_alt_off</span>
                    <span>Limpar Filtros</span>
                  </button>
                )}
              </div>
            </div>

            {/* Contador de Habilidades e Status */}
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold px-1">
              <div>
                <strong className="text-foreground font-bold">{totalSkills.toLocaleString('pt-BR')}</strong> habilidades
              </div>
              <div>
                Pág. <strong className="text-foreground font-bold">{currentPage}</strong> / <strong className="text-foreground font-bold">{totalPages}</strong>
              </div>
            </div>

            {/* Grid de Cards de Habilidades (100% Fluido e Responsivo) */}
            {loadingSkills ? (
              <div role="status" aria-live="polite" aria-busy="true" aria-label="Carregando catálogo pedagógico">
                <window.SkeletonCard lines={6} />
                <p className="text-center text-xs font-semibold text-muted-foreground mt-4">Carregando catálogo pedagógico...</p>
              </div>
            ) : skills.length === 0 ? (
              <div className="p-8 text-center bg-card rounded-2xl border border-border space-y-3 w-full">
                <span aria-hidden="true" className="material-symbols-outlined text-muted-foreground text-[40px]">search_off</span>
                <h3 className="font-bold text-foreground text-sm">Nenhuma habilidade encontrada</h3>
                <p className="text-muted-foreground text-xs">Tente ajustar os filtros selecionados ou limpar a busca.</p>
                <button
                  onClick={() => {
                    setFilters({ q: '', etapa: '', componente: '', ano: '', apenas_bncc: false, apenas_foco: false, apenas_computacao: false, apenas_rn_comp: false });
                    setActiveQuickChip('');
                    setCurrentPage(1);
                  }}
                  className="rounded-full bg-primary text-primary-foreground px-4 py-2 font-bold text-xs transition hover:brightness-95 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">refresh</span>
                  <span>Ver Todas as Habilidades</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5 w-full min-w-0">
                {skills.map((skill, idx) => {
                  const codigo = skill.codigo || '';
                  const inBasket = basket.includes(codigo);
                  const gradeLabel = formatGradeLabel(skill);
                  const isRnDirect = skill.diretriz_rn === true || skill.tag === 'Diretrizes do RN' || codigo.endsWith('RN') || codigo.startsWith('RN-COMP');
                  const isRnExclusive = codigo.endsWith('RN') || skill.origem_rn === 'Estadual (RN)' || (skill.tag && skill.tag.startsWith('RN')) || skill.tag === 'Diretrizes do RN';
                  const isComp = (codigo.includes('CO') || skill.componente === 'Computação' || skill.tag === 'BNCC Computação') && !isRnExclusive;
                  const semanticMatch = skill.semanticMatch || 0;
                  const hasActiveQuery = !!(filters.q && filters.q.trim());
                  const showSemanticBadge = hasActiveQuery && semanticMatch > 0;
                  const matchTypeLabels = {
                    exact_code: 'Código exato',
                    partial_code: 'Prefixo de código',
                    code_prefix: 'Prefixo de código',
                    exact_phrase: 'Frase exata',
                    hybrid: 'Híbrida',
                    semantic: 'Similaridade semântica',
                    semantic_similarity: 'Similaridade semântica'
                  };
                  const matchTypeLabel = matchTypeLabels[skill.match_type] || (skill.match_type ? skill.match_type : 'Similaridade semântica');
                  // EDU-10: faixa qualitativa, sem percentual fabricado.
                  const semanticBand = semanticMatch >= 70 ? 'alta' : semanticMatch >= 40 ? 'média' : 'baixa';
                  const semanticTooltip = showSemanticBadge
                    ? ('Relevância ' + semanticBand + ' • ' + matchTypeLabel)
                    : '';
                  const semanticBadgeClass = semanticMatch >= 70
                    ? 'bg-primary text-primary-foreground border-primary'
                    : semanticMatch >= 40
                      ? 'bg-primary/10 text-primary border-primary/30'
                      : 'bg-muted text-muted-foreground border-border';

                  return (
                    <div
                      key={codigo || 'unknown-' + idx}
                      className="bg-card border border-border rounded-2xl p-3 sm:p-4 md:p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between w-full min-w-0 max-w-full overflow-visible "
                    >
                      <div className="space-y-2 min-w-0">
                        {/* Header do Card com Código e Badges */}
                        <div className="flex items-center justify-between gap-1.5 flex-nowrap w-full min-w-0">
                          <span className="bg-primary/10 text-primary border border-primary/30 font-mono text-xs font-bold px-2 py-0.5 rounded-full shrink-0">
                            {codigo}
                          </span>

                          <div className="flex items-center gap-1 flex-wrap justify-end shrink-0">
                            {showSemanticBadge && (
                              <span
                                title={semanticTooltip}
                                aria-label={semanticTooltip}
                                className={'text-xs font-extrabold px-1.5 py-0.5 rounded-full border shrink-0 inline-flex items-center gap-0.5 ' + semanticBadgeClass}
                              >
                                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">psychology</span>
                                <span>{'Relevância ' + semanticBand}</span>
                              </span>
                            )}
                            {skill.em_foco && (
                              <span className="bg-[#f7b928]/15 text-amber-700 dark:text-amber-400 text-xs font-bold px-1.5 py-0.5 rounded-full border border-[#f7b928]/30 shrink-0 inline-flex items-center gap-1">
                                <span aria-hidden="true" className="material-symbols-outlined text-[13px] font-normal">filter_center_focus</span>
                                Foco
                              </span>
                            )}
                            {isRnExclusive ? (
                              <span className="bg-muted text-foreground text-xs font-bold px-1.5 py-0.5 rounded-full border border-border shrink-0">
                                Diretriz RN
                              </span>
                            ) : isComp ? (
                              <span className="bg-primary/10 text-primary text-xs font-bold px-1.5 py-0.5 rounded-full border border-primary/30 shrink-0">
                                Computação
                              </span>
                            ) : (
                              <span className="bg-[#00b87a]/10 text-[#00b87a] text-xs font-bold px-1.5 py-0.5 rounded-full border border-[#00b87a]/30 shrink-0">
                                BNCC
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Disciplina & Série */}
                        <div className="text-xs font-semibold text-primary flex items-center gap-1 min-w-0">
                          <span className="truncate">{skill.componente || skill.area || (isRnDirect ? 'Computação' : 'Geral')}</span>
                          <span className="text-border">•</span>
                          <span className="text-muted-foreground shrink-0">{gradeLabel || (isRnDirect ? 'Diretrizes (RN)' : 'Geral')}</span>
                        </div>

                        {/* Enunciado Formatado */}
                        <p className="text-xs text-foreground leading-relaxed line-clamp-4 text-justify break-words">
                          {cleanAndFormatSkillText(skill.habilidade).join('\n\n')}
                        </p>

                        {/* Unidade Temática */}
                        {skill.unidade_tematica && (
                          <div className="text-xs text-muted-foreground bg-muted p-1.5 rounded-lg border border-border truncate">
                            <span className="font-semibold text-foreground">Unidade:</span> {skill.unidade_tematica}
                          </div>
                        )}
                      </div>

                      {/* Card Actions com Áreas de Toque Amplo */}
                      <div className="pt-2.5 border-t border-border flex items-center justify-between gap-1.5 mt-3 w-full min-w-0">
                        <button
                          onClick={() => openSkillDetail(codigo)}
                          className="text-xs font-bold text-primary hover:underline flex items-center gap-1 py-1 px-1 shrink-0 cursor-pointer"
                        >
                          <span>Ver Detalhes</span>
                          <span aria-hidden="true" className="material-symbols-outlined text-sm">arrow_forward</span>
                        </button>

                        <button
                          onClick={() => toggleBasket(codigo)}
                          aria-pressed={inBasket}
                          aria-label={inBasket ? `Remover ${codigo} da cesta` : `Incluir ${codigo} na cesta`}
                          className={`text-xs font-bold px-2.5 py-1.5 rounded-full transition flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer ${
                            inBasket
                              ? 'bg-primary text-primary-foreground shadow-xs'
                              : 'border border-border hover:bg-muted text-foreground'
                          }`}
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">{inBasket ? 'check' : 'add'}</span>
                          <span>{inBasket ? 'Incluído' : '+ Incluir'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Controles de Paginação */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between sm:justify-center gap-2 pt-3 pb-8 w-full min-w-0">
                <button
                  disabled={currentPage === 1}
                  onClick={() => { setCurrentPage(prev => Math.max(prev - 1, 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="px-3 py-1.5 bg-card border border-border rounded-full text-xs font-bold text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition cursor-pointer"
                >
                  ← Anterior
                </button>
                <span className="text-xs text-muted-foreground font-semibold">
                  {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => { setCurrentPage(prev => Math.min(prev + 1, totalPages)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="px-3 py-1.5 bg-card border border-border rounded-full text-xs font-bold text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition cursor-pointer"
                >
                  Próxima →
                </button>
              </div>
            )}

            {/* Barra Flutuante da Cesta de Habilidades (Mobile Quick Action) */}
            {basket.length > 0 && (
              <div className="md:hidden fixed bottom-20 left-3 right-3 z-40 bg-foreground text-background p-3 rounded-2xl shadow-lg border border-border flex items-center justify-between gap-2 animate-slide-up">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                    {basket.length}
                  </span>
                  <span className="text-xs font-bold">
                    {basket.length === 1 ? '1 Habilidade na Cesta' : `${basket.length} Habilidades na Cesta`}
                  </span>
                </div>
                <button
                  onClick={() => setCurrentView('novo_plano')}
                  className="px-3 py-1.5 bg-primary text-primary-foreground hover:brightness-95 rounded-full text-xs font-extrabold flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                >
                  <span>Planejar</span>
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              </div>
            )}

          </div>
  );
};
