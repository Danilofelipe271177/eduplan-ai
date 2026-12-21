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
  allLocalSkills
}) {
  const bloomLevels = (BLOOM_LEVELS && BLOOM_LEVELS.length > 0) ? BLOOM_LEVELS : (window.BLOOM_LEVELS || []);
  const resolveBloomInfo = getBloomInfo || window.getBloomInfo || null;
  const currentBloom = resolveBloomInfo ? resolveBloomInfo(novoPlanoForm.bloom_level) : bloomLevels.find(b => b.id === novoPlanoForm.bloom_level);

  // ---- Catálogo BNCC + seleção de habilidades (Componente + Etapa/Ano) ----
  const skillMatch = window.skillSelection;
  const [isSkillsDropdownOpen, setIsSkillsDropdownOpen] = React.useState(false);
  const [relaxarComponente, setRelaxarComponente] = React.useState(false);
  const [listaLimite, setListaLimite] = React.useState(100);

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

  return (
    <div key="novo-plano-view" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8">
      
      {/* Header Banner (Sticky no Topo) */}
      <div className="sticky top-0 z-40 -mt-6 md:-mt-8 pt-6 md:pt-8 pb-4 bg-background/95 backdrop-blur-xl -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <window.PageHero
          badgeIcon="auto_fix_high"
          badge="IA Pedagógica Especializada"
          title="Gerador de Plano de Aula Inteligente"
          titleId="novo-plano-title"
          subtitle="Preencha os dados essenciais da aula. Nossa IA integrará automaticamente as habilidades e metodologias ativas alinhadas à BNCC e Diretrizes do RN."
        />
      </div>

      <form onSubmit={handleGeneratePlan} className="space-y-6">
        {/* Card 1: Contexto da Aula */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-border">
            <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">school</span>
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">
                1. Contexto Escolar
              </h3>
              <p className="text-xs text-muted-foreground">Defina o ano e componente curricular.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Seletor Unificado de Turma do Caderno Pedagógico */}
            <div className="md:col-span-2 p-4 rounded-2xl bg-accent border border-border space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">psychology</span>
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
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                Etapa / Ano Escolar
              </label>
              <select 
                value={novoPlanoForm.serie}
                onChange={e => setNovoPlanoForm({ ...novoPlanoForm, serie: e.target.value })}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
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
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                Componente Curricular
              </label>
              <select 
                value={disciplinaAtual}
                onChange={e => setNovoPlanoForm({ ...novoPlanoForm, disciplina: e.target.value, disciplinaTouched: true })}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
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
              <p className="text-[11px] text-muted-foreground mt-1.5">
                {etapaAtual === 'Educação Infantil'
                  ? 'Na Educação Infantil o catálogo é organizado por Campo de Experiência.'
                  : etapaAtual === 'Ensino Médio'
                    ? 'No Ensino Médio o catálogo é organizado por Área de Conhecimento.'
                    : `Opções derivadas do catálogo BNCC para ${etapaAtual || 'a etapa selecionada'}.`}
              </p>
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                Tema da Aula
              </label>
              <input 
                type="text"
                value={novoPlanoForm.tema}
                onChange={e => setNovoPlanoForm({ ...novoPlanoForm, tema: e.target.value })}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
                placeholder="Ex: Introdução a Algoritmos e Resolução de Problemas"
                required
              />
            </div>
          </div>
        </div>

        {/* Card 2: Habilidades BNCC */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">account_tree</span>
              </div>
              <div>
                <h3 className="font-bold text-lg text-foreground">
                  2. Habilidades da BNCC & RN
                </h3>
                <p className="text-xs text-muted-foreground">Códigos selecionados para ancorar este plano.</p>
              </div>
            </div>

            <button 
              type="button"
              onClick={() => setCurrentView('explorer')}
              className="text-xs font-bold text-primary bg-accent px-3.5 py-2 rounded-full hover:bg-muted transition-colors flex items-center gap-1.5"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">travel_explore</span>
              <span>Abrir Catálogo</span>
            </button>
          </div>

          {/* Seleção de habilidades: lista suspensa filtrada por Componente + Etapa/Ano */}
          <window.Dropdown
            open={isSkillsDropdownOpen}
            onToggle={() => setIsSkillsDropdownOpen(!isSkillsDropdownOpen)}
            onClose={() => setIsSkillsDropdownOpen(false)}
            menuLabel="Selecionar habilidades da BNCC"
            menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-popover border border-border rounded-2xl shadow-card p-2 max-h-[420px] overflow-y-auto"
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
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">add_circle</span>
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
                <p className="text-xs text-muted-foreground">
                  {catalogoSkills.length === 0 ? (
                    <>Catálogo de habilidades indisponível. Verifique a conexão e recarregue a página.</>
                  ) : (
                    <>
                      Nenhuma habilidade de <b className="text-foreground">{disciplinaAtual}</b> em{' '}
                      <b className="text-foreground">{serieAtual}</b> no catálogo.
                    </>
                  )}
                </p>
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
                  const isRn = skill.diretriz_rn === true || skill.tag === 'Diretrizes do RN' || codigo.endsWith('RN') || codigo.indexOf('RN-COMP') === 0;
                  return (
                    <button
                      key={codigo}
                      type="button"
                      role="option"
                      aria-selected={marcada}
                      onClick={() => toggleBasket(codigo)}
                      className={`w-full text-left flex items-start gap-3 px-3 py-2 rounded-xl transition-colors ${marcada ? 'bg-accent' : 'hover:bg-muted'}`}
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
                          {skill.em_foco && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#f7b928]/15 text-[#f7b928]">FOCO</span>
                          )}
                          {isRn && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#00b87a]/15 text-[#00b87a]">RN</span>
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
              <div className="p-6 bg-muted rounded-xl border border-dashed border-border text-center">
                <p className="text-muted-foreground text-xs sm:text-sm mb-3">Nenhuma habilidade adicionada à cesta ainda.</p>
                <button 
                  type="button"
                  onClick={() => setCurrentView('explorer')}
                  className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-xs font-bold transition-all hover:brightness-110"
                >
                  Explorar Habilidades BNCC
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                {basket.map(code => (
                  <span 
                    key={code}
                    className="inline-flex items-center gap-1.5 bg-accent text-primary font-mono text-xs font-bold px-3 py-1.5 rounded-full border border-border"
                  >
                    <span>{code}</span>
                    <button 
                      type="button" 
                      onClick={() => toggleBasket(code)}
                      className="hover:text-destructive transition-colors"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </span>
                ))}
              </div>
            )}
            {cestaForaDoFiltro.length > 0 && (
              <p className="text-[11px] text-muted-foreground pt-2">
                {cestaForaDoFiltro.length} habilidade(s) da cesta estão fora do filtro atual de{' '}
                {rotuloFiltro} — elas continuam válidas para gerar o plano.
              </p>
            )}
          </div>
        </div>

        {/* Card 3: Metodologia e RAG */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-border">
            <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">psychology</span>
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">
                3. Estratégia Pedagógica & RAG
              </h3>
              <p className="text-xs text-muted-foreground">Metodologias e upload de documentos para contexto.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Dropdown 1: Duração Prevista (Presets & Carga Horária) */}
            <div>
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#f7b928]">schedule</span>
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
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto"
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
                      <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-[#f7b928] shrink-0 select-none">{currentDur.icon || 'schedule'}</span>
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
                      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isDurationDropdownOpen ? 'rotate-180 text-primary' : ''}`}>
                        expand_more
                      </span>
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso de Duração com Presets e Input Personalizado */}
                  <div className="px-3 py-2 border-b border-border mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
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
                          <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-[#f7b928] shrink-0 mt-0.5 select-none">{preset.icon || 'schedule'}</span>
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
                                <span aria-hidden="true" className="material-symbols-outlined text-[#f7b928] text-[18px] shrink-0">
                                  check_circle
                                </span>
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
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">psychology</span>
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
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto"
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
                      <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary shrink-0 select-none">{currentMethod.icon || 'psychology'}</span>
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
                      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isMethodologyDropdownOpen ? 'rotate-180 text-primary' : ''}`}>
                        expand_more
                      </span>
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso / Dropdown Rico com as 8 Macroabordagens e Exemplos */}
                  <div className="px-3 py-2 border-b border-border mb-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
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
                          <span aria-hidden="true" className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}>{method.icon || 'psychology'}</span>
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
                                <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px] shrink-0">
                                  check_circle
                                </span>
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
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">psychology_alt</span>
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
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto"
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
                      <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary shrink-0 select-none">{(currentBloom && currentBloom.icon) || 'psychology_alt'}</span>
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
                      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isBloomDropdownOpen ? 'rotate-180 text-primary' : ''}`}>
                        expand_more
                      </span>
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso / Dropdown Rico com os 6 Níveis de Bloom e Verbos */}
                  <div className="px-3 py-2 border-b border-border mb-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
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
                              ? 'bg-accent border border-border'
                              : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <span aria-hidden="true" className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}>{level.icon || 'psychology_alt'}</span>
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
                                <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px] shrink-0">
                                  check_circle
                                </span>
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
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary shrink-0">tips_and_updates</span>
                <span>A IA vai priorizar o nível {currentBloom.nome} nos objetivos, atividades e avaliação.</span>
              </p>
            )}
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
                    <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                      {ragDocName ? 'description' : 'upload_file'}
                    </span>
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
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">visibility</span>
                      <span>Visualizar Prévia</span>
                    </button>
                  )}

                  <label className="bg-card border border-border text-primary hover:bg-muted font-bold text-xs px-3.5 py-2.5 rounded-full cursor-pointer transition-all flex items-center gap-2 shrink-0">
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                      {ragDocName ? 'swap_horiz' : 'attach_file'}
                    </span>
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
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Badge Enriquecido da Extração Estruturada */}
              {ragDocName && (
                <div className="pt-2 border-t border-border flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-xl text-xs font-semibold text-foreground border border-border">
                    <span>📄 {ragDocName} • {ragDocPages || 1} {ragDocPages === 1 ? 'página' : 'páginas'} • Markdown Estruturado (RAG IA)</span>
                  </div>

                  {ragDocTables > 0 && (
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#f7b928]/10 text-[#f7b928] rounded-xl text-xs font-bold border border-[#f7b928]/30">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">table_chart</span>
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
        </div>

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
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">auto_fix_high</span>
              <span>{isGeneratingObjectives ? 'Gerando objetivos de aprendizagem com IA...' : 'Gerar objetivos de aprendizagem'}</span>
            </button>
            {basket.length === 0 && (
              <p className="text-xs text-[#f7b928] font-medium flex items-center gap-1">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">warning</span>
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
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">thumb_up</span>
                  </button>
                    <button
                      type="button"
                      onClick={() => setObjectivesFeedback('dislike')}
                      aria-pressed={objectivesFeedback === 'dislike'}
                      aria-label="Não gostei dos objetivos"
                      className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'dislike' ? 'border-destructive bg-destructive/10 text-destructive' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                      title="Não gostei dos objetivos"
                    >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">thumb_down</span>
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
                  maxLength={2000}
                  rows={3}
                  className="w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-muted-foreground"
                  placeholder="Por exemplo, tamanho, recursos disponíveis, necessidades de aprendizado, interesses"
                />
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  Privacidade: não inclua nomes de estudantes nem diagnósticos identificados.
                  Descreva necessidades de forma agregada (ex.: "2 estudantes precisam de fonte ampliada").
                  Este texto pode ser enviado a um provedor de IA para gerar o plano.
                </p>
              </div>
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
            <div className="pt-4 flex justify-end">
              <button 
                type="submit"
                disabled={isGenerating || basket.length === 0}
                aria-disabled={isGenerating || basket.length === 0}
                aria-live="polite"
                className="bg-primary hover:brightness-110 text-primary-foreground font-bold text-base px-8 py-4 rounded-full flex items-center justify-center gap-2.5 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">auto_fix_high</span>
                <span>{isGenerating ? generatingStep : 'Gerar Plano de Aula com IA'}</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
