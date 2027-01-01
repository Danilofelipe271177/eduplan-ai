window.Explorer = function Explorer(props) {
  const {
    currentView, setCurrentView,
    allLocalSkills, skills, loadingSkills,
    filters, setFilters,
    currentPage, setCurrentPage,
    totalPages, totalSkills,
    basket, toggleBasket, setBasket,
    openSkillDetail,
    formatGradeLabel,
    cleanAndFormatSkillText,
    filterOptions,
    activeQuickChip, setActiveQuickChip,
    QUICK_PEDAGOGICAL_SUGGESTIONS,
    novoPlanoForm,
    setNovoPlanoForm
  } = props;

  const quickSuggestions = (typeof window !== 'undefined' && window.selectQuickSuggestions)
    ? window.selectQuickSuggestions(filters)
    : (QUICK_PEDAGOGICAL_SUGGESTIONS || []).slice(0, 10);

  // Fase 3 da adequação MEC: filtro da matriz EDM (etapa da matriz →
  // objeto de aprendizagem → eixo cognitivo), compacto e fechado por
  // padrão para não ocupar espaço. Só recorta as 109 da matriz.
  const matrizAtiva = !!(filters.apenas_matriz || filters.matriz_etapa
    || filters.matriz_objeto || filters.matriz_eixo_cognitivo);
  const [matrizDados, setMatrizDados] = React.useState(
    () => (typeof window !== 'undefined' ? window.__matrizEdmDados || null : null));
  React.useEffect(() => {
    if (!matrizAtiva || matrizDados || !window.loadMatrizEdm) return;
    let vivo = true;
    window.loadMatrizEdm().then((dados) => { if (vivo && dados) setMatrizDados(dados); });
    return () => { vivo = false; };
  }, [matrizAtiva, matrizDados]);
  const matrizOpcoes = (matrizAtiva && matrizDados && window.opcoesFiltroMatrizEdm)
    ? window.opcoesFiltroMatrizEdm({
        etapa: filters.matriz_etapa || '',
        objeto: filters.matriz_objeto || '',
        eixo_cognitivo: filters.matriz_eixo_cognitivo || '',
      }, matrizDados)
    : null;
  const matrizTotal = (matrizAtiva && matrizDados && window.codigosFiltroMatrizEdm)
    ? window.codigosFiltroMatrizEdm({
        etapa: filters.matriz_etapa || '',
        objeto: filters.matriz_objeto || '',
        eixo_cognitivo: filters.matriz_eixo_cognitivo || '',
      }, matrizDados).length
    : null;
  const limparFiltros = () => {
    setFilters({
      q: '', etapa: '', componente: '', ano: '',
      apenas_bncc: false, apenas_foco: false,
      apenas_computacao: false, apenas_rn_comp: false,
      apenas_matriz: false, matriz_etapa: '',
      matriz_objeto: '', matriz_eixo_cognitivo: '',
    });
    setActiveQuickChip('');
    setCurrentPage(1);
  };

  const handleIncludeAndPlan = (codigo) => {
    const skill = skills.find(s => s.codigo === codigo) || allLocalSkills.find(s => s.codigo === codigo);
    setBasket([codigo]);
    if (setNovoPlanoForm && skill) {
      setNovoPlanoForm(prev => ({
        ...prev,
        serie: skill.etapa || skill.ano || prev.serie,
        disciplina: skill.componente || skill.area || prev.disciplina
      }));
    }
    setCurrentView('novo_plano');
  };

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
                  <span aria-hidden="true" className="app-icon text-[16px] text-primary-foreground" data-icon="magic-wand" />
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
                    <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="magnifying-glass" />
                    <span>Pesquisa Curricular</span>
                  </span>
                  {filters.q && (
                    <span className="text-xs font-bold text-primary">
                      {totalSkills.toLocaleString('pt-BR')} resultado{totalSkills !== 1 ? 's' : ''} • ordenado por relevância
                    </span>
                  )}
                </div>

                <div className="relative w-full min-w-0">
                  <span aria-hidden="true" className="app-icon absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-[18px] pointer-events-none" data-icon="magnifying-glass" />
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
                      <span aria-hidden="true" className="app-icon text-[16px]" data-icon="x" />
                    </button>
                  )}
                </div>
              </div>

              {/* Sugestões Rápidas dinâmicas: rodízio semanal sem filtro,
                  temas coerentes com componente/etapa/ano com filtro.
                  Recorte sem tema coerente nem transversal: seção some. */}
              {quickSuggestions.length > 0 && (
              <div className="space-y-1.5 w-full">
                <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <span className="app-icon text-[15px] text-amber-500" data-icon="lightbulb" />
                  <span>Sugestões Rápidas:</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 w-full">
                  {quickSuggestions.map(chip => {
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
                        className={`quick-chip quick-chip-tone-${chip.tone || 0}${isSelected ? ' active' : ''}`}
                        title={chip.label}
                      >
                        <span
                          aria-hidden="true"
                          className="app-icon chip-icon"
                          style={{ fontVariationSettings: isSelected ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
                         data-icon={chip.icon} />
                        <span className="truncate">{chip.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              {/* 3 Selects Responsivos em Grade */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 w-full min-w-0">
                <div>
                  <label htmlFor="explorer-ano" className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Ano / Faixa</label>
                  <select
                    id="explorer-ano"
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
                  <label htmlFor="explorer-componente" className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Componente</label>
                  <select
                    id="explorer-componente"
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
                  <label htmlFor="explorer-etapa" className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Etapa de Ensino</label>
                  <select
                    id="explorer-etapa"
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
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="book-open" />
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
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="cpu" />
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
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="tag" />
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
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="target" />
                    <span>Mapa de Foco</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={matrizAtiva}
                    aria-expanded={matrizAtiva}
                    onClick={() => {
                      setFilters(prev => (matrizAtiva
                        ? { ...prev, apenas_matriz: false, matriz_etapa: '', matriz_objeto: '', matriz_eixo_cognitivo: '' }
                        : { ...prev, apenas_matriz: true }));
                      setCurrentPage(1);
                    }}
                    className={`col-span-2 sm:col-span-1 px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${
                      matrizAtiva
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'border border-border hover:bg-muted text-foreground'
                    }`}
                  >
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="grid-nine" />
                    <span>Matriz EDM (MEC)</span>
                  </button>
                </div>

                {matrizAtiva && (
                  <div className="matriz-filtro" aria-label="Filtro da Matriz de Competências Digitais e Midiáticas">
                    <p className="matriz-filtro-nota">
                      Recorta só as <strong>109 habilidades da matriz</strong> (MEC/SEB,
                      dez/2026) — recorte avaliativo, não currículo. Eixo cognitivo é a
                      operação predominante, não nível.
                      {matrizTotal !== null && (
                        <> <strong>{matrizTotal}</strong> habilidade{matrizTotal !== 1 ? 's' : ''} neste recorte da matriz.</>
                      )}
                    </p>
                    {matrizOpcoes ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full min-w-0">
                        <div>
                          <label htmlFor="explorer-matriz-etapa" className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Etapa da matriz</label>
                          <select
                            id="explorer-matriz-etapa"
                            value={filters.matriz_etapa || ''}
                            onChange={e => {
                              const etapa = e.target.value;
                              setFilters(prev => ({
                                ...prev, apenas_matriz: true, matriz_etapa: etapa,
                                // Objeto e eixo são da etapa: trocar a etapa limpa os dois.
                                matriz_objeto: '', matriz_eixo_cognitivo: '',
                              }));
                              setCurrentPage(1);
                            }}
                            className="w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                          >
                            <option value="">Todas as etapas da matriz</option>
                            {matrizOpcoes.etapas.map(et => (
                              <option key={et.valor} value={et.valor}>{et.rotulo} ({et.total})</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="explorer-matriz-objeto" className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Objeto de aprendizagem</label>
                          <select
                            id="explorer-matriz-objeto"
                            value={filters.matriz_objeto || ''}
                            onChange={e => {
                              const objeto = e.target.value;
                              const opcao = matrizOpcoes.objetos.find(o => o.valor === objeto);
                              setFilters(prev => ({
                                ...prev, apenas_matriz: true, matriz_objeto: objeto,
                                matriz_etapa: opcao ? opcao.etapa : prev.matriz_etapa,
                              }));
                              setCurrentPage(1);
                            }}
                            className="w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                          >
                            <option value="">Todos os objetos</option>
                            {matrizOpcoes.objetos.map(o => (
                              <option key={o.etapa + o.valor} value={o.valor}>
                                {o.valor} ({o.total}){o.eixo_conhecimento ? ' · ' + o.eixo_conhecimento : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="explorer-matriz-eixo" className="text-xs font-bold text-muted-foreground uppercase block mb-0.5">Eixo cognitivo</label>
                          <select
                            id="explorer-matriz-eixo"
                            value={filters.matriz_eixo_cognitivo || ''}
                            onChange={e => {
                              setFilters(prev => ({ ...prev, apenas_matriz: true, matriz_eixo_cognitivo: e.target.value }));
                              setCurrentPage(1);
                            }}
                            className="w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                          >
                            <option value="">Todos os eixos cognitivos</option>
                            {matrizOpcoes.eixos_cognitivos.map(eixo => (
                              <option key={eixo.valor} value={eixo.valor}>{eixo.valor} ({eixo.total})</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <p className="matriz-filtro-nota" role="status">Carregando a matriz…</p>
                    )}
                    {matrizTotal === 0 && (
                      <p className="matriz-filtro-vazia" role="note">
                        Sem enunciado nesta matriz para esta combinação — é recorte
                        avaliativo, não quer dizer que não se ensina.
                      </p>
                    )}
                  </div>
                )}

                {(filters.q || filters.etapa || filters.componente || filters.ano || filters.apenas_bncc || filters.apenas_foco || filters.apenas_computacao || filters.apenas_rn_comp || matrizAtiva) && (
                  <button
                    onClick={limparFiltros}
                    className="w-full sm:w-auto mt-2 px-3 py-1 rounded-full text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/20 hover:bg-destructive/15 transition flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="funnel-x" />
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

            {/* Legenda dos eixos do conhecimento da Educação Digital e
                Midiática (só quando a página tem eixo) + nota de fonte da
                matriz MEC (fase 1: nomes certos, sem selo por habilidade) */}
            {skills.some((s) => window.EixoTheme.info(s)) && (
              <div>
                <div className="eixo-legenda" role="note" aria-label="Eixos do conhecimento da Educação Digital e Midiática">
                  <span className="eixo-legenda-titulo">Educação Digital e Midiática — eixos do conhecimento:</span>
                  {window.EixoTheme.lista().map((e) => (
                    <span key={e.slug} className={'eixo--' + e.slug + ' eixo-legenda-item'}>
                      <span className="eixo-dot" aria-hidden="true" />
                      <span className="eixo-label">{e.nome}</span>
                    </span>
                  ))}
                </div>
                <p className="eixo-legenda-fonte">
                  Terminologia da Matriz de Referência para Avaliação de Competências
                  Digitais e Midiáticas — MEC/SEB, dez/2026 (Anexo VII do GT, Portaria
                  SEB/MEC nº 56/2026): recorte avaliativo sobre 109 das 141 habilidades
                  de Computação, não currículo. Cidadania digital é dimensão
                  transversal, não um quarto eixo.
                </p>
              </div>
            )}

            {/* Grid de Cards de Habilidades (100% Fluido e Responsivo) */}
            {loadingSkills ? (
              <div role="status" aria-live="polite" aria-busy="true" aria-label="Carregando catálogo pedagógico">
                <window.SkeletonCard lines={6} />
                <p className="text-center text-xs font-semibold text-muted-foreground mt-4">Carregando catálogo pedagógico...</p>
              </div>
            ) : skills.length === 0 ? (
              <div className="p-8 text-center bg-card rounded-2xl border border-border space-y-3 w-full">
                <span aria-hidden="true" className="app-icon text-muted-foreground text-[40px]" data-icon="magnifying-glass" />
                <h3 className="font-bold text-foreground text-sm">Nenhuma habilidade encontrada</h3>
                <p className="text-muted-foreground text-xs">Tente ajustar os filtros selecionados ou limpar a busca.</p>
                <button
                  onClick={limparFiltros}
                  className="rounded-full bg-primary text-primary-foreground px-4 py-2 font-bold text-xs transition hover:brightness-95 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span aria-hidden="true" className="app-icon text-[16px]" data-icon="arrows-clockwise" />
                  <span>Ver Todas as Habilidades</span>
                </button>
              </div>
            ) : (
              <div className="skill-grid">
                {skills.map((skill, idx) => {
                  const codigo = skill.codigo || '';
                  const inBasket = basket.includes(codigo);
                  const gradeLabel = formatGradeLabel(skill);
                  const isRnDirect = window.SkillOrigin.isRn(skill);
                  const isRnExclusive = isRnDirect;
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
                  const semanticTooltip = showSemanticBadge
                    ? ('Relevância semântica: ' + semanticMatch + '% • ' + matchTypeLabel)
                    : '';
                  const semanticBadgeClass = semanticMatch >= 90
                    ? 'bg-primary text-primary-foreground border-primary'
                    : semanticMatch >= 75
                      ? 'bg-primary/10 text-primary border-primary/30'
                      : 'bg-muted text-muted-foreground border-border';

                  const habilidadeTexto = cleanAndFormatSkillText(skill.habilidade).join('\n\n');

                  return (
                    <article
                      key={codigo || 'unknown-' + idx}
                      data-eixo={window.EixoTheme.info(skill) ? window.EixoTheme.info(skill).slug : 'none'}
                      className={'skill-card eixo-bar ' + window.EixoTheme.classe(skill)}
                    >
                      <div className="skill-card__head">
                        <span className="skill-card__code">{codigo}</span>

                        <div className="skill-card__badges">
                          {window.EixoTheme.info(skill) && (
                            <span
                              className={'eixo-chip eixo--' + window.EixoTheme.info(skill).slug}
                              title={'Eixo: ' + window.EixoTheme.nome(skill)}
                            >
                              {window.EixoTheme.info(skill).curto}
                            </span>
                          )}
                          {showSemanticBadge && (
                            <span
                              title={semanticTooltip}
                              aria-label={semanticTooltip}
                              className={'text-xs font-extrabold px-1.5 py-0.5 rounded-full border shrink-0 inline-flex items-center gap-0.5 ' + semanticBadgeClass}
                            >
                              <span aria-hidden="true" className="app-icon text-[14px]" data-icon="brain" />
                              <span>{semanticMatch}%</span>
                            </span>
                          )}
                          {skill.em_foco && (
                            <span className="skill-card__foco">
                              <span aria-hidden="true" className="app-icon text-[13px] font-normal" data-icon="crosshair" />
                              Foco
                            </span>
                          )}
                          {isRnExclusive ? (
                            <span className="bg-muted text-foreground text-xs font-bold px-1.5 py-0.5 rounded-full border border-border shrink-0">
                              RN
                            </span>
                          ) : isComp ? (
                            <span className="bg-muted text-foreground/90 text-xs font-bold px-1.5 py-0.5 rounded-full border border-border shrink-0">
                              Computação
                            </span>
                          ) : (
                            <span className="bg-[#00b87a]/10 text-[#00b87a] text-xs font-bold px-1.5 py-0.5 rounded-full border border-[#00b87a]/30 shrink-0">
                              BNCC
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="skill-card__meta">
                        <span className="skill-card__meta-dot" aria-hidden="true" />
                        <span className="truncate">{skill.componente || skill.area || (isRnDirect ? 'Computação' : 'Geral')}</span>
                        <span aria-hidden="true">•</span>
                        <span className="shrink-0">{gradeLabel || (isRnDirect ? 'Diretrizes (RN)' : 'Geral')}</span>
                      </div>

                      <p className="skill-card__eyebrow">Objeto de conhecimento</p>
                      <h3 className="skill-card__title">
                        {skill.objeto_conhecimento || skill.unidade_tematica || skill.campo_experiencia || skill.componente || 'Conteúdo curricular'}
                      </h3>

                      <blockquote className="skill-card__quote" title={habilidadeTexto}>
                        {habilidadeTexto}
                      </blockquote>

                      <div className="skill-card__actions">
                        <button
                          type="button"
                          onClick={() => openSkillDetail(codigo)}
                          aria-label={`Ver detalhes da habilidade ${codigo}`}
                          className="skill-card__btn skill-card__btn--ghost"
                        >
                          <span aria-hidden="true" className="app-icon text-[14px]" data-icon="eye" />
                          <span>Ver Detalhes</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleIncludeAndPlan(codigo)}
                          aria-pressed={inBasket}
                          aria-label={`Adicionar ao plano (${codigo})`}
                          className={'skill-card__btn ' + (inBasket ? 'skill-card__btn--active' : 'skill-card__btn--primary')}
                        >
                          <span aria-hidden="true" className="app-icon text-[14px]" data-icon={inBasket ? 'check' : 'add'} />
                          <span>Adicionar ao plano</span>
                        </button>
                      </div>
                    </article>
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
                  <span aria-hidden="true" className="app-icon text-[14px]" data-icon="arrow-right" />
                </button>
              </div>
            )}

          </div>
  );
};
