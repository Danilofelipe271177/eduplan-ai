window.NovoPlano = function NovoPlano({
  setCurrentView, handleGeneratePlan, novoPlanoForm, setNovoPlanoForm,
  classesList, setBasket, basket, toggleBasket, showNotification,
  setTurmaDescricao, getDurationInfo, getMethodologyInfo, getBloomInfo,
  isDurationDropdownOpen, setIsDurationDropdownOpen,
  isMethodologyDropdownOpen, setIsMethodologyDropdownOpen,
  isBloomDropdownOpen, setIsBloomDropdownOpen,
  DURATION_PRESETS, MACRO_ABORDAGENS, BLOOM_LEVELS,
  ragDocName, ragDocText, ragDocPages, ragDocTables,
  isUploadingRag, handleFileUpload, handleRemoveRagDoc, setIsRagPreviewOpen,
  objectivesApproved, handleGenerateObjectives, isGeneratingObjectives,
  sugestedObjectives, setSugestedObjectives,
  objectivesFeedback, setObjectivesFeedback,
  turmaDescricao,
  isGenerating, generatingStep,
  allLocalSkills,
  ragUploadProgress,
  temaAtualidadeContexto,
  onRemoverTemaAtualidade
}) {
  const bloomLevels = (BLOOM_LEVELS && BLOOM_LEVELS.length > 0) ? BLOOM_LEVELS : (window.BLOOM_LEVELS || []);
  const resolveBloomInfo = getBloomInfo || window.getBloomInfo || null;
  const currentBloom = resolveBloomInfo ? resolveBloomInfo(novoPlanoForm.bloom_level) : bloomLevels.find(b => b.id === novoPlanoForm.bloom_level);

  // ---- Catálogo BNCC + seleção de habilidades (Componente + Etapa/Ano) ----
  const skillMatch = window.skillSelection;
  const [isSkillsDropdownOpen, setIsSkillsDropdownOpen] = React.useState(false);
  const [isSkillsCatalogOpen, setIsSkillsCatalogOpen] = React.useState(false);
  const [relaxarComponente, setRelaxarComponente] = React.useState(false);
  const [listaLimite, setListaLimite] = React.useState(100);
  const [isSuggestOpen, setIsSuggestOpen] = React.useState(false);
  const [suggestedSkills, setSuggestedSkills] = React.useState([]);
  const [suggestLoading, setSuggestLoading] = React.useState(false);
  const [suggestPool, setSuggestPool] = React.useState([]);
  const [suggestOffset, setSuggestOffset] = React.useState(0);
  const [suggestError, setSuggestError] = React.useState('');
  const suggestButtonRef = React.useRef(null);

  const catalogoSkills = React.useMemo(() => {
    if (Array.isArray(allLocalSkills) && allLocalSkills.length > 0) return allLocalSkills;
    return Array.isArray(window._bncc_skills_cache) ? window._bncc_skills_cache : [];
  }, [allLocalSkills]);

  const serieAtual = novoPlanoForm.serie || '';
  const disciplinaAtual = novoPlanoForm.disciplina || '';
  const etapaAtual = skillMatch ? skillMatch.etapaDeSerie(serieAtual) : '';

  const opcoesComponente = React.useMemo(() => {
    if (!skillMatch) return [];
    return skillMatch.listarOpcoes(catalogoSkills, serieAtual);
  }, [catalogoSkills, serieAtual]);

  const habilidadesDaEtapa = React.useMemo(() => {
    if (!skillMatch || !catalogoSkills.length) return [];
    return catalogoSkills
      .filter(s => skillMatch.matchAno(s, serieAtual))
      .slice()
      .sort((a, b) => String(a.codigo || '').localeCompare(String(b.codigo || '')));
  }, [catalogoSkills, serieAtual]);

  const habilidadesFiltradas = React.useMemo(() => {
    if (!skillMatch) return [];
    if (relaxarComponente) return habilidadesDaEtapa;
    return habilidadesDaEtapa.filter(s => skillMatch.matchComponente(s, disciplinaAtual));
  }, [skillMatch, habilidadesDaEtapa, disciplinaAtual, relaxarComponente]);

  // Mantém o Componente compatível com a Etapa/Ano escolhida (opções são dinâmicas).
  const disciplinaValida = opcoesComponente.length === 0 || opcoesComponente.indexOf(disciplinaAtual) !== -1;
  React.useEffect(() => {
    if (disciplinaValida || opcoesComponente.length === 0) return;
    const anterior = disciplinaAtual;
    setNovoPlanoForm(prev => ({ ...prev, disciplina: opcoesComponente[0] }));
    if (anterior && showNotification) {
      showNotification(`"${anterior}" não existe em ${serieAtual}. Componente ajustado para "${opcoesComponente[0]}".`);
    }
  }, [disciplinaValida, opcoesComponente, disciplinaAtual, serieAtual]);

  // O Componente deriva da 1ª habilidade da cesta (a skill/backend é a verdade).
  const disciplinaDerivada = React.useMemo(() => {
    if (typeof window.deriveComponente !== 'function') return '';
    return window.deriveComponente(basket, catalogoSkills) || '';
  }, [basket, catalogoSkills]);

  const basketSignature = (basket || []).join('|');

  // A cesta mudou por acao do proprio Conector (adicionar sugestao / todas)?
  // Os handlers ja removem o item adicionado do pool; zerar as sugestoes aqui
  // deixava o modal em branco apos "Adicionar" (bug). Mudancas na cesta vindas
  // de fora do conector continuam invalidando as sugestoes (reset normal).
  const cestaMudouPeloConectorRef = React.useRef(false);

  React.useEffect(() => {
    if (cestaMudouPeloConectorRef.current) {
      cestaMudouPeloConectorRef.current = false;
      return;
    }
    setSuggestOffset(0);
    setSuggestPool([]);
    setSuggestedSkills([]);
    setSuggestError('');
  }, [basketSignature]);

  const avisoDivergenciaRef = React.useRef('');
  React.useEffect(() => {
    const normalizar = (valor) => (window.normComp ? window.normComp(valor) : (valor || ''));
    if (!disciplinaDerivada || normalizar(disciplinaAtual) === normalizar(disciplinaDerivada)) {
      avisoDivergenciaRef.current = '';
      return;
    }
    if (opcoesComponente.length > 0 && opcoesComponente.indexOf(disciplinaDerivada) === -1) return;
    if (!novoPlanoForm.disciplinaTouched) {
      avisoDivergenciaRef.current = '';
      setNovoPlanoForm(prev => (prev.disciplina === disciplinaDerivada ? prev : { ...prev, disciplina: disciplinaDerivada }));
      return;
    }
    const sinal = `${normalizar(disciplinaDerivada)}|${normalizar(disciplinaAtual)}`;
    if (avisoDivergenciaRef.current !== sinal) {
      avisoDivergenciaRef.current = sinal;
      if (showNotification) showNotification(`Aviso: a cesta é de ${disciplinaDerivada}, mas o campo está em ${disciplinaAtual}.`);
    }
  }, [disciplinaDerivada, disciplinaAtual, opcoesComponente, novoPlanoForm.disciplinaTouched, setNovoPlanoForm, showNotification]);

  // Trocou a Etapa/Ano ou o Componente -> recomeça o filtro relaxado e a paginação da lista.
  React.useEffect(() => {
    setRelaxarComponente(false);
    setListaLimite(100);
  }, [serieAtual, disciplinaAtual]);

  const rotuloFiltro = [disciplinaAtual, serieAtual].filter(Boolean).join(' • ');
  const visiveis = habilidadesFiltradas.slice(0, listaLimite);

  const adicionarVisiveis = () => {
    const atuais = new Set(basket);
    const novos = visiveis.map(s => s.codigo).filter(c => c && !atuais.has(c));
    if (novos.length === 0) {
      if (showNotification) showNotification('Todas as habilidades listadas já estão na cesta.');
      return;
    }
    setBasket(basket.concat(novos));
    if (showNotification) showNotification(`${novos.length} habilidade(s) adicionada(s) à cesta! ✨`);
  };

  const removerVisiveis = () => {
    const vis = new Set(visiveis.map(s => s.codigo));
    const restantes = basket.filter(c => !vis.has(c));
    if (restantes.length === basket.length) {
      if (showNotification) showNotification('Nenhuma das habilidades listadas está na cesta.');
      return;
    }
    setBasket(restantes);
  };

  // Cesta é compartilhada com o Explorador: podem existir códigos fora do filtro atual.
  const cestaForaDoFiltro = React.useMemo(() => {
    const dentro = new Set(habilidadesFiltradas.map(s => s.codigo));
    return basket.filter(c => !dentro.has(c));
  }, [basket, habilidadesFiltradas]);

  const carregarSugestoes = async () => {
    const habilidadesDaCesta = (basket || []).map((codigo) => catalogoSkills.find((s) => s && s.codigo === codigo)).filter(Boolean);
    if (habilidadesDaCesta.length === 0) {
      if (showNotification) showNotification('Selecione uma habilidade primeiro');
      return;
    }
    const { buildConnectorQuery, rankConnectorCandidates, windowSuggestions, CONNECTOR_WINDOW } = window;
    if (typeof buildConnectorQuery !== 'function' ||
        typeof rankConnectorCandidates !== 'function' ||
        typeof windowSuggestions !== 'function') {
      if (showNotification) showNotification('Erro ao buscar sugestões');
      return;
    }
    setIsSuggestOpen(true);
    setSuggestError('');
    setSuggestLoading(true);
    try {
      const { params } = buildConnectorQuery(habilidadesDaCesta, novoPlanoForm);
      const res = await fetch('/api/semantic-search?' + new URLSearchParams(params).toString());
      if (!res.ok) throw new Error('Erro na busca');
      const data = await res.json();
      const results = Array.isArray(data) ? data : (data.results || data.items || []);
      const pool = rankConnectorCandidates(results, habilidadesDaCesta, basket);
      const janela = windowSuggestions(pool, suggestOffset, CONNECTOR_WINDOW || 6);
      setSuggestPool(pool);
      setSuggestedSkills(janela.items);
      setSuggestOffset(janela.nextOffset);
    } catch (e) {
      setSuggestPool([]);
      setSuggestedSkills([]);
      setSuggestOffset(0);
      setSuggestError('Não foi possível conectar com a cesta. Tente novamente.');
    } finally {
      setSuggestLoading(false);
    }
  };

  const adicionarSugestao = (codigo) => {
    if (!codigo) return;
    cestaMudouPeloConectorRef.current = true;
    toggleBasket(codigo);
    setSuggestedSkills((prev) => prev.filter((entry) => {
      const skill = entry && entry.skill ? entry.skill : entry;
      return String((skill && (skill.codigo || skill.code || skill.id)) || '') !== codigo;
    }));
    setSuggestPool((prev) => prev.filter((entry) => {
      const skill = entry && entry.skill ? entry.skill : entry;
      return String((skill && (skill.codigo || skill.code || skill.id)) || '') !== codigo;
    }));
  };

  const adicionarTodasSugestoes = () => {
    cestaMudouPeloConectorRef.current = true;
    (suggestedSkills || []).forEach((entry) => {
      const skill = entry && entry.skill ? entry.skill : entry;
      const codigo = String((skill && (skill.codigo || skill.code || skill.id)) || '');
      if (codigo) toggleBasket(codigo);
    });
    setSuggestedSkills([]);
    setSuggestPool([]);
    setIsSuggestOpen(false);
  };

  return (
    <div key="novo-plano-view" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8">
      
      {/* Header — PlanPageHeader do kit de planejamento (Onda C) */}
      <window.PlanPageHeader
        eyebrow="IA Pedagogica Especializada"
        title="Gerador de Plano de Aula Inteligente"
        subtitle="Preencha os dados essenciais da aula."
        icon="sparkle"
        badge="BNCC"
        onBack={() => setCurrentView('saved_plans')}
        children={<span className="plan-header-meta">COMPONENTE · SÉRIE · DURAÇÃO</span>}
      />

      {temaAtualidadeContexto && (
        <section className="tema-atualidade-contexto" aria-label="Tema de atualidades no contexto da geração">
          <h3>Tema de atualidades: {temaAtualidadeContexto.titulo}</h3>
          <p>{temaAtualidadeContexto.resumo}</p>
          <p>
            Fonte:{' '}
            <a href={temaAtualidadeContexto.fonte_url} target="_blank" rel="noopener noreferrer">
              {temaAtualidadeContexto.fonte_nome}
            </a>
            {temaAtualidadeContexto.fonte_publicado_em
              ? ` · publicado em ${window.TemasAtualidades ? window.TemasAtualidades.formatarData(temaAtualidadeContexto.fonte_publicado_em) : temaAtualidadeContexto.fonte_publicado_em}` : ''}
            {' '}— a fonte entra citada no contexto da geração, sem chamada extra de IA.
          </p>
          {temaAtualidadeContexto.sensibilidade === 'revisao-obrigatoria' && (
            <p><strong>Tema sensível — revisão obrigatória antes de usar em sala.</strong></p>
          )}
          <button type="button" className="tema-atualidade-remover"
            onClick={() => onRemoverTemaAtualidade && onRemoverTemaAtualidade()}>
            Remover tema de atualidades do contexto
          </button>
        </section>
      )}

      <form onSubmit={handleGeneratePlan} className="space-y-6">
        {/* Card 1: Contexto da Aula — PlanCard do kit */}
        <window.PlanCard
          title="Contexto Escolar"
          icon="school"
          description="Defina o ano e componente curricular."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

            {/* Seletor Unificado de Turma do Caderno Pedagógico */}
            <div className="md:col-span-2 p-4 rounded-2xl bg-accent border border-border space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="novo-plano-turma" className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="brain" />
                  <span>Vincular à Turma do Caderno Pedagógico (Sincronização Oficial)</span>
                </label>
                {novoPlanoForm.class_id && (
                  <span className="text-xs font-bold text-[#00b87a] flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#00b87a]"></span>
                    <span>Turma Vinculada</span>
                  </span>
                )}
              </div>
              
              <select
                id="novo-plano-turma"
                value={novoPlanoForm.class_id || ''}
                onChange={e => {
                  const cid = e.target.value;
                  if (!cid) {
                    setNovoPlanoForm(prev => ({ ...prev, class_id: '', class_name: '' }));
                  } else {
                    const targetClass = classesList.find(c => c.id === cid);
                    if (targetClass) {
                      setNovoPlanoForm(prev => ({
                        ...prev,
                        class_id: targetClass.id,
                        class_name: targetClass.name,
                        serie: targetClass.grade || prev.serie,
                        disciplina: targetClass.subject || prev.disciplina
                      }));
                      setTurmaDescricao(`Turma: ${targetClass.name} (${targetClass.students_count || 25} alunos, turno ${targetClass.shift || 'Matutino'}). Requisitos DUA: ${targetClass.aee_notes || ''} | Estilo Didático: ${targetClass.pedagogical_style || ''}`);
                      if (targetClass.taught_skills && targetClass.taught_skills.length > 0) {
                        setBasket(targetClass.taught_skills);
                      }
                      showNotification(`Turma "${targetClass.name}" selecionada e sincronizada! ✨`);
                    }
                  }
                }}
                className="w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm font-semibold text-foreground focus:ring-2 focus:ring-ring outline-none cursor-pointer transition"
              >
                <option value="">-- Nenhuma Turma Específica (Plano Geral) --</option>
                {classesList.map(cls => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} • {cls.subject} ({cls.grade}) - {cls.students_count || 25} alunos
                  </option>
                ))}
              </select>

              <p className="text-xs text-muted-foreground">
                Ao selecionar uma turma cadastrada, a série, disciplina, perfil de inclusão DUA e habilidades são preenchidos automaticamente.
              </p>
            </div>

            <div>
              <window.PlanField label="Etapa / Ano Escolar" htmlFor="serie">
                <select 
                  value={novoPlanoForm.serie}
                  onChange={e => setNovoPlanoForm({ ...novoPlanoForm, serie: e.target.value })}
                >
                <optgroup label="Educação Infantil">
                  <option value="Bebês (0 a 1 ano e 6 meses)">Bebês (0 a 1 ano e 6 meses)</option>
                  <option value="Crianças bem pequenas (1 a 3 anos)">Crianças bem pequenas (1 a 3 anos)</option>
                  <option value="Crianças pequenas (4 a 5 anos)">Crianças pequenas (4 a 5 anos)</option>
                </optgroup>
                <optgroup label="Ensino Fundamental - Anos Iniciais">
                  <option value="1º Ano - Ensino Fundamental">1º Ano - Ensino Fundamental</option>
                  <option value="2º Ano - Ensino Fundamental">2º Ano - Ensino Fundamental</option>
                  <option value="3º Ano - Ensino Fundamental">3º Ano - Ensino Fundamental</option>
                  <option value="4º Ano - Ensino Fundamental">4º Ano - Ensino Fundamental</option>
                  <option value="5º Ano - Ensino Fundamental">5º Ano - Ensino Fundamental</option>
                </optgroup>
                <optgroup label="Ensino Fundamental - Anos Finais">
                  <option value="6º Ano - Ensino Fundamental">6º Ano - Ensino Fundamental</option>
                  <option value="7º Ano - Ensino Fundamental">7º Ano - Ensino Fundamental</option>
                  <option value="8º Ano - Ensino Fundamental">8º Ano - Ensino Fundamental</option>
                  <option value="9º Ano - Ensino Fundamental">9º Ano - Ensino Fundamental</option>
                </optgroup>
                <optgroup label="Ensino Médio">
                  <option value="1ª Série - Ensino Médio">1ª Série - Ensino Médio</option>
                  <option value="2ª Série - Ensino Médio">2ª Série - Ensino Médio</option>
                  <option value="3ª Série - Ensino Médio">3ª Série - Ensino Médio</option>
                </optgroup>
              </select>
              </window.PlanField>
            </div>

            <div>
              <window.PlanField label="Componente Curricular" htmlFor="disciplina">
                <select 
                  value={disciplinaAtual}
                  onChange={e => setNovoPlanoForm({ ...novoPlanoForm, disciplina: e.target.value, disciplinaTouched: true })}
                >
                {opcoesComponente.length === 0 ? (
                  <option value="">{disciplinaAtual || 'derivado da habilidade'}</option>
                ) : (
                  <>
                    {!disciplinaAtual && <option value="">derivado da habilidade</option>}
                    {opcoesComponente.map(comp => (
                      <option key={comp} value={comp}>{comp}</option>
                    ))}
                  </>
                )}
              </select>
              </window.PlanField>
            </div>

            <div className="md:col-span-2">
              <window.PlanField label="Tema da Aula" htmlFor="tema">
                <input
                  type="text"
                  value={novoPlanoForm.tema}
                  onChange={e => setNovoPlanoForm({ ...novoPlanoForm, tema: e.target.value })}
                  placeholder="Ex: Introdução a Algoritmos e Resolução de Problemas"
                  required
                />
                </window.PlanField>
              </div>
          </div>
        </window.PlanCard>

        {/* Card 2: Habilidades BNCC — PlanCard do kit */}
        <window.PlanCard
          title="Habilidades BNCC & RN"
          icon="bookmark"
          description="Códigos selecionados para ancorar este plano."
        >
          <div className="catalogo-actions">
              <button
                type="button"
                onClick={() => setIsSkillsCatalogOpen(!isSkillsCatalogOpen)}
                aria-haspopup="dialog"
                aria-expanded={isSkillsCatalogOpen}
                className="btn-catalogo-primary"
              >
                <span aria-hidden="true" className="app-icon" data-icon={isSkillsCatalogOpen ? 'close' : 'content_paste'} />
                <span>{isSkillsCatalogOpen ? 'Fechar catálogo' : 'Catálogo completo'}</span>
              </button>

              <button
                type="button"
                ref={suggestButtonRef}
                aria-haspopup="dialog"
                aria-expanded={isSuggestOpen}
                onClick={() => { carregarSugestoes(); }}
                className="btn-conector-computacao"
              >
                <span aria-hidden="true" className="app-icon" data-icon="hub" />
                <span>Conector Transversal Computação</span>
              </button>
            </div>

          {/* Seleção de habilidades: lista suspensa filtrada por Componente + Etapa/Ano */}
          <window.Dropdown
            open={isSkillsDropdownOpen}
            onToggle={() => setIsSkillsDropdownOpen(!isSkillsDropdownOpen)}
            onClose={() => setIsSkillsDropdownOpen(false)}
            menuLabel="Selecionar habilidades da BNCC"
            menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-popover border border-border rounded-2xl shadow-card p-2 max-h-[420px] overflow-y-auto dropdown-scroll pr-1.5"
            renderTrigger={({ ref, expanded, toggle }) => (
              <button
                ref={ref}
                type="button"
                onClick={toggle}
                aria-expanded={expanded}
                aria-haspopup="listbox"
                className="w-full flex items-center justify-between gap-3 bg-input border border-dashed border-border rounded-xl px-4 py-3 text-sm text-foreground hover:border-primary/50 hover:bg-accent transition-all"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span aria-hidden="true" className="app-icon text-[18px] text-primary" data-icon="plus-circle" />
                  <span className="font-semibold truncate">Adicionar habilidades</span>
                </span>
                <span className="shrink-0 flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-accent text-primary border border-border">
                  {catalogoSkills.length === 0 ? 'carregando…' : `${habilidadesFiltradas.length} disponíveis`}
                </span>
              </button>
            )}
          >
            {!etapaAtual ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                Selecione uma Etapa / Ano Escolar válida para listar as habilidades.
              </div>
            ) : habilidadesFiltradas.length === 0 ? (
              <div className="p-4 text-center space-y-3">
                {catalogoSkills.length === 0 ? (
                  <window.PlanState
                    kind="error"
                    title="Catálogo indisponível"
                    message="Verifique a conexão e recarregue a página."
                    icon="warning"
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma habilidade de <b className="text-foreground">{disciplinaAtual}</b> em{' '}
                    <b className="text-foreground">{serieAtual}</b> no catálogo.
                  </p>
                )}
                {catalogoSkills.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRelaxarComponente(true)}
                    className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-xs font-bold transition-all hover:brightness-110"
                  >
                    Mostrar todas da etapa/ano ({habilidadesDaEtapa.length})
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 px-2 pb-2 mb-1 border-b border-border">
                  <span className="text-[11px] text-muted-foreground truncate">
                    {habilidadesFiltradas.length} habilidade(s) — {rotuloFiltro}
                    {relaxarComponente ? ' • filtro de componente relaxado' : ''}
                  </span>
                  <span className="flex gap-2 shrink-0">
                    <button type="button" onClick={adicionarVisiveis} className="text-[11px] font-bold text-primary hover:underline">
                      + visíveis
                    </button>
                    <button type="button" onClick={removerVisiveis} className="text-[11px] font-bold text-muted-foreground hover:underline">
                      limpar
                    </button>
                  </span>
                </div>

                {visiveis.map(skill => {
                  const codigo = skill.codigo || '';
                  const marcada = basket.indexOf(codigo) !== -1;
                  const isRn = window.SkillOrigin.isRn(skill);
                  return (
                    <button
                      key={codigo}
                      type="button"
                      role="option"
                      aria-selected={marcada}
                      onClick={() => toggleBasket(codigo)}
                      data-eixo={window.EixoTheme.info(skill) ? window.EixoTheme.info(skill).slug : 'none'}
                      className={`w-full text-left flex items-start gap-3 px-3 py-2 rounded-xl transition-colors eixo-bar ${window.EixoTheme.classe(skill)} ${marcada ? 'bg-accent' : 'hover:bg-muted'}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 w-4 h-4 shrink-0 rounded border flex items-center justify-center text-[10px] font-bold ${marcada ? 'bg-primary border-primary text-primary-foreground' : 'border-border bg-input'}`}
                      >
                        {marcada ? '✓' : ''}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-primary">{codigo}</span>
                          {isRn && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#00b87a]/15 text-[#00b87a]">RN</span>
                          )}
                          {window.EixoTheme.info(skill) && (
                            <span
                              className={'eixo-chip eixo--' + window.EixoTheme.info(skill).slug}
                              title={'Eixo: ' + window.EixoTheme.nome(skill)}
                            >
                              {window.EixoTheme.info(skill).curto}
                            </span>
                          )}
                        </span>
                        <span
                          className="block text-xs text-foreground/90 mt-0.5"
                          style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                        >
                          {skill.habilidade}
                        </span>
                      </span>
                    </button>
                  );
                })}

                {habilidadesFiltradas.length > listaLimite && (
                  <button
                    type="button"
                    onClick={() => setListaLimite(listaLimite + 200)}
                    className="w-full text-center text-[11px] font-bold text-primary py-2 rounded-xl hover:bg-muted transition-colors"
                  >
                    Mostrar mais ({habilidadesFiltradas.length - listaLimite} restantes)
                  </button>
                )}
              </div>
            )}
          </window.Dropdown>

          <div>
            {basket.length === 0 ? (
              <window.PlanState
                kind="empty"
                title="Cesta vazia"
                message="Nenhuma habilidade adicionada à cesta ainda."
                icon="sparkle"
                action={
                  <button
                    type="button"
                    onClick={() => setCurrentView('explorer')}
                    className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-xs font-bold transition-all hover:brightness-110"
                  >
                    Explorar Habilidades BNCC
                  </button>
                }
              />
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                {basket.map((code) => {
                  const slugCesta = window.EixoTheme.doCodigo(code);
                  const eixoCesta = slugCesta ? window.EixoTheme.lista().find((eixo) => eixo.slug === slugCesta) : null;
                  return (
                    <span
                      key={code}
                      className={'inline-flex items-center gap-1.5 bg-accent text-primary font-mono text-xs font-bold px-3 py-1.5 rounded-full border border-border ' + (slugCesta ? 'eixo--' + slugCesta : '')}
                      title={eixoCesta ? 'Eixo: ' + eixoCesta.nome : undefined}
                    >
                      {slugCesta && <span className="eixo-dot" aria-hidden="true" />}
                      <span>{code}</span>
                      <button
                        type="button"
                        onClick={() => toggleBasket(code)}
                        className="hover:text-destructive transition-colors inline-flex items-center justify-center"
                        style={{ width: '44px', height: '44px', margin: '-10px -14px -10px 0', flex: 'none' }}
                        aria-label={'Remover habilidade ' + code + ' da cesta'}
                      >
                        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="x" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {cestaForaDoFiltro.length > 0 && (
              <p className="text-[11px] text-muted-foreground pt-2">
                {cestaForaDoFiltro.length} habilidade(s) da cesta estão fora do filtro atual de{' '}
                {rotuloFiltro} — elas continuam válidas para gerar o plano.
              </p>
            )}
          </div>
        </window.PlanCard>

        {/* Card 3: Metodologia e RAG — PlanCard do kit */}
        <window.PlanCard
          title="Estratégia Pedagógica & RAG"
          icon="psychology"
          description="Metodologias e upload de documentos para contexto."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Dropdown 1: Duração Prevista (Presets & Carga Horária) */}
            <div>
            <div className="plan-field__label mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="app-icon text-[16px] text-[#f7b928]" data-icon="clock" />
                Duração Prevista
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#f7b928]/10 text-[#f7b928] border border-[#f7b928]/30">
                {novoPlanoForm.duracao || 50} min
              </span>
            </div>
            <window.Dropdown
              open={isDurationDropdownOpen}
              onToggle={() => {
                setIsDurationDropdownOpen(!isDurationDropdownOpen);
                setIsMethodologyDropdownOpen(false);
                setIsBloomDropdownOpen(false);
              }}
              onClose={() => setIsDurationDropdownOpen(false)}
              menuLabel="Carga horária"
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg animate-in fade-in zoom-in-95 duration-150 p-2 pr-1.5 max-h-[380px] overflow-y-auto dropdown-scroll"
              renderTrigger={({ ref: triggerRef, expanded, toggle }) => {
                const currentDur = getDurationInfo(novoPlanoForm.duracao);
                return (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={expanded}
                    onClick={toggle}
                    className={`w-full text-left bg-input border ${
                      isDurationDropdownOpen 
                        ? 'border-ring ring-2 ring-ring' 
                        : 'border-border hover:border-muted-foreground/40'
                    } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span aria-hidden="true" className="app-icon text-[20px] text-[#f7b928] shrink-0 select-none" data-icon={currentDur.icon || 'schedule'} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-foreground truncate">
                            {currentDur.sublabel || `${currentDur.minutos} minutos`}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {currentDur.descricao || `${currentDur.minutos} min`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-muted-foreground transition-colors">
                      <span aria-hidden="true" className={`app-icon text-[20px] transition-transform duration-200 ${isDurationDropdownOpen ? 'rotate-180 text-primary' : ''}`} data-icon="caret-down" />
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso de Duração com Presets e Input Personalizado */}
                  <div className="px-3 py-2 border-b border-border mb-1.5 flex items-center justify-between">
                    <span className="plan-field__label">
                      Carga Horária
                    </span>
                    <span className="text-xs text-[#f7b928] font-semibold">
                      Presets Sugeridos
                    </span>
                  </div>
                  
                  <div className="space-y-1">
                    {DURATION_PRESETS.map((preset) => {
                      const isSelected = parseInt(novoPlanoForm.duracao, 10) === preset.minutos;
                      return (
                        <button
                          key={preset.minutos}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setNovoPlanoForm({ ...novoPlanoForm, duracao: preset.minutos });
                            setIsDurationDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-[#f7b928]/10 border border-[#f7b928]/30'
                              : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <span aria-hidden="true" className="app-icon text-[20px] text-[#f7b928] shrink-0 mt-0.5 select-none" data-icon={preset.icon || 'schedule'} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-sm font-bold ${
                                isSelected 
                                  ? 'text-foreground' 
                                  : 'text-foreground'
                              }`}>
                                {preset.aulas} ({preset.tipo})
                              </span>
                              {isSelected && (
                                <span aria-hidden="true" className="app-icon text-[#f7b928] text-[18px] shrink-0" data-icon="check-circle" />
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              {preset.descricao}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Opção de Tempo Manual / Customizado */}
                  <div className="mt-2 pt-2 border-t border-border px-2">
                    <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                      Outra duração (digite em minutos):
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="10"
                        max="600"
                        step="5"
                        value={novoPlanoForm.duracao}
                        onChange={(e) => setNovoPlanoForm({ ...novoPlanoForm, duracao: e.target.value })}
                        placeholder="Ex: 80"
                        className="flex-1 bg-input border border-border rounded-lg px-3 py-1.5 text-xs text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button
                        type="button"
                        onClick={() => setIsDurationDropdownOpen(false)}
                        className="px-3 py-1.5 bg-primary text-primary-foreground hover:brightness-110 rounded-full text-xs font-semibold transition-all cursor-pointer"
                      >
                        OK
                      </button>
                    </div>
                  </div>
            </window.Dropdown>
            </div>

            {/* Dropdown 2: Abordagem Metodológica (8 Macroabordagens) */}
            <div>
            <div className="plan-field__label mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="brain" />
                Abordagem Metodológica
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-accent text-primary border border-border">
                8 Macroabordagens
              </span>
            </div>
            <window.Dropdown
              open={isMethodologyDropdownOpen}
              onToggle={() => {
                setIsMethodologyDropdownOpen(!isMethodologyDropdownOpen);
                setIsDurationDropdownOpen(false);
                setIsBloomDropdownOpen(false);
              }}
              onClose={() => setIsMethodologyDropdownOpen(false)}
              menuLabel="Macroabordagem didática"
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg animate-in fade-in zoom-in-95 duration-150 p-2 pr-1.5 max-h-[380px] overflow-y-auto dropdown-scroll"
              renderTrigger={({ ref: triggerRef, expanded, toggle }) => {
                const currentMethod = getMethodologyInfo(novoPlanoForm.metodologia);
                return (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={expanded}
                    onClick={toggle}
                    className={`w-full text-left bg-input border ${
                      isMethodologyDropdownOpen 
                        ? 'border-ring ring-2 ring-ring' 
                        : 'border-border hover:border-muted-foreground/40'
                    } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span aria-hidden="true" className="app-icon text-[20px] text-primary shrink-0 select-none" data-icon={currentMethod.icon || 'psychology'} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground truncate">
                            {currentMethod.nome}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {currentMethod.exemplos}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-muted-foreground transition-colors">
                      <span aria-hidden="true" className={`app-icon text-[20px] transition-transform duration-200 ${isMethodologyDropdownOpen ? 'rotate-180 text-primary' : ''}`} data-icon="caret-down" />
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso / Dropdown Rico com as 8 Macroabordagens e Exemplos */}
                  <div className="px-3 py-2 border-b border-border mb-1 flex items-center justify-between">
                    <span className="plan-field__label">
                      Macroabordagem Didática
                    </span>
                    <span className="text-xs text-primary font-semibold">
                      BNCC &amp; Inovação
                    </span>
                  </div>
                  <div className="space-y-1">
                    {MACRO_ABORDAGENS.map((method) => {
                      const isSelected = novoPlanoForm.metodologia === method.id || 
                        (novoPlanoForm.metodologia === 'metodologias_ativas' && method.id === 'ativa') ||
                        (novoPlanoForm.metodologia === 'gamificada_maker' && method.id === 'maker') ||
                        (novoPlanoForm.metodologia === 'expositiva_dialogada' && method.id === 'problematizadora');
                      return (
                        <button
                          key={method.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setNovoPlanoForm({ ...novoPlanoForm, metodologia: method.id });
                            setIsMethodologyDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-accent border border-border'
                              : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <span aria-hidden="true" className={`app-icon text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} data-icon={method.icon || 'psychology'} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-sm font-bold ${
                                isSelected 
                                  ? 'text-primary' 
                                  : 'text-foreground'
                              }`}>
                                {method.nome}
                              </span>
                              {isSelected && (
                                <span aria-hidden="true" className="app-icon text-primary text-[18px] shrink-0" data-icon="check-circle" />
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              <span className="font-semibold text-muted-foreground">Exemplos: </span>
                              {method.exemplos}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
            </window.Dropdown>
            </div>

            {/* Dropdown 3: Nível Cognitivo — Taxonomia de Bloom (6 níveis) */}
            <div className="md:col-span-2">
            <div className="plan-field__label mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="head-circuit" />
                Nível Cognitivo — Taxonomia de Bloom
              </span>
              {currentBloom && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-accent text-primary border border-border normal-case tracking-normal">
                  Nível {currentBloom.nivel} de 6
                </span>
              )}
            </div>
            <window.Dropdown
              open={isBloomDropdownOpen}
              onToggle={() => {
                setIsBloomDropdownOpen(!isBloomDropdownOpen);
                setIsDurationDropdownOpen(false);
                setIsMethodologyDropdownOpen(false);
              }}
              onClose={() => setIsBloomDropdownOpen(false)}
              menuLabel="Nível cognitivo da Taxonomia de Bloom"
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg animate-in fade-in zoom-in-95 duration-150 p-2 pr-1.5 max-h-[380px] overflow-y-auto dropdown-scroll"
              renderTrigger={({ ref: triggerRef, expanded, toggle }) => {
                return (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={expanded}
                    onClick={toggle}
                    className={`w-full text-left bg-input border ${
                      isBloomDropdownOpen
                        ? 'border-ring ring-2 ring-ring'
                        : 'border-border hover:border-muted-foreground/40'
                    } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span aria-hidden="true" className="app-icon text-[20px] text-primary shrink-0 select-none" data-icon={(currentBloom && currentBloom.icon) || 'psychology_alt'} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground truncate">
                            {currentBloom ? `${currentBloom.nivel}. ${currentBloom.nome}` : 'Selecionar nível cognitivo'}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {(currentBloom && currentBloom.exemplos) || 'Lembrar, Compreender, Aplicar, Analisar, Avaliar, Criar'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-muted-foreground transition-colors">
                      <span aria-hidden="true" className={`app-icon text-[20px] transition-transform duration-200 ${isBloomDropdownOpen ? 'rotate-180 text-primary' : ''}`} data-icon="caret-down" />
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso / Dropdown Rico com os 6 Níveis de Bloom e Verbos */}
                  <div className="px-3 py-2 border-b border-border mb-1 flex items-center justify-between">
                    <span className="plan-field__label">
                      Nível Cognitivo
                    </span>
                    <span className="text-xs text-primary font-semibold">
                      Bloom Revisada
                    </span>
                  </div>
                  <div className="space-y-1">
                    {bloomLevels.map((level) => {
                      const isSelected = (novoPlanoForm.bloom_level || 'compreender') === level.id;
                      return (
                        <button
                          key={level.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setNovoPlanoForm({ ...novoPlanoForm, bloom_level: level.id });
                            setIsBloomDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-violet-100 border border-violet-300'
                              : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <span aria-hidden="true" className={`app-icon text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} data-icon={level.icon || 'psychology_alt'} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-sm font-bold ${
                                isSelected
                                  ? 'text-primary'
                                  : 'text-foreground'
                              }`}>
                                {level.nivel}. {level.nome}
                              </span>
                              {isSelected && (
                                <span aria-hidden="true" className="app-icon text-primary text-[18px] shrink-0" data-icon="check-circle" />
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              <span className="font-semibold text-muted-foreground">Verbos: </span>
                              {level.verbos}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              {level.descricao}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
            </window.Dropdown>
            {currentBloom && (
              <p className="text-xs text-muted-foreground mt-1.5 leading-snug flex items-start gap-1.5">
                <span aria-hidden="true" className="app-icon text-[16px] text-primary shrink-0" data-icon="lightbulb" />
                <span>A IA vai priorizar o nível {currentBloom.nome} nos objetivos, atividades e avaliação.</span>
              </p>
            )}
            </div>

            {/* Toggle DUA plano a plano (prévia aprovada): desligado é o
                padrão — nome apagado, geração como hoje, sem selo. Ligado
                acende o DUA em verde-água e revela os três princípios.
                A escolha vale só para este plano: não é lembrada no
                aparelho e plano novo nasce desligado. */}
            <div className="md:col-span-2">
              <div
                className="rounded-2xl border border-dashed px-4 py-3.5 sm:px-5 transition-all"
                style={novoPlanoForm.dua_ativo
                  ? { borderColor: '#00b87a', backgroundColor: 'rgba(0, 184, 122, 0.06)', boxShadow: '0 0 0 1px rgba(0, 184, 122, 0.35), 0 0 18px rgba(0, 184, 122, 0.18)' }
                  : { borderColor: 'var(--border, #cbd5e1)' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all"
                      style={novoPlanoForm.dua_ativo
                        ? { backgroundColor: '#00b87a', color: '#ffffff', boxShadow: '0 0 12px rgba(0, 184, 122, 0.55)' }
                        : { backgroundColor: 'var(--muted, #f1f5f9)', color: '#94a3b8' }}
                    >
                      <span aria-hidden="true" className="app-icon text-[20px]" data-icon="accessibility_new" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span
                          className="text-xl font-extrabold tracking-wide transition-all"
                          style={novoPlanoForm.dua_ativo
                            ? { color: '#007a52', textShadow: '0 0 10px rgba(0, 184, 122, 0.65), 0 0 22px rgba(0, 184, 122, 0.35)' }
                            : { color: '#64748b' }}
                        >
                          DUA
                        </span>
                        <span
                          className="text-[10px] font-bold uppercase tracking-widest"
                          style={{ color: novoPlanoForm.dua_ativo ? '#007a52' : '#64748b' }}
                        >
                          {novoPlanoForm.dua_ativo ? 'Ligado' : 'Desligado'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-snug">
                        <strong className="text-foreground">Desenho Universal para a Aprendizagem</strong>
                        {' '}— metodologia inclusiva aplicada à geração do plano.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!!novoPlanoForm.dua_ativo}
                    aria-label="Ativar DUA (Desenho Universal para a Aprendizagem) neste plano"
                    onClick={() => setNovoPlanoForm({ ...novoPlanoForm, dua_ativo: !novoPlanoForm.dua_ativo })}
                    className="relative shrink-0 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2"
                    style={{ width: '52px', height: '44px', minWidth: '52px', minHeight: '44px', flex: 'none', alignSelf: 'center', borderRadius: '999px', border: 'none', padding: 0, backgroundColor: 'transparent' }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute transition-all"
                      style={Object.assign(
                        { top: '7px', left: 0, width: '52px', height: '30px', borderRadius: '999px' },
                        novoPlanoForm.dua_ativo
                          ? { backgroundColor: '#00b87a', boxShadow: '0 0 12px rgba(0, 184, 122, 0.55)' }
                          : { backgroundColor: '#cbd5e1' }
                      )}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute bg-white shadow transition-all"
                      style={{ top: '10px', width: '24px', height: '24px', borderRadius: '999px', left: novoPlanoForm.dua_ativo ? '25px' : '3px' }}
                    />
                  </button>
                </div>
                {novoPlanoForm.dua_ativo && (
                  <div className="mt-3 pt-3 border-t" style={{ borderColor: 'rgba(0, 184, 122, 0.3)' }}>
                    <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs leading-snug">
                      <li className="rounded-xl bg-card border px-3 py-2" style={{ borderColor: 'rgba(0, 184, 122, 0.35)' }}>
                        <strong style={{ color: '#007a52' }}>Representação</strong>
                        <span className="text-muted-foreground"> — múltiplos meios: conteúdo em mais de um formato (texto, esquema visual, demonstração).</span>
                      </li>
                      <li className="rounded-xl bg-card border px-3 py-2" style={{ borderColor: 'rgba(0, 184, 122, 0.35)' }}>
                        <strong style={{ color: '#007a52' }}>Ação e expressão</strong>
                        <span className="text-muted-foreground"> — múltiplos meios: mais de um jeito de mostrar o que aprendeu, mesmos critérios para todos.</span>
                      </li>
                      <li className="rounded-xl bg-card border px-3 py-2" style={{ borderColor: 'rgba(0, 184, 122, 0.35)' }}>
                        <strong style={{ color: '#007a52' }}>Engajamento</strong>
                        <span className="text-muted-foreground"> — múltiplos meios: escolhas dentro do tema e relevância para o cotidiano.</span>
                      </li>
                    </ul>
                    <p className="text-[11px] text-muted-foreground mt-2 leading-snug">
                      Vale para este plano, nos objetivos, atividades, avaliação e materiais — desenho para todos desde o início, sem separar a turma. O plano gerado ganha o selo <strong style={{ color: '#007a52' }}>DUA ATIVO</strong>.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Dropzone / Upload de PDF RAG Enriquecido (OpenDataLoader) */}
            <div className="md:col-span-2 p-5 bg-card rounded-2xl border border-border space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    ragDocName 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-accent text-primary'
                  }`}>
                    <span aria-hidden="true" className="app-icon text-[20px]" data-icon={ragDocName ? 'description' : 'upload_file'} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-foreground">
                        Material Complementar (RAG)
                      </h4>
                      {ragDocName && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#00b87a]/10 text-[#00b87a] border border-[#00b87a]/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#00b87a]"></span>
                          Extração RAG Ativa
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {ragDocName 
                        ? 'O conteúdo estruturado será utilizado como referência pedagógica contextual.' 
                        : 'Anexe um PDF ou documento para a IA estruturar o conteúdo e enriquecer a aula.'}
                    </p>
                  </div>
                </div>

                {/* Botões de Ação */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center flex-wrap">
                  {ragDocName && ragDocText && (
                    <button
                      type="button"
                      onClick={() => setIsRagPreviewOpen(true)}
                      className="bg-primary text-primary-foreground hover:brightness-110 font-bold text-xs px-3.5 py-2.5 rounded-full cursor-pointer transition-all flex items-center gap-1.5"
                      title="Visualizar prévia do texto e tabelas extraídas"
                    >
                      <span aria-hidden="true" className="app-icon text-[16px]" data-icon="eye" />
                      <span>Visualizar Prévia</span>
                    </button>
                  )}

                  <label className="bg-card border border-border text-primary hover:bg-muted font-bold text-xs px-3.5 py-2.5 rounded-full cursor-pointer transition-all flex items-center gap-2 shrink-0">
                    <span aria-hidden="true" className="app-icon text-[16px]" data-icon={ragDocName ? 'swap_horiz' : 'attach_file'} />
                    <span>{isUploadingRag ? 'Extraindo...' : ragDocName ? 'Substituir PDF' : 'Anexar PDF / Texto'}</span>
                    <input type="file" onChange={handleFileUpload} accept=".pdf,.txt,.docx" className="hidden" />
                  </label>

                  {ragDocName && (
                    <button
                      type="button"
                      onClick={handleRemoveRagDoc}
                      className="p-2.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition cursor-pointer"
                      title="Remover documento contextual"
                    >
                      <span aria-hidden="true" className="app-icon text-[18px]" data-icon="trash" />
                    </button>
                  )}
                </div>
              </div>

              {/* Progresso do upload assíncrono (polling do job) */}
              {isUploadingRag && ragUploadProgress && (
                <div className="pt-2 border-t border-border space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {ragUploadProgress.phase === 'enviando'
                        ? `Enviando... ${ragUploadProgress.pct}%`
                        : `Extraindo (${ragUploadProgress.pages_done || 0}/${ragUploadProgress.pages_total || '?'} páginas) — ${ragUploadProgress.pct || 0}%`}
                    </span>
                    <span className="text-muted-foreground font-mono">{ragUploadProgress.pct || 0}%</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary transition-all duration-300" style={{ width: `${Math.min(Math.max(ragUploadProgress.pct || 0, 0), 100)}%` }}></div>
                  </div>
                </div>
              )}

              {/* Badge Enriquecido da Extração Estruturada */}
              {ragDocName && (
                <div className="pt-2 border-t border-border flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-xl text-xs font-semibold text-foreground border border-border">
                    <span>📄 {ragDocName} • {ragDocPages || 1} {ragDocPages === 1 ? 'página' : 'páginas'} • Markdown Estruturado (RAG IA)</span>
                  </div>

                  {ragDocTables > 0 && (
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#f7b928]/10 text-[#f7b928] rounded-xl text-xs font-bold border border-[#f7b928]/30">
                      <span aria-hidden="true" className="app-icon text-[14px]" data-icon="table" />
                      <span>{ragDocTables} {ragDocTables === 1 ? 'tabela encontrada' : 'tabelas encontradas'}</span>
                    </div>
                  )}

                  {ragDocText && (
                    <span className="text-xs text-muted-foreground font-mono">
                      ({ragDocText.length} caracteres indexados)
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
      </window.PlanCard>

        {/* ============================================================ */}
        {/* FLUXO EM 2 ETAPAS: OBJETIVOS DE APRENDIZAGEM & DESCRIÇÃO DA TURMA */}
        {/* ============================================================ */}
        {!objectivesApproved ? (
          /* ETAPA 1: Botão Pílula Azul Arredondada */
          <div className="pt-6 flex flex-col items-center justify-center gap-3">
            <button 
              type="button"
              onClick={handleGenerateObjectives}
              disabled={isGeneratingObjectives || basket.length === 0}
              aria-disabled={isGeneratingObjectives || basket.length === 0}
              className="bg-primary hover:brightness-110 text-primary-foreground font-bold text-sm sm:text-base px-8 py-3.5 rounded-full flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <span aria-hidden="true" className="app-icon text-[20px]" data-icon="magic-wand" />
              <span>{isGeneratingObjectives ? 'Gerando objetivos de aprendizagem com IA...' : 'Gerar objetivos de aprendizagem'}</span>
            </button>
            {basket.length === 0 && (
              <p className="text-xs text-[#f7b928] font-medium flex items-center gap-1">
                <span aria-hidden="true" className="app-icon text-[16px]" data-icon="warning" />
                Selecione pelo menos uma habilidade da BNCC acima para gerar os objetivos.
              </p>
            )}
          </div>
        ) : (
          /* ETAPA 2: Caixa de Objetivos Sugeridos + Descrição da Turma + Botão Final */
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-6 animate-fade-in">
            
            {/* Caixa 1: Objetivos Sugeridos com Borda Azul e Feedback */}
            <div>
              <label className="text-sm font-bold text-foreground mb-2 block">
                Objetivos de aprendizagem sugeridos*
              </label>
              <div className="rounded-xl border-2 border-primary bg-card p-3.5">
                <textarea 
                  value={sugestedObjectives}
                  onChange={e => setSugestedObjectives(e.target.value)}
                  rows={4}
                  className="w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y"
                  placeholder="Objetivos de aprendizagem gerados pela IA..."
                  required
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2.5">
                <p className="text-xs text-muted-foreground">
                  Sempre revise e edite os objetivos de aprendizado para que sejam específicos e relevantes para sua turma
                </p>
                <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setObjectivesFeedback('like')}
                      aria-pressed={objectivesFeedback === 'like'}
                      aria-label="Gostei dos objetivos"
                      className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'like' ? 'border-primary bg-accent text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                      title="Gostei dos objetivos"
                    >
                    <span aria-hidden="true" className="app-icon text-[18px]" data-icon="thumbs-up" />
                  </button>
                    <button
                      type="button"
                      onClick={() => setObjectivesFeedback('dislike')}
                      aria-pressed={objectivesFeedback === 'dislike'}
                      aria-label="Não gostei dos objetivos"
                      className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'dislike' ? 'border-destructive bg-destructive/10 text-destructive' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                      title="Não gostei dos objetivos"
                    >
                    <span aria-hidden="true" className="app-icon text-[18px]" data-icon="thumbs-down" />
                  </button>
                </div>
              </div>
            </div>

            <hr className="border-border my-4" />

            {/* Caixa 2: Descreva sua turma (opcional) */}
            <div>
              <label className="text-sm font-bold text-foreground mb-2 block">
                Descreva sua turma (opcional)
              </label>
              <div className="rounded-xl border border-border bg-card p-3.5">
                <textarea 
                  value={turmaDescricao}
                  onChange={e => setTurmaDescricao(e.target.value)}
                  rows={3}
                  className="w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-muted-foreground"
                  placeholder="Por exemplo, tamanho, recursos disponíveis, necessidades de aprendizado, interesses"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                Descreva a turma de forma geral, sem nome, nota, diagnóstico ou qualquer
                dado que identifique um aluno. Esta descrição vai para a IA ao gerar o plano.
              </p>
            </div>

            {/* Caixa 3: Recursos que deseja utilizar na aula (opcional) */}
            <div>
              <label className="text-sm font-bold text-foreground mb-2 block">
                Recursos que deseja utilizar na aula (opcional)
              </label>
              <div className="rounded-xl border border-border bg-card p-3.5">
                <textarea
                  value={novoPlanoForm.recursos || ''}
                  onChange={e => setNovoPlanoForm({ ...novoPlanoForm, recursos: e.target.value })}
                  rows={3}
                  className="w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-muted-foreground"
                  placeholder="Ex: projetor, laboratório de informática, cartazes, aplicativos de simuladores, vídeos curtos"
                />
              </div>
            </div>

            {/* Botão Final: Gerar Plano de Aula com IA */}
            <div className="pt-4 flex justify-center">
              <button 
                type="submit"
                disabled={isGenerating || basket.length === 0}
                aria-disabled={isGenerating || basket.length === 0}
                aria-live="polite"
                className="bg-primary hover:brightness-110 text-primary-foreground font-bold text-base px-8 py-4 rounded-full flex items-center justify-center gap-2.5 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer max-w-full"
              >
                <span aria-hidden="true" className="app-icon text-[20px] shrink-0" data-icon="magic-wand" />
                <span className="text-center">{isGenerating ? generatingStep : 'Gerar Plano de Aula com IA'}</span>
              </button>
            </div>
          </div>
        )}
      </form>
          {isSkillsCatalogOpen && (
            <window.SkillCatalogModal
              open={isSkillsCatalogOpen}
              onClose={() => setIsSkillsCatalogOpen(false)}
              skills={catalogoSkills}
              basket={basket}
              toggleBasket={toggleBasket}
              serieInicial={serieAtual}
              disciplinaInicial={disciplinaDerivada}
              showNotification={showNotification}
            />
          )}
          <window.ComputacaoConnectorModal
            open={isSuggestOpen}
            onClose={() => setIsSuggestOpen(false)}
            suggestions={suggestedSkills}
            loading={suggestLoading}
            error={suggestError}
            basketCount={(basket || []).length}
            onAdd={adicionarSugestao}
            onAddAll={adicionarTodasSugestoes}
            onRegenerate={() => { carregarSugestoes(); }}
          />
    </div>
  );
};
