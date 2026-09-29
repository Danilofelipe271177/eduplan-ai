window.SecondBrain = function SecondBrain(props) {
  const {
    currentView, setCurrentView,
    classesList, setClassesList,
    journalEntries, setJournalEntries,
    savedPlans, novoPlanoForm, setNovoPlanoForm,
    isNewClassModalOpen, setIsNewClassModalOpen,
    isNewJournalModalOpen, setIsNewJournalModalOpen,
    secondBrainTab, setSecondBrainTab,
    selectedGraphClass, setSelectedGraphClass,
    activeGraphNode, setActiveGraphNode,
    graphFilterType, setGraphFilterType,
    customGraphNotes, setCustomGraphNotes,
    graphNodePositions, setGraphNodePositions,
    graphZoom, setGraphZoom,
    graphPanOffset, setGraphPanOffset,
    graphMouseParallax, setGraphMouseParallax,
    graphDraggingNodeId, setGraphDraggingNodeId,
    isPanningGraph, setIsPanningGraph,
    panStartCoords, setPanStartCoords,
    isAddNoteModalOpen, setIsAddNoteModalOpen,
    newNoteForm, setNewNoteForm,
    newClassForm, setNewClassForm,
    newJournalForm, setNewJournalForm,
    setSelectedClassForJournal,
    showNotification
  } = props;

  const [journalWriterOk, setJournalWriterOk] = React.useState(null);
  const [journalAiField, setJournalAiField] = React.useState(null);
  const [journalUndo, setJournalUndo] = React.useState({});

  React.useEffect(() => {
    let cancelled = false;
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.detectCapabilities !== 'function') {
      setJournalWriterOk(false);
      return () => { cancelled = true; };
    }
    ai.detectCapabilities()
      .then((caps) => {
        if (!cancelled) setJournalWriterOk(!!(caps && caps.writer && caps.writer.supported));
      })
      .catch(() => {
        if (!cancelled) setJournalWriterOk(false);
      });
    return () => { cancelled = true; };
  }, []);

  const notifyJournalAi = (msg) => {
    if (typeof showNotification === 'function') showNotification(msg);
  };

  const melhorarDiario = async (field) => {
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.writeText !== 'function' || journalAiField) return;
    const atual = (newJournalForm && newJournalForm[field]) || '';
    if (!atual.trim()) {
      notifyJournalAi('Escreva um trecho antes de pedir a melhoria com IA.');
      return;
    }
    const rotulo = field === 'what_worked'
      ? 'o que funcionou muito bem na aula'
      : 'o que ajustar na próxima aula';
    setJournalAiField(field);
    try {
      const sugestao = await ai.writeText(
        `Reescreva em português do Brasil este trecho de um diário de bordo do professor sobre ${rotulo}. Mantenha o sentido, a primeira pessoa e um tamanho próximo do original, com tom reflexivo profissional. Trecho: ${atual}`,
        'registro de diário de bordo do professor, português do Brasil, tom reflexivo profissional'
      );
      if (sugestao) {
        setJournalUndo(prev => ({ ...prev, [field]: { original: atual, applied: sugestao } }));
        setNewJournalForm(prev => ({ ...prev, [field]: sugestao }));
        notifyJournalAi('Sugestão da IA aplicada. Use "Desfazer" para voltar ao seu texto.');
      } else {
        notifyJournalAi('Melhoria on-device indisponível neste navegador');
      }
    } catch (err) {
      notifyJournalAi('Melhoria on-device indisponível neste navegador');
    } finally {
      setJournalAiField(null);
    }
  };

  const desfazerDiario = (field) => {
    const entry = journalUndo[field];
    if (!entry) return;
    setNewJournalForm(prev => ({ ...prev, [field]: entry.original }));
    setJournalUndo(prev => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const renderDiarioAiControls = (field) => {
    if (journalWriterOk !== true) return null;
    const entry = journalUndo[field];
    const podeDesfazer = !!entry && (newJournalForm && newJournalForm[field]) === entry.applied;
    return (
      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => melhorarDiario(field)}
          disabled={journalAiField !== null}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-background text-[11px] font-bold text-primary hover:bg-accent transition cursor-pointer disabled:opacity-50"
        >
          <span aria-hidden="true" className={`material-symbols-outlined text-[14px] ${journalAiField === field ? 'animate-spin' : ''}`}>auto_awesome</span>
          <span>{journalAiField === field ? 'Melhorando...' : 'Melhorar com IA'}</span>
        </button>
        {podeDesfazer && (
          <button
            type="button"
            onClick={() => desfazerDiario(field)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border text-[11px] font-semibold text-muted-foreground hover:bg-muted transition cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">undo</span>
            <span>Desfazer</span>
          </button>
        )}
      </div>
    );
  };

  return (
          <div key="second-brain-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8 animate-fade-in">
            
            {/* Header Banner Stitch Azul Gradiente Luminous */}
            <window.PageHero
              badgeIcon="psychology_alt"
              badge="Segundo Cérebro & Memória Cognitiva Docente"
              title="Caderno Pedagógico & Memória de Turmas"
              titleId="second-brain-title"
              subtitle="Centralize o perfil de cada turma, registre diários de bordo pós-aula e acompanhe a cobertura curricular da BNCC sem amnésia pedagógica."
              actions={<>
                <button
                  onClick={() => setIsNewClassModalOpen(true)}
                  className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-2.5 rounded-full transition-all border border-white/40 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">groups</span>
                  <span>+ Nova Turma</span>
                </button>
                <button
                  onClick={() => setIsNewJournalModalOpen(true)}
                  className="bg-primary hover:brightness-110 text-primary-foreground font-bold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-full transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary-foreground">edit_note</span>
                  <span>+ Diário de Bordo</span>
                </button>
              </>}
            />

            {/* Navegação por Abas do Segundo Cérebro */}
            <div role="tablist" aria-label="Seções do Caderno Pedagógico" className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <button
                role="tab"
                id="sb-tab-turmas"
                aria-selected={secondBrainTab === 'turmas'}
                aria-controls="sb-panel-turmas"
                onClick={() => setSecondBrainTab('turmas')}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  secondBrainTab === 'turmas'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-background text-muted-foreground hover:bg-muted border border-border'
                }`}
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">groups</span>
                <span>Minhas Turmas ({classesList.length})</span>
              </button>

              <button
                role="tab"
                id="sb-tab-diario"
                aria-selected={secondBrainTab === 'diario'}
                aria-controls="sb-panel-diario"
                onClick={() => setSecondBrainTab('diario')}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  secondBrainTab === 'diario'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-background text-muted-foreground hover:bg-muted border border-border'
                }`}
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">auto_stories</span>
                <span>Diário de Bordo &amp; Reflexões ({journalEntries.length})</span>
              </button>

              <button
                role="tab"
                id="sb-tab-cobertura"
                aria-selected={secondBrainTab === 'cobertura'}
                aria-controls="sb-panel-cobertura"
                onClick={() => setSecondBrainTab('cobertura')}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  secondBrainTab === 'cobertura'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-background text-muted-foreground hover:bg-muted border border-border'
                }`}
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">analytics</span>
                <span>Mapa de Cobertura BNCC</span>
              </button>
            </div>

            {/* ABA 1: MINHAS TURMAS */}
            {secondBrainTab === 'turmas' && (
              <div role="tabpanel" id="sb-panel-turmas" aria-labelledby="sb-tab-turmas" tabIndex={0} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {classesList.map((cls) => (
                    <div
                      key={cls.id}
                      onClick={() => {
                        setSelectedGraphClass(cls);
                        setActiveGraphNode(null);
                        setGraphFilterType('all');
                      }}
                      className="bg-card rounded-2xl border border-border hover:border-primary/50 p-5 sm:p-6 shadow-xs hover:shadow-card hover:-translate-y-1 transition-all duration-300 space-y-4 flex flex-col justify-between cursor-pointer group relative overflow-hidden"
                    >
                      {/* Top Accent Line on Hover */}
                      <div className="absolute top-0 left-0 right-0 h-0.5 bg-primary opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-bold text-primary uppercase tracking-wider block">
                                {cls.subject} • {cls.shift}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent text-primary text-xs font-bold border border-border">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                                <span>Grafo Ativo</span>
                              </span>
                            </div>
                            <h3 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                              <span>{cls.name}</span>
                              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all">arrow_forward</span>
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{cls.grade}</p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold shrink-0">
                            {cls.students_count} alunos
                          </span>
                        </div>

                        {cls.aee_notes && (
                          <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 rounded-xl p-3 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                            <div className="font-bold flex items-center gap-1.5">
                              <span aria-hidden="true" className="material-symbols-outlined text-[14px]">accessibility_new</span>
                              <span>Inclusão &amp; DUA:</span>
                            </div>
                            <p className="leading-relaxed">{cls.aee_notes}</p>
                          </div>
                        )}

                        {cls.pedagogical_style && (
                          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                            <span className="font-bold block text-slate-700 dark:text-slate-200">Abordagem Didática:</span>
                            <p className="leading-relaxed">{cls.pedagogical_style}</p>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-500 flex items-center gap-1 min-w-0 truncate">
                          <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-primary shrink-0">hub</span>
                          <span className="truncate">{cls.taught_skills ? `${cls.taught_skills.length} habilidades conectadas` : 'Sem registros'}</span>
                        </span>
                        
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedGraphClass(cls);
                              setActiveGraphNode(null);
                              setGraphFilterType('all');
                            }}
                            className="h-8 px-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/80 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/60 shadow-2xs hover:shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                            title="Ver Grafo Cognitivo e Conexões Curriculares"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-sky-600 dark:text-sky-400">hub</span>
                            <span>Grafo</span>
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setNovoPlanoForm({
                                ...novoPlanoForm,
                                class_id: cls.id,
                                class_name: cls.name,
                                serie: cls.grade,
                                disciplina: cls.subject,
                                classroom_description: `Turma: ${cls.name} (${cls.students_count || 25} alunos, turno ${cls.shift || 'Matutino'}). Requisitos DUA e Perfil: ${cls.aee_notes || ''} | Estilo Didático: ${cls.pedagogical_style || ''}`
                              });
                              setCurrentView('novo_plano');
                            }}
                            className="h-8 px-3 rounded-full bg-accent text-primary border border-border hover:bg-accent/70 shadow-2xs hover:shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                            title="Criar Plano de Aula com IA para esta Turma"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">auto_awesome</span>
                            <span>Planejar Aula</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ABA 2: DIÁRIO DE BORDO & REFLEXÕES PÓS-AULA */}
            {secondBrainTab === 'diario' && (
              <div role="tabpanel" id="sb-panel-diario" aria-labelledby="sb-tab-diario" tabIndex={0} className="space-y-6">
                <div className="space-y-4">
                  {journalEntries.map((j) => (
                    <div key={j.id} className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 bg-accent text-primary rounded-full text-xs font-bold mb-1">
                            <span>{j.class_name}</span>
                            <span>•</span>
                            <span>{j.date}</span>
                          </div>
                          <h3 className="font-bold text-lg text-foreground">
                            {j.theme}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1 text-amber-500">
                          {Array.from({ length: j.rating || 5 }).map((_, i) => (
                            <span key={i} className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 rounded-xl p-4 text-xs space-y-1.5">
                          <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 text-sm">
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">thumb_up</span>
                            <span>O que funcionou muito bem:</span>
                          </div>
                          <p className="text-emerald-900 dark:text-emerald-200 leading-relaxed">{j.what_worked}</p>
                        </div>

                        <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 rounded-xl p-4 text-xs space-y-1.5">
                          <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 text-sm">
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">psychology</span>
                            <span>Oportunidades de melhoria para a próxima aula:</span>
                          </div>
                          <p className="text-amber-900 dark:text-amber-200 leading-relaxed">{j.what_to_improve}</p>
                        </div>
                      </div>

                      {j.bncc_codes && j.bncc_codes.length > 0 && (
                        <div className="flex items-center gap-2 pt-2">
                          <span className="text-xs font-semibold text-slate-500">Habilidades Mobilizadas:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {j.bncc_codes.map((c, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-muted text-primary rounded text-xs font-mono font-bold">
                                {c}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ABA 3: MAPA DE COBERTURA CURRICULAR BNCC & ESTATÍSTICAS CURRICULARES */}
            {secondBrainTab === 'cobertura' && (
              <div role="tabpanel" id="sb-panel-cobertura" aria-labelledby="sb-tab-cobertura" tabIndex={0} className="space-y-6">

                {/* PAINEL DE KPIs ESTATÍSTICOS (PANDAS DATA ENGINE) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  
                  {/* KPI 1: MATRIZ CURRICULAR TOTAL */}
                  <div className="p-4 rounded-2xl bg-card border border-border shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                        Matriz Total
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-accent text-primary flex items-center justify-center">
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">account_tree</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-foreground">1.739</span>
                      <span className="text-xs font-semibold text-slate-500">habilidades</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                      <span>1.447 Fund.</span>
                      <span>•</span>
                      <span>192 Médio</span>
                      <span>•</span>
                      <span>100 Inf.</span>
                    </div>
                  </div>

                  {/* KPI 2: BNCC GERAL */}
                  <div className="p-4 rounded-2xl bg-card border border-border shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                        BNCC Geral
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-accent text-primary flex items-center justify-center">
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">menu_book</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-foreground">1.580</span>
                      <span className="text-xs font-semibold text-slate-500">habilidades</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 flex items-center gap-1">
                      <span className="text-blue-500 font-bold">✓</span>
                      <span>Base Nacional Comum</span>
                    </div>
                  </div>

                  {/* KPI 3: BNCC COMPUTAÇÃO */}
                  <div className="p-4 rounded-2xl bg-card border border-border shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                        BNCC Computação
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-accent text-primary flex items-center justify-center">
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">terminal</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-foreground">110</span>
                      <span className="text-xs font-semibold text-slate-500">habilidades</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                      <span>43 Pens.</span>
                      <span>•</span>
                      <span>31 Cult.</span>
                      <span>•</span>
                      <span>27 Mundo</span>
                    </div>
                  </div>

                  {/* KPI 4: DIRETRIZES DO RN (SEEC/RN - CURRÍCULO POTIGUAR) */}
                  <div className="p-4 rounded-2xl bg-card border border-border shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <span>Diretrizes do RN</span>
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-accent text-primary flex items-center justify-center font-bold">
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">assured_workload</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-foreground">49</span>
                      <span className="text-xs font-semibold text-slate-500">SEEC/RN</span>
                    </div>
                    <div className="pt-2 border-t border-amber-100 dark:border-amber-900/60 flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 font-medium">
                      <span>49 Fund.</span>
                    </div>
                  </div>

                  {/* KPI 5: MAPA DE FOCO (INSTITUTO REÚNA) */}
                  <div className="p-4 rounded-2xl bg-card border border-border shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <span>Mapa de Foco</span>
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-accent text-primary flex items-center justify-center">
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">crisis_alert</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-foreground">396</span>
                      <span className="text-xs font-semibold text-slate-500">prioritárias</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 flex items-center gap-1">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Instituto Reúna</span>
                    </div>
                  </div>

                </div>

                {/* PAINEL DE PROGRESSÃO CURRICULAR POR TURMA */}
                <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                        <span aria-hidden="true" className="material-symbols-outlined text-primary">monitoring</span>
                        <span>Painel de Progressão Curricular por Turma</span>
                      </h3>
                      <p className="text-xs text-slate-500">Cálculo proporcional exato com base nas habilidades oficiais da disciplina e ano letivo 2026.</p>
                    </div>
                    <span className="px-3 py-1 bg-accent text-primary font-bold rounded-full text-xs self-start sm:self-auto">
                      Ano Letivo 2026
                    </span>
                  </div>

                  <div className="space-y-6">
                    {(() => {
                      const getStatsByDimension = (cls) => {
                        const gradeStr = (cls.grade || cls.name || '').toLowerCase();
                        const subjectStr = (cls.subject || '').trim().toLowerCase();
                        const yearMatch = gradeStr.match(/([1-9])\s*º?/);
                        const yearDigit = yearMatch ? yearMatch[1] : '7';
                        const formattedCodePrefix = `0${yearDigit}`;

                        // Totais da Matriz
                        let totalBncc = 16;
                        let totalComp = 11;
                        let totalRn = 1;

                        if (subjectStr.includes('ciência')) {
                          totalBncc = yearDigit === '7' ? 16 : yearDigit === '8' ? 16 : yearDigit === '9' ? 17 : yearDigit === '6' ? 14 : 16;
                          totalRn = 0;
                        } else if (subjectStr.includes('geografia')) {
                          totalBncc = yearDigit === '8' ? 24 : yearDigit === '7' ? 12 : yearDigit === '9' ? 18 : yearDigit === '6' ? 13 : 24;
                          totalRn = yearDigit === '8' ? 1 : 0;
                        } else if (subjectStr.includes('história') || subjectStr.includes('historia')) {
                          totalBncc = yearDigit === '9' ? 36 : yearDigit === '8' ? 27 : yearDigit === '7' ? 17 : yearDigit === '6' ? 19 : 36;
                          totalRn = yearDigit === '8' ? 1 : 0;
                        } else if (subjectStr.includes('matemática') || subjectStr.includes('matematica')) {
                          totalBncc = yearDigit === '7' ? 37 : yearDigit === '8' ? 27 : yearDigit === '9' ? 23 : yearDigit === '6' ? 34 : 27;
                          totalRn = 0;
                        } else if (subjectStr.includes('portuguesa') || subjectStr.includes('português')) {
                          totalBncc = yearDigit === '7' ? 14 : yearDigit === '8' ? 53 : yearDigit === '9' ? 12 : yearDigit === '6' ? 106 : 16;
                          totalRn = 0;
                        }

                        // Computação por ano CNE 2022
                        totalComp = yearDigit === '6' ? 23 : yearDigit === '7' ? 12 : yearDigit === '8' ? 11 : yearDigit === '9' ? 11 : 10;

                        // Se a disciplina for sem Diretriz específica do RN, considera o total de diretrizes do segmento ou 1
                        if (totalRn === 0) totalRn = 1;

                        // Contagem das habilidades trabalhadas na turma
                        const taught = cls.taught_skills || [];
                        const taughtBncc = taught.filter(c => !c.startsWith('RN-') && !c.includes('CO') && !c.startsWith('RN-COMP')).length;
                        const taughtComp = taught.filter(c => c.includes('CO') || c.startsWith('RN-COMP')).length;
                        const taughtRn = taught.filter(c => c.startsWith('RN-')).length;

                        // Percentuais
                        const pctBncc = Math.min(100, (taughtBncc / totalBncc) * 100);
                        const pctComp = Math.min(100, (taughtComp / totalComp) * 100);
                        const pctRn = Math.min(100, (taughtRn / totalRn) * 100);

                        return {
                          totalBncc,
                          totalComp,
                          totalRn,
                          taughtBncc,
                          taughtComp,
                          taughtRn,
                          pctBncc,
                          pctComp,
                          pctRn
                        };
                      };

                      return classesList.map((cls) => {
                        const stats = getStatsByDimension(cls);

                        return (
                          <div key={cls.id} className="p-5 bg-muted/60 rounded-2xl space-y-4 border border-border hover:border-primary/50 transition shadow-2xs">
                            
                            {/* CABEÇALHO DO CARD DA TURMA */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 dark:border-slate-700/50 pb-3">
                              <span className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                                <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">school</span>
                                <span>{cls.name} ({cls.subject})</span>
                              </span>
                              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                                {cls.taught_skills?.length || 0} habilidades trabalhadas no total
                              </span>
                            </div>

                            {/* AS 3 BARRAS DE CONTROLE DE PERCENTUAL CURRICULAR */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
                              
                              {/* 1. BARRA BNCC GERAL */}
                              <div className="p-3.5 rounded-xl bg-card border border-border space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                    <span>1. BNCC Geral</span>
                                  </span>
                                  <span className="font-extrabold text-blue-600 dark:text-blue-400">
                                    {stats.pctBncc.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full transition-all duration-500" 
                                    style={{ width: `${Math.max(4, stats.pctBncc)}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                                  <span>{stats.taughtBncc} de {stats.totalBncc} registradas</span>
                                  <span>{Math.max(0, stats.totalBncc - stats.taughtBncc)} restantes</span>
                                </div>
                              </div>

                              {/* 2. BARRA BNCC COMPUTAÇÃO */}
                              <div className="p-3.5 rounded-xl bg-card border border-border space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-primary"></span>
                                    <span>2. BNCC Computação</span>
                                  </span>
                                  <span className="font-extrabold text-primary">
                                    {stats.pctComp.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <div 
                                    className="bg-primary h-2 rounded-full transition-all duration-500" 
                                    style={{ width: `${Math.max(4, stats.pctComp)}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                                  <span>{stats.taughtComp} de {stats.totalComp} registradas</span>
                                  <span>{Math.max(0, stats.totalComp - stats.taughtComp)} restantes</span>
                                </div>
                              </div>

                              {/* 3. BARRA DIRETRIZES DO RN */}
                              <div className="p-3.5 rounded-xl bg-card border border-border space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                    <span>3. Diretrizes do RN</span>
                                  </span>
                                  <span className="font-extrabold text-amber-600 dark:text-amber-400">
                                    {stats.pctRn.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <div 
                                    className="bg-amber-500 h-2 rounded-full transition-all duration-500" 
                                    style={{ width: `${Math.max(4, stats.pctRn)}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                                  <span>{stats.taughtRn} de {stats.totalRn} registradas</span>
                                  <span>{Math.max(0, stats.totalRn - stats.taughtRn)} restantes</span>
                                </div>
                              </div>

                            </div>

                            {/* LISTA DE BADGES DAS HABILIDADES TRABALHADAS */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/40 dark:border-slate-700/40">
                              <span className="text-xs font-bold text-slate-500 mr-1">Habilidades Conectadas:</span>
                              {(cls.taught_skills || []).map((code) => {
                                const isRN = code.startsWith('RN-');
                                const isComp = code.includes('CO') || code.startsWith('RN-COMP');
                                
                                const badgeStyle = isRN
                                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                  : isComp
                                  ? 'bg-accent border-border text-primary'
                                  : 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300';

                                return (
                                  <span key={code} className={`px-2.5 py-0.5 border rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 ${badgeStyle}`}>
                                    {isRN && <span aria-hidden="true" className="material-symbols-outlined text-[14px]">account_balance</span>}
                                    {isComp && <span aria-hidden="true" className="material-symbols-outlined text-[14px]">computer</span>}
                                    {!isRN && !isComp && <span aria-hidden="true" className="material-symbols-outlined text-[14px]">menu_book</span>}
                                    <span>{code}</span>
                                  </span>
                                );
                              })}
                            </div>

                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================================ */}
            {/* MODAL IMERSIVO: REDE NEURAL BIOLÓGICA & CONEXÕES CURRICULARES DA TURMA */}
            {/* ============================================================================ */}
            {selectedGraphClass && (() => {
              const cls = selectedGraphClass;
              
              // ============================================================
              // 1. EXTRAÇÃO DE NÓS & ARESTAS FOCADOS NA TURMA COM TEXTOS COMPLETOS
              // ============================================================
              const nodes = [];
              const edges = [];

              // 1. Soma Cerebral Central da Turma
              nodes.push({
                id: 'root',
                type: 'root',
                gradeText: cls.grade ? cls.grade.split(' - ')[0] : '7º Ano',
                title: cls.name,
                subtitle: `${cls.subject || 'Ciências'} • ${cls.shift || 'Integral'}`,
                studentsText: `${cls.students_count || 25} Estudantes`,
                fullTitle: cls.name,
                desc: `Núcleo somático cerebral da turma com ${cls.students_count || 25} estudantes no ${cls.grade}. Central de sinapses curriculares, inteligência adaptativa DUA e memória pedagógica.`,
                icon: 'psychology',
                color: '#1e9df1',
                bgGradient: 'from-primary to-[#1c9cf0]',
                badge: `${cls.students_count || 25} ALUNOS`,
                x: 450,
                y: 280,
                radius: 48,
                floatOffset: 0
              });

              // 2. Habilidades da BNCC com Rótulos Completos Multilinha
              const defaultSkills = (cls.taught_skills && cls.taught_skills.length > 0)
                ? cls.taught_skills
                : ['EF07CI08', 'EF07CI07'];

              // Nó Topo: Primeira Habilidade BNCC
              nodes.push({
                id: `bncc-${defaultSkills[0]}`,
                type: 'bncc',
                code: defaultSkills[0],
                titleLines: [
                  defaultSkills[0],
                  defaultSkills[0] === 'EF07CI08' ? 'Dinâmica dos Ecossistemas' : 'Habilidade Mobilizada'
                ],
                title: `${defaultSkills[0]} - Dinâmica dos Ecossistemas`,
                subtitle: 'Sinapse Curricular BNCC',
                desc: defaultSkills[0] === 'EF07CI08' 
                  ? 'Avaliar como os impactos provocados por catástrofes naturais ou ações humanas alteram a dinâmica de ecossistemas e a biodiversidade.'
                  : `Habilidade mobilizada e trabalhada no planejamento curricular da disciplina de ${cls.subject}.`,
                icon: 'biotech',
                color: '#38bdf8',
                badge: `BNCC (${cls.subject})`,
                x: 450,
                y: 130,
                radius: 34,
                floatOffset: 0.8
              });

              edges.push({
                id: 'edge-root-bncc1',
                source: 'root',
                target: `bncc-${defaultSkills[0]}`,
                color: '#38bdf8',
                gradientId: 'grad-root-bncc1',
                type: 'bncc',
                curvature: -15,
                pulseSpeed: 1.5
              });

              // Nó Esquerda: Segunda Habilidade BNCC
              const secondSkill = defaultSkills[1] || 'EF07CI07';
              nodes.push({
                id: `bncc-${secondSkill}`,
                type: 'bncc',
                code: secondSkill,
                titleLines: [
                  secondSkill,
                  secondSkill === 'EF07CI07' ? 'Ecossistemas Brasileiros' : 'Habilidade Estruturante'
                ],
                title: `${secondSkill} - Ecossistemas Brasileiros`,
                subtitle: 'Sinapse Curricular BNCC',
                desc: secondSkill === 'EF07CI07'
                  ? 'Caracterizar os principais ecossistemas brasileiros quanto à paisagem, à quantidade de água, ao tipo de solo e à temperatura.'
                  : `Habilidade estruturante de ${cls.subject} integrada com práticas investigativas.`,
                icon: 'biotech',
                color: '#38bdf8',
                badge: `BNCC (${cls.subject})`,
                x: 230,
                y: 280,
                radius: 34,
                floatOffset: 1.2
              });

              edges.push({
                id: 'edge-root-bncc2',
                source: 'root',
                target: `bncc-${secondSkill}`,
                color: '#38bdf8',
                gradientId: 'grad-root-bncc2',
                type: 'bncc',
                curvature: 20,
                pulseSpeed: 1.7
              });

              // 3. Nó Direita: Cultura Maker (Metodologia Ativa)
              nodes.push({
                id: 'mth-maker',
                type: 'methodology',
                titleLines: [
                  'Cultura Maker',
                  'Prática Tangível & Criação'
                ],
                title: 'Cultura Maker - Prática Tangível',
                subtitle: 'Sinapse Metodológica',
                desc: 'Construção tangível de artefatos, experimentação científica e formulação de hipóteses com materiais manipuláveis.',
                icon: 'bolt',
                color: '#fbbf24',
                badge: 'Metodologia Ativa',
                x: 670,
                y: 250,
                radius: 34,
                floatOffset: 1.0
              });

              edges.push({
                id: 'edge-root-maker',
                source: 'root',
                target: 'mth-maker',
                color: '#fbbf24',
                gradientId: 'grad-root-maker',
                type: 'methodology',
                curvature: -22,
                pulseSpeed: 1.6
              });

              // 4. Nó Inferior-Direita: Gamificação & Inclusão DUA
              nodes.push({
                id: 'dua-gamificacao',
                type: 'dua',
                titleLines: [
                  'Gamificação &',
                  'Inclusão DUA / AEE'
                ],
                title: 'Gamificação & Inclusão DUA',
                subtitle: 'Sinapse DUA / AEE',
                desc: 'Múltiplos meios de engajamento através de dinâmicas lúdicas, desafios em níveis e reforço cooperativo adaptativo.',
                icon: 'accessibility_new',
                color: '#34d399',
                badge: 'Inclusão DUA',
                x: 640,
                y: 430,
                radius: 34,
                floatOffset: 1.5
              });

              edges.push({
                id: 'edge-root-gamificacao',
                source: 'root',
                target: 'dua-gamificacao',
                color: '#34d399',
                gradientId: 'grad-root-dua',
                type: 'dua',
                curvature: 25,
                pulseSpeed: 1.8
              });

              // 5. Sinapse Cruzada Inter-Cluster (Maker ➔ DUA)
              edges.push({
                id: 'cross-maker-dua',
                source: 'mth-maker',
                target: 'dua-gamificacao',
                color: '#1e9df1',
                gradientId: 'grad-cross',
                type: 'cross',
                curvature: 28,
                pulseSpeed: 2.2
              });

              // 6. Injeta Notas e Subnotas Personalizadas da Turma
              const classNotes = customGraphNotes.filter(n => n.classId === cls.id || (!n.classId && cls.id === 'turma-7c'));
              classNotes.forEach((note, idx) => {
                const noteColor = note.type === 'subnote' ? '#f472b6' : (note.type === 'concept' ? '#fbbf24' : '#f8fafc');
                const noteIcon = note.type === 'subnote' ? 'psychology' : (note.type === 'concept' ? 'tag' : 'sticky_note_2');
                const noteBadge = note.type === 'subnote' ? 'Subnota / Insight IA' : (note.type === 'concept' ? 'Conceito IA' : 'Nota de Campo');
                
                nodes.push({
                  id: note.id,
                  type: note.type || 'note',
                  titleLines: note.titleLines || [note.title],
                  title: note.title,
                  subtitle: note.subtitle || noteBadge,
                  desc: note.desc || 'Registro pedagógico adicionado ao grafo da turma.',
                  icon: note.icon || noteIcon,
                  color: note.color || noteColor,
                  badge: noteBadge,
                  x: note.x || (220 + (idx * 160) % 480),
                  y: note.y || (420 + (idx * 50) % 120),
                  radius: note.radius || 26,
                  floatOffset: 0.5 + idx * 0.4,
                  isCustomNote: true,
                  parentId: note.parentId || 'root'
                });

                edges.push({
                  id: `edge-${note.parentId || 'root'}-${note.id}`,
                  source: note.parentId || 'root',
                  target: note.id,
                  color: note.color || noteColor,
                  gradientId: `grad-note-${note.id}`,
                  type: note.type || 'note',
                  curvature: (idx % 2 === 0 ? 18 : -18),
                  pulseSpeed: 2.0
                });
              });

              // ------------------------------------------------------------
              // FILTRO DE NÓS
              // ------------------------------------------------------------
              const filteredNodes = nodes.filter(n => {
                if (n.type === 'root') return true;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') return n.type === 'note' || n.type === 'subnote' || n.type === 'concept';
                return n.type === graphFilterType;
              });

              const filteredEdges = edges.filter(e => {
                const sourceNode = nodes.find(n => n.id === e.source);
                const targetNode = nodes.find(n => n.id === e.target);
                if (!sourceNode || !targetNode) return false;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') {
                  return (sourceNode.type === 'note' || sourceNode.type === 'subnote' || sourceNode.type === 'concept' ||
                          targetNode.type === 'note' || targetNode.type === 'subnote' || targetNode.type === 'concept');
                }
                return (sourceNode.type === graphFilterType || targetNode.type === graphFilterType);
              });

              const activeNodeData = activeGraphNode || nodes[0];

              // Micropartículas cósmicas de fundo com 3 camadas
              const gliaParticles = [
                { x: 120, y: 90, r: 1.8, color: '#38bdf8', opacity: 0.35, depth: 1 },
                { x: 260, y: 70, r: 1.5, color: '#1e9df1', opacity: 0.4, depth: 2 },
                { x: 740, y: 110, r: 2.2, color: '#fbbf24', opacity: 0.35, depth: 1.5 },
                { x: 810, y: 220, r: 1.4, color: '#34d399', opacity: 0.3, depth: 0.8 },
                { x: 790, y: 440, r: 1.8, color: '#e0245e', opacity: 0.35, depth: 2 },
                { x: 670, y: 500, r: 1.3, color: '#38bdf8', opacity: 0.3, depth: 1.2 },
                { x: 210, y: 480, r: 2.0, color: '#34d399', opacity: 0.4, depth: 1.8 },
                { x: 100, y: 350, r: 1.6, color: '#1e9df1', opacity: 0.35, depth: 1 },
                { x: 380, y: 40, r: 2.4, color: '#38bdf8', opacity: 0.3, depth: 2.2 },
                { x: 520, y: 520, r: 1.7, color: '#38bdf8', opacity: 0.35, depth: 1.4 }
              ];

              return (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/92 animate-fade-in select-none">
                  <div className="bg-[#050814] border border-[#1e9df1]/40 rounded-3xl max-w-6xl w-full h-[92vh] max-h-[880px] shadow-2xl flex flex-col overflow-hidden text-white relative">
                    
                    {/* ============================================================ */}
                    {/* TOP HEADER: TURMA & FILTROS POR PÍLULAS */}
                    {/* ============================================================ */}
                    <div className="bg-[#0a101f] p-4 sm:p-5 px-6 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 relative overflow-hidden">
                      <div className="relative z-10 flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-white relative">
                          <span aria-hidden="true" className="material-symbols-outlined text-[24px] text-[#1e9df1]">psychology</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-xs font-bold text-sky-300 uppercase tracking-wider">
                              REDE NEURAL DE APRENDIZAGEM •
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white text-xs font-semibold border border-white/15">
                              {cls.subject} • {cls.shift}
                            </span>
                          </div>
                          <h2 className="font-extrabold text-xl sm:text-2xl text-white tracking-tight">
                            {cls.name}
                          </h2>
                        </div>
                      </div>

                      {/* Filtros em Pílulas & Botão Fechar (Direita) */}
                      <div className="relative z-10 flex items-center gap-2 flex-wrap">
                        <div className="bg-slate-900/80 p-1 rounded-2xl border border-white/15 flex items-center gap-1 shadow-inner">
                          <button
                            onClick={() => setGraphFilterType('all')}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                              graphFilterType === 'all' ? 'bg-primary text-primary-foreground shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">hub</span>
                            <span>Todos ({nodes.length})</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('bncc')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'bncc' ? 'bg-sky-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-sky-400"></span>
                            <span>BNCC (2)</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('dua')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'dua' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                            <span>DUA (1)</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('methodology')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'methodology' ? 'bg-amber-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                            <span>Métodos (1)</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('notes')}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              graphFilterType === 'notes' ? 'bg-[#e0245e] text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-pink-400"></span>
                            <span>Notas ({classNotes.length})</span>
                          </button>
                        </div>

                        {/* Botão Fechar Redondo */}
                        <button
                          onClick={() => {
                            setSelectedGraphClass(null);
                            setActiveGraphNode(null);
                          }}
                          className="w-9 h-9 rounded-2xl bg-sky-500/20 hover:bg-sky-500/40 text-sky-200 border border-sky-400/30 flex items-center justify-center transition cursor-pointer"
                          title="Fechar"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">close</span>
                        </button>
                      </div>
                    </div>

                    {/* ============================================================ */}
                    {/* CORPO: CANVAS ESPACIAL COM FÍSICA & MOVIMENTAÇÃO + PAINEL LATERAL */}
                    {/* ============================================================ */}
                    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
                      
                      {/* CANVAS DA REDE NEURAL (INTERATIVO COM MOUSE: DRAG NÓS + PAN + PARALLAX) */}
                      <div 
                        className={`flex-1 bg-[#050814] relative overflow-hidden flex items-center justify-center p-2 ${
                          graphDraggingNodeId ? 'cursor-grabbing' : (isPanningGraph ? 'cursor-grabbing' : 'cursor-crosshair')
                        }`}
                        onMouseDown={(e) => {
                          setIsPanningGraph(true);
                          setPanStartCoords({ x: e.clientX, y: e.clientY });
                        }}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          
                          // 1. Drag do Nó Selecionado
                          if (graphDraggingNodeId) {
                            const svgElem = e.currentTarget.querySelector('svg');
                            if (svgElem) {
                              const svgRect = svgElem.getBoundingClientRect();
                              const rawX = ((e.clientX - svgRect.left) / svgRect.width) * 900;
                              const rawY = ((e.clientY - svgRect.top) / svgRect.height) * 560;
                              
                              const adjustedX = Math.round((rawX - 450 - graphPanOffset.x) / graphZoom + 450);
                              const adjustedY = Math.round((rawY - 280 - graphPanOffset.y) / graphZoom + 280);
                              
                              setGraphNodePositions(prev => ({
                                ...prev,
                                [graphDraggingNodeId]: { x: adjustedX, y: adjustedY }
                              }));
                            }
                            return;
                          }

                          // 2. Pan do Canvas
                          if (isPanningGraph) {
                            const dx = (e.clientX - panStartCoords.x);
                            const dy = (e.clientY - panStartCoords.y);
                            setGraphPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
                            setPanStartCoords({ x: e.clientX, y: e.clientY });
                            return;
                          }

                          // 3. Parallax Suave com Amortecimento Cósmico
                          const centerX = rect.left + rect.width / 2;
                          const centerY = rect.top + rect.height / 2;
                          setGraphMouseParallax({
                            x: (e.clientX - centerX) * 0.035,
                            y: (e.clientY - centerY) * 0.035
                          });
                        }}
                        onMouseUp={() => {
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                        onMouseLeave={() => {
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                          setGraphMouseParallax({ x: 0, y: 0 });
                        }}
                        onWheel={(e) => {
                          e.preventDefault();
                          const delta = e.deltaY < 0 ? 0.1 : -0.1;
                          setGraphZoom(prev => Math.min(Math.max(prev + delta, 0.4), 2.2));
                        }}
                      >
                        
                        {/* SVG Canvas com Zoom, Pan e Parallax Interativo */}
                        <svg
                          viewBox="0 0 900 560"
                          className="w-full h-full max-h-[630px] select-none"
                          style={{ 
                            transform: `translate(${graphPanOffset.x + graphMouseParallax.x}px, ${graphPanOffset.y + graphMouseParallax.y}px) scale(${graphZoom})`, 
                            transition: isPanningGraph || graphDraggingNodeId ? 'none' : 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)' 
                          }}
                        >
                          <defs>
                            {/* Grade de Pontos Estelares Modernos */}
                            <pattern id="modern-dot-grid" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
                              <circle cx="14" cy="14" r="1.1" fill="#38bdf8" fillOpacity="0.16" />
                            </pattern>

                            {/* Filtro Glow de Alta Intensidade */}
                            <filter id="neural-glow" x="-50%" y="-50%" width="200%" height="200%">
                              <feGaussianBlur stdDeviation="5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>

                            {/* Filtro Feixe Neon Intenso */}
                            <filter id="neon-beam-glow" x="-30%" y="-30%" width="160%" height="160%">
                              <feGaussianBlur stdDeviation="3.5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>

                            <filter id="soft-glow" x="-20%" y="-20%" width="140%" height="140%">
                              <feGaussianBlur stdDeviation="2.5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>

                            {/* Gradientes Lineares Dinâmicos dos Axônios */}
                            <linearGradient id="grad-root-bncc1" x1="0%" y1="100%" x2="0%" y2="0%">
                              <stop offset="0%" stopColor="#1e9df1" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-bncc2" x1="100%" y1="50%" x2="0%" y2="50%">
                              <stop offset="0%" stopColor="#1e9df1" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-maker" x1="0%" y1="50%" x2="100%" y2="50%">
                              <stop offset="0%" stopColor="#1e9df1" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-dua" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#1e9df1" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#34d399" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-cross" x1="50%" y1="0%" x2="50%" y2="100%">
                              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.85" />
                              <stop offset="100%" stopColor="#34d399" stopOpacity="0.95" />
                            </linearGradient>
                          </defs>

                          {/* Fundo com Grade Dotted de Alta Precisão */}
                          <rect width="100%" height="100%" fill="url(#modern-dot-grid)" className="pointer-events-none" />

                          {/* Anéis Orbitais Concêntricos de Radar Estelar */}
                          <g className="orbital-radars pointer-events-none opacity-20">
                            <circle cx="450" cy="280" r="110" fill="none" stroke="#1e9df1" strokeWidth="1" strokeDasharray="3 6" />
                            <circle cx="450" cy="280" r="190" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 8" />
                            <circle cx="450" cy="280" r="280" fill="none" stroke="#00b87a" strokeWidth="0.8" strokeDasharray="2 10" />
                          </g>

                          {/* 0. Micropartículas Cósmicas com Profundidade Parallax */}
                          <g className="glia-network opacity-45 pointer-events-none">
                            {gliaParticles.map((pt, i) => (
                              <circle
                                key={i}
                                cx={pt.x + (i % 2 === 0 ? graphMouseParallax.x * (pt.depth || 1) : -graphMouseParallax.x * (pt.depth || 1))}
                                cy={pt.y + (i % 2 === 0 ? graphMouseParallax.y * (pt.depth || 1) : -graphMouseParallax.y * (pt.depth || 1))}
                                r={pt.r}
                                fill={pt.color}
                                fillOpacity={pt.opacity}
                              />
                            ))}
                          </g>

                          {/* 0.1 Ondas de Choque Sinápticas Expansivas que emanam do Núcleo */}
                          <g className="synaptic-shockwaves pointer-events-none">
                            <circle cx="450" cy="280" r="50" fill="none" stroke="#1e9df1" strokeWidth="1.5">
                              <animate attributeName="r" values="50;180" dur="4s" repeatCount="indefinite" />
                              <animate attributeName="opacity" values="0.6;0" dur="4s" repeatCount="indefinite" />
                            </circle>
                            <circle cx="450" cy="280" r="50" fill="none" stroke="#38bdf8" strokeWidth="1">
                              <animate attributeName="r" values="50;220" dur="5s" begin="1.5s" repeatCount="indefinite" />
                              <animate attributeName="opacity" values="0.5;0" dur="5s" begin="1.5s" repeatCount="indefinite" />
                            </circle>
                          </g>

                          {/* 1. Sinapses Axônicas com Fótons Elétricos em Tempo Real */}
                          <g className="neural-axons">
                            {filteredEdges.map((edge, edgeIdx) => {
                              const sBase = nodes.find(n => n.id === edge.source);
                              const tBase = nodes.find(n => n.id === edge.target);
                              if (!sBase || !tBase) return null;

                              const s = graphNodePositions[sBase.id] || { x: sBase.x, y: sBase.y };
                              const t = graphNodePositions[tBase.id] || { x: tBase.x, y: tBase.y };

                              const isHighlighted = activeNodeData && (activeNodeData.id === tBase.id || activeNodeData.id === sBase.id);
                              
                              const dx = t.x - s.x;
                              const dy = t.y - s.y;
                              const len = Math.hypot(dx, dy) || 1;
                              const nx = -dy / len;
                              const ny = dx / len;
                              const curve = edge.curvature || 0;
                              const cx = (s.x + t.x) / 2 + nx * curve;
                              const cy = (s.y + t.y) / 2 + ny * curve;
                              
                              const pathD = curve !== 0 
                                ? `M ${s.x} ${s.y} Q ${cx} ${cy} ${t.x} ${t.y}`
                                : `M ${s.x} ${s.y} L ${t.x} ${t.y}`;

                              const pulseDuration = 1.4 + (edgeIdx % 3) * 0.3;
                              const strokeColor = edge.gradientId ? `url(#${edge.gradientId})` : edge.color;

                              return (
                                <g key={edge.id} className="axon-branch">
                                  {/* Halo do Axônio */}
                                  <path
                                    d={pathD}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeWidth="7"
                                    strokeOpacity="0.25"
                                    filter="url(#neon-beam-glow)"
                                  />
                                  {/* Linha Principal do Feixe */}
                                  <path
                                    d={pathD}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeOpacity={isHighlighted ? 0.95 : 0.8}
                                    strokeWidth={isHighlighted ? 3.5 : 2.2}
                                    strokeDasharray={edge.type === 'cross' ? '6 4' : undefined}
                                    filter={isHighlighted ? 'url(#neural-glow)' : undefined}
                                  />
                                  {/* Núcleo de Luz Brilhante */}
                                  <path
                                    d={pathD}
                                    fill="none"
                                    stroke="#ffffff"
                                    strokeWidth="0.8"
                                    strokeOpacity="0.85"
                                  />
                                  {/* Micro-Fóton Sináptico Elétrico 1 */}
                                  <circle r="3" fill="#ffffff" filter="url(#neural-glow)">
                                    <animateMotion
                                      path={pathD}
                                      dur={`${pulseDuration}s`}
                                      repeatCount="indefinite"
                                      rotate="auto"
                                    />
                                  </circle>
                                  <circle r="1.6" fill={edge.color}>
                                    <animateMotion
                                      path={pathD}
                                      dur={`${pulseDuration}s`}
                                      repeatCount="indefinite"
                                      rotate="auto"
                                    />
                                  </circle>
                                  {/* Micro-Fóton Sináptico Elétrico 2 (Seguidor com delay) */}
                                  <circle r="2" fill="#ffffff" opacity="0.8">
                                    <animateMotion
                                      path={pathD}
                                      dur={`${pulseDuration}s`}
                                      begin={`${pulseDuration * 0.45}s`}
                                      repeatCount="indefinite"
                                      rotate="auto"
                                    />
                                  </circle>
                                </g>
                              );
                            })}
                          </g>

                          {/* 2. Nós Satélites com Pílulas de Texto Multilinha Completas */}
                          <g className="dendrite-nodes">
                            {filteredNodes.filter(n => n.type !== 'root').map((n) => {
                              const isSelected = activeNodeData && activeNodeData.id === n.id;
                              const isDragging = graphDraggingNodeId === n.id;
                              const pos = graphNodePositions[n.id] || { x: n.x, y: n.y };
                              const lines = n.titleLines || [n.title];

                              return (
                                <g
                                  key={n.id}
                                  transform={`translate(${pos.x}, ${pos.y})`}
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    setGraphDraggingNodeId(n.id);
                                    setActiveGraphNode(n);
                                  }}
                                  className="cursor-grab active:cursor-grabbing group"
                                >
                                  {/* Halo de Respiração Bio-Luminescente */}
                                  <circle 
                                    r={n.radius + 14} 
                                    fill={n.color} 
                                    fillOpacity={isSelected ? 0.35 : 0.16}
                                    filter="url(#neon-beam-glow)"
                                  >
                                    <animate attributeName="r" values={`${n.radius + 10};${n.radius + 16};${n.radius + 10}`} dur="3s" repeatCount="indefinite" />
                                  </circle>

                                  {isSelected && (
                                    <circle
                                      r={n.radius + 7}
                                      fill="none"
                                      stroke={n.color}
                                      strokeWidth="1.8"
                                      strokeDasharray="4 4"
                                      className="animate-spin opacity-95"
                                      style={{ animationDuration: '6s' }}
                                    />
                                  )}

                                  {/* Membrana do Nó com Efeito Vidro */}
                                  <circle
                                    r={n.radius}
                                    fill="#0b1120"
                                    stroke={n.color}
                                    strokeWidth={isSelected || isDragging ? 3.5 : 2.4}
                                    filter={isSelected || isDragging ? 'url(#neural-glow)' : 'url(#soft-glow)'}
                                    className="transition-all duration-200 group-hover:scale-105"
                                  />

                                  {/* Ícone */}
                                  <text
                                    textAnchor="middle"
                                    dy="6"
                                    className="font-['Material_Symbols_Outlined'] text-[21px] select-none pointer-events-none"
                                    fill={n.color}
                                  >
                                    {n.icon}
                                  </text>

                                  {/* PÍLULA FLUTUANTE DE TEXTO COMPLETO MULTILINHA */}
                                  <g transform={`translate(0, ${n.radius + 10})`} className="pointer-events-none">
                                    {/* Card de Fundo Glassmorphism */}
                                    <rect
                                      x="-85"
                                      y="0"
                                      width="170"
                                      height={lines.length > 1 ? 40 : 28}
                                      rx="12"
                                      fill="rgba(15, 23, 42, 0.88)"
                                      stroke={n.color}
                                      strokeWidth={isSelected ? '1.6' : '0.9'}
                                      strokeOpacity={isSelected ? 0.95 : 0.45}
                                    />
                                    {/* Linha 1 do Texto */}
                                    <text
                                      x="0"
                                      y="15"
                                      textAnchor="middle"
                                      className={`text-[11.5px] font-bold select-none ${
                                        isSelected ? 'fill-white font-extrabold' : 'fill-slate-100'
                                      }`}
                                    >
                                      {lines[0]}
                                    </text>
                                    {/* Linha 2 do Texto (Se existir) */}
                                    {lines[1] && (
                                      <text
                                        x="0"
                                        y="29"
                                        textAnchor="middle"
                                        className="text-[9.5px] font-sans font-medium select-none fill-slate-300"
                                      >
                                        {lines[1]}
                                      </text>
                                    )}
                                  </g>
                                </g>
                              );
                            })}
                          </g>

                          {/* 3. Soma Cerebral Central da Turma (Neurônio Mestre com Multilinhas) */}
                          {nodes[0] && (() => {
                            const posRoot = graphNodePositions[nodes[0].id] || { x: nodes[0].x, y: nodes[0].y };
                            const isDraggingRoot = graphDraggingNodeId === nodes[0].id;
                            const isSelected = activeNodeData && activeNodeData.id === nodes[0].id;

                            return (
                              <g
                                transform={`translate(${posRoot.x}, ${posRoot.y})`}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setGraphDraggingNodeId(nodes[0].id);
                                  setActiveGraphNode(nodes[0]);
                                }}
                                className="cursor-grab active:cursor-grabbing group"
                              >
                                {/* Halos Concêntricos Bio-Pulsantes da Turma */}
                                <circle
                                  r={nodes[0].radius + 24}
                                  fill="#1e9df1"
                                  fillOpacity="0.16"
                                />
                                <circle
                                  r={nodes[0].radius + 14}
                                  fill="none"
                                  stroke="#1e9df1"
                                  strokeWidth="2"
                                  strokeDasharray="6 4"
                                  className="animate-spin opacity-90"
                                  style={{ animationDuration: '8s' }}
                                />

                                {/* Membrana Principal da Turma */}
                                <circle
                                  r={nodes[0].radius}
                                  fill="#0b1120"
                                  stroke="#1e9df1"
                                  strokeWidth="3.8"
                                  filter="url(#neural-glow)"
                                  className="transition-all duration-200 group-hover:scale-105"
                                />

                                {/* Ícone Cérebro */}
                                <text
                                  textAnchor="middle"
                                  dy="-10"
                                  className="font-['Material_Symbols_Outlined'] text-[24px] select-none pointer-events-none fill-sky-200"
                                >
                                  psychology
                                </text>

                                {/* Texto: Linha 1 (Grade/Série) */}
                                <text
                                  textAnchor="middle"
                                  dy="11"
                                  className="text-[11.5px] font-extrabold select-none pointer-events-none fill-white tracking-tight"
                                >
                                  {nodes[0].gradeText}
                                </text>
                                
                                {/* Texto: Linha 2 (Disciplina) */}
                                <text
                                  textAnchor="middle"
                                  dy="24"
                                  className="text-[9.5px] font-bold select-none pointer-events-none fill-sky-300 uppercase tracking-wider"
                                >
                                  {nodes[0].subtitle.split(' • ')[0]}
                                </text>

                                {/* Pílula Inferior com Nome Completo da Turma e Matrículas */}
                                <g transform={`translate(0, ${nodes[0].radius + 10})`} className="pointer-events-none">
                                  <rect
                                    x="-95"
                                    y="0"
                                    width="190"
                                    height="38"
                                    rx="14"
                                    fill="rgba(15, 23, 42, 0.92)"
                                    stroke="#1e9df1"
                                    strokeWidth="1.4"
                                    strokeOpacity="0.75"
                                  />
                                  <text
                                    x="0"
                                    y="15"
                                    textAnchor="middle"
                                    className="text-[11.5px] font-bold fill-white"
                                  >
                                    {nodes[0].title}
                                  </text>
                                  <text
                                    x="0"
                                    y="29"
                                    textAnchor="middle"
                                    className="text-[9.5px] font-mono font-medium fill-sky-300"
                                  >
                                    {nodes[0].studentsText} • {cls.shift}
                                  </text>
                                </g>
                              </g>
                            );
                          })()}
                        </svg>

                        {/* CONTROLES DE ZOOM & VISUALIZAÇÃO (DOCK FLUTUANTE MODERNO) */}
                        <div className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700/70 flex items-center gap-1 shadow-2xl z-20">
                          <button
                            onClick={() => setGraphZoom(prev => Math.min(prev + 0.15, 2.2))}
                            className="w-8 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 flex items-center justify-center text-sm font-bold cursor-pointer transition shadow-xs"
                            title="Aumentar Zoom"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">add</span>
                          </button>
                          <button
                            onClick={() => {
                              setGraphZoom(1.0);
                              setGraphPanOffset({ x: 0, y: 0 });
                              setGraphNodePositions({});
                            }}
                            className="px-2.5 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-mono font-bold cursor-pointer transition flex items-center gap-1"
                            title="Resetar Posições & Zoom (100%)"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">center_focus_strong</span>
                            <span>100%</span>
                          </button>
                          <button
                            onClick={() => setGraphZoom(prev => Math.max(prev - 0.15, 0.4))}
                            className="w-8 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 flex items-center justify-center text-sm font-bold cursor-pointer transition shadow-xs"
                            title="Diminuir Zoom"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">remove</span>
                          </button>
                        </div>

                        {/* BADGE DE INTERATIVIDADE ULTRA-MODERNA */}
                        <div className="absolute top-4 left-4 bg-slate-900/80 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-slate-700/60 shadow-lg text-xs text-slate-300 font-medium pointer-events-none z-10 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                          <span>Rede Sináptica Ativa • Arraste os nós livremente</span>
                        </div>

                        {/* BOTÃO FLUTUANTE MINIMALISTA (+) ADICIONAR NOTA / SUBNOTA */}
                        <button
                          onClick={() => {
                            setNewNoteForm({
                              type: 'note',
                              title: '',
                              desc: '',
                              parentId: activeNodeData ? activeNodeData.id : 'root'
                            });
                            setIsAddNoteModalOpen(true);
                          }}
                          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-900/85 hover:bg-slate-800 text-slate-200 hover:text-white shadow-xl border border-slate-700/70 hover:border-[#1e9df1]/60 flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 backdrop-blur-md z-20 group hover:shadow-[#1e9df1]/20"
                          title="Adicionar Nota ou Subnota (+)"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[20px] font-bold group-hover:rotate-90 transition-transform duration-300">add</span>
                        </button>
                      </div>

                      {/* ============================================================ */}
                      {/* PAINEL LATERAL DIREITO: DETALHE DO NÓ & LEGENDA DA TURMA */}
                      {/* ============================================================ */}
                      <div className="w-full lg:w-96 bg-slate-950/95 border-t lg:border-t-0 lg:border-l border-slate-800/80 p-5 sm:p-6 flex flex-col justify-between overflow-y-auto space-y-4 shrink-0">
                        
                        <div className="space-y-4">
                          {/* Badge da Turma */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-accent text-primary border border-border">
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">psychology</span>
                              <span>{cls.students_count || 25} ALUNOS</span>
                            </span>
                            <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                              <span>Potencial Ativo</span>
                            </span>
                          </div>

                          {/* Título & Disciplina */}
                          <div>
                            <h3 className="font-extrabold text-xl text-white">
                              {cls.name}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">{cls.subject} • {cls.shift}</p>
                          </div>

                          {/* Card Dinâmico do Nó Selecionado */}
                          <div className="bg-slate-900/90 rounded-2xl p-4 border border-[#1e9df1]/40 space-y-2 shadow-lg">
                            <div className="flex items-center justify-between gap-2">
                              <span 
                                className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full uppercase"
                                style={{ backgroundColor: `${activeNodeData.color}25`, color: activeNodeData.color, border: `1px solid ${activeNodeData.color}50` }}
                              >
                                {activeNodeData.badge || activeNodeData.subtitle}
                              </span>
                              <div className="flex items-center gap-1">
                                {activeNodeData.isCustomNote && (
                                  <button
                                    onClick={() => {
                                      setCustomGraphNotes(prev => prev.filter(n => n.id !== activeNodeData.id));
                                      setActiveGraphNode(null);
                                      showNotification('Nota removida do grafo da turma!');
                                    }}
                                    className="p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-950/60 rounded-md transition text-xs flex items-center gap-1 cursor-pointer"
                                    title="Excluir esta Nota"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">delete</span>
                                  </button>
                                )}
                                {activeGraphNode && (
                                  <button 
                                    onClick={() => setActiveGraphNode(null)} 
                                    className="text-slate-500 hover:text-white text-xs cursor-pointer p-1"
                                    title="Desmarcar"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            </div>
                            <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                              {activeNodeData.title}
                            </h4>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {activeNodeData.desc}
                            </p>
                          </div>

                          {/* LEGENDA VISUAL EXPANDIDA COM NOTAS & SUBNOTAS */}
                          <div className="space-y-3 bg-slate-900/80 p-4 rounded-2xl border border-slate-800 shadow-lg">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase text-slate-300 tracking-wider flex items-center gap-1.5">
                                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#1e9df1]">category</span>
                                <span>LEGENDA DA REDE NEURAL</span>
                              </span>
                              
                              <button
                                onClick={() => {
                                  setNewNoteForm({
                                    type: 'note',
                                    title: '',
                                    desc: '',
                                    parentId: activeNodeData ? activeNodeData.id : 'root'
                                  });
                                  setIsAddNoteModalOpen(true);
                                }}
                                className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary hover:brightness-110 text-primary-foreground flex items-center gap-1 cursor-pointer transition shadow-xs"
                                title="Adicionar Nova Nota"
                              >
                                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">add</span>
                                <span>+ Nota</span>
                              </button>
                            </div>
                            
                            <div className="grid grid-cols-1 gap-2.5 text-xs">
                              {/* 1. Núcleo da Turma */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-primary flex items-center justify-center shadow-[0_0_8px_#1e9df1] border border-[#1e9df1]">
                                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">psychology</span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Núcleo da Turma</span>
                                  <span className="text-xs text-slate-500">Soma cerebral com {cls.students_count || 25} alunos</span>
                                </div>
                              </div>

                              {/* 2. Sinapse BNCC */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-sky-500 shadow-[0_0_8px_#38bdf8] border border-sky-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Sinapse BNCC</span>
                                  <span className="text-xs text-slate-500">Habilidades e competências mobilizadas</span>
                                </div>
                              </div>

                              {/* 3. Metodologia Ativa */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-amber-500 shadow-[0_0_8px_#fbbf24] border border-amber-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Metodologia Ativa</span>
                                  <span className="text-xs text-slate-500">Práticas Maker, Projetos e Desafios</span>
                                </div>
                              </div>

                              {/* 4. Inclusão DUA / AEE */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-emerald-500 shadow-[0_0_8px_#34d399] border border-emerald-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Inclusão DUA / AEE</span>
                                  <span className="text-xs text-slate-500">Acessibilidade e engajamento adaptativo</span>
                                </div>
                              </div>

                              {/* 5. Nota de Campo Docente */}
                              <div className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80">
                                <div className="w-4 h-4 rounded-full bg-slate-100 shadow-[0_0_8px_#f8fafc] border border-slate-400 flex items-center justify-center">
                                  <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-slate-900">edit_note</span>
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-200 font-semibold text-xs">Nota de Campo</span>
                                    <span className="text-xs px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300 font-mono">
                                      {classNotes.filter(n => n.type === 'note').length}
                                    </span>
                                  </div>
                                  <span className="text-xs text-slate-500">Observações e registros docentes</span>
                                </div>
                              </div>

                              {/* 6. Subnota / Insight IA */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-pink-500 shadow-[0_0_8px_#f472b6] border border-pink-300 flex items-center justify-center">
                                  <span className="text-[8px] text-white font-bold">●</span>
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-200 font-semibold text-xs">Subnota / Insight IA</span>
                                    <span className="text-xs px-1.5 py-0.2 rounded-full bg-pink-950 text-pink-300 font-mono">
                                      {classNotes.filter(n => n.type === 'subnote').length}
                                    </span>
                                  </div>
                                  <span className="text-xs text-slate-500">Hipóteses e diagnósticos de aprendizagem</span>
                                </div>
                              </div>

                              {/* 7. Conceito / Tag (#) */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24] border border-amber-200 flex items-center justify-center">
                                  <span className="text-[8px] text-amber-950 font-bold">#</span>
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-200 font-semibold text-xs">Conceito / Tag</span>
                                    <span className="text-xs px-1.5 py-0.2 rounded-full bg-amber-950 text-amber-300 font-mono">
                                      {classNotes.filter(n => n.type === 'concept').length}
                                    </span>
                                  </div>
                                  <span className="text-xs text-slate-500">Evidências e tópicos de interesse</span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-slate-800 space-y-1.5 text-xs text-slate-500">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-1 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]"></div>
                                <span>Feixe Axônico Curricular Ativo</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Botões de Ação na Base */}
                        <div className="pt-3 border-t border-slate-800/80 space-y-2">
                          <button
                            onClick={() => {
                              const skillFocus = activeNodeData.type === 'bncc' ? [activeNodeData.code] : (cls.taught_skills || []);
                              setNovoPlanoForm({
                                ...novoPlanoForm,
                                serie: cls.grade,
                                disciplina: cls.subject,
                                skill_codes: skillFocus,
                                classroom_description: `Turma: ${cls.name} (${cls.students_count} alunos, turno ${cls.shift}). Requisitos DUA: ${cls.aee_notes || ''} | Foco Sináptico: ${activeNodeData.title}`
                              });
                              setSelectedGraphClass(null);
                              setCurrentView('novo_plano');
                            }}
                            className="w-full py-3 px-4 bg-primary hover:brightness-110 text-primary-foreground rounded-full text-xs sm:text-sm font-bold transition shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:shadow-[#1e9df1]/30"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">auto_awesome</span>
                            <span>Planejar Aula com este Foco</span>
                          </button>

                          <button
                            onClick={() => {
                              setSelectedClassForJournal(cls);
                              setNewJournalForm({
                                ...newJournalForm,
                                class_id: cls.id,
                                theme: `Aula sobre ${activeNodeData.title}`,
                                bncc_codes: activeNodeData.type === 'bncc' ? activeNodeData.code : (cls.taught_skills || []).join(', ')
                              });
                              setSelectedGraphClass(null);
                              setIsNewJournalModalOpen(true);
                            }}
                            className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white rounded-2xl text-xs font-semibold transition border border-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">edit_note</span>
                            <span>Registrar Diário de Bordo</span>
                          </button>
                        </div>

                      </div>
                    </div>

                    {/* ============================================================ */}
                    {/* MODAL: ADICIONAR NOTA / SUBNOTA NO GRAFO */}
                    {/* ============================================================ */}
                    {isAddNoteModalOpen && (
                      <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
                        <div className="bg-slate-900 border border-[#1e9df1]/40 rounded-3xl max-w-lg w-full p-6 text-white shadow-2xl space-y-5">
                          
                          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-[#1e9df1]/20 border border-[#1e9df1]/40 flex items-center justify-center text-[#1e9df1]">
                                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">add_circle</span>
                              </div>
                              <div>
                                <h3 className="font-bold text-base text-white">
                                  Adicionar Nota / Insight ao Grafo
                                </h3>
                                <p className="text-xs text-slate-500">Turma: {cls.name}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => setIsAddNoteModalOpen(false)}
                              className="text-slate-500 hover:text-white text-xs cursor-pointer p-1"
                            >
                              ✕
                            </button>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newNoteForm.title.trim()) return;

                              const typeColors = {
                                note: '#f8fafc',
                                subnote: '#f472b6',
                                concept: '#fbbf24'
                              };

                              const typeIcons = {
                                note: 'sticky_note_2',
                                subnote: 'psychology',
                                concept: 'tag'
                              };

                              const typeBadges = {
                                note: 'Nota de Campo',
                                subnote: 'Subnota / Insight IA',
                                concept: 'Conceito IA'
                              };

                              const newNote = {
                                id: `note-${Date.now()}`,
                                classId: cls.id,
                                type: newNoteForm.type,
                                parentId: newNoteForm.parentId || 'root',
                                titleLines: [
                                  newNoteForm.title.length > 20 ? newNoteForm.title.substring(0, 20) + '...' : newNoteForm.title,
                                  typeBadges[newNoteForm.type]
                                ],
                                title: newNoteForm.title,
                                subtitle: typeBadges[newNoteForm.type],
                                desc: newNoteForm.desc || 'Nota pedagógica registrada no mapa sináptico da turma.',
                                color: typeColors[newNoteForm.type],
                                icon: typeIcons[newNoteForm.type],
                                badge: typeBadges[newNoteForm.type],
                                x: 300 + (Math.random() * 200 - 100),
                                y: 360 + (Math.random() * 120 - 60),
                                radius: 26
                              };

                              setCustomGraphNotes(prev => [newNote, ...prev]);
                              setActiveGraphNode(newNote);
                              setIsAddNoteModalOpen(false);
                              showNotification('Nova nota conectada à Rede Neural com sucesso! ✨');
                            }}
                            className="space-y-4 text-xs"
                          >
                            {/* Seleção do Tipo de Registro */}
                            <div className="space-y-1.5">
                              <label className="font-bold text-slate-300">Tipo de Registro no Grafo *</label>
                              <div className="grid grid-cols-3 gap-2">
                                {[
                                  { id: 'note', label: 'Nota de Campo', icon: 'sticky_note_2', color: 'border-slate-300 text-slate-100 bg-slate-800' },
                                  { id: 'subnote', label: 'Subnota / IA', icon: 'psychology', color: 'border-pink-400 text-pink-300 bg-pink-950/40' },
                                  { id: 'concept', label: 'Conceito (#)', icon: 'tag', color: 'border-amber-400 text-amber-300 bg-amber-950/40' }
                                ].map(t => (
                                  <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setNewNoteForm(prev => ({ ...prev, type: t.id }))}
                                    className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 transition cursor-pointer ${
                                      newNoteForm.type === t.id
                                        ? `${t.color} ring-2 ring-primary shadow-md font-bold`
                                        : 'border-slate-700 text-slate-500 bg-slate-800/60 hover:bg-slate-800'
                                    }`}
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">{t.icon}</span>
                                    <span className="text-xs">{t.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Título da Nota */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-700 dark:text-slate-300">Título / Frase Resumo *</label>
                              <input
                                type="text"
                                required
                                value={newNoteForm.title}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, title: e.target.value }))}
                                placeholder="Ex: Excelente engajamento com simulação digital..."
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none"
                              />
                            </div>

                            {/* Vincular ao Nó (Sinapse) */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-700 dark:text-slate-300">Conectar / Vincular a *</label>
                              <select
                                value={newNoteForm.parentId}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, parentId: e.target.value }))}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary focus:outline-none cursor-pointer"
                              >
                                <option value="root">Núcleo Central da Turma ({cls.name})</option>
                                <option value={`bncc-${defaultSkills[0]}`}>Habilidade BNCC {defaultSkills[0]}</option>
                                {secondSkill && <option value={`bncc-${secondSkill}`}>Habilidade BNCC {secondSkill}</option>}
                                <option value="mth-maker">Metodologia Ativa (Cultura Maker)</option>
                                <option value="dua-gamificacao">Inclusão DUA &amp; AEE (Gamificação)</option>
                              </select>
                            </div>

                            {/* Detalhamento Pedagógico */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-700 dark:text-slate-300">Observação Pedagógica / Detalhamento</label>
                              <textarea
                                rows={3}
                                value={newNoteForm.desc}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, desc: e.target.value }))}
                                placeholder="Descreva os pontos de destaque observados durante as atividades pedagógicas..."
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none resize-none"
                              />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setIsAddNoteModalOpen(false)}
                                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold transition cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                className="px-5 py-2 rounded-full bg-primary hover:brightness-110 text-primary-foreground font-bold transition cursor-pointer flex items-center gap-1.5"
                              >
                                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">hub</span>
                                <span>Conectar ao Grafo</span>
                              </button>
                            </div>
                          </form>

                        </div>
                      </div>
                    )}

                  </div>
                </div>
              );
            })()}

            {/* MODAL: NOVA TURMA */}
            {isNewClassModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
                <div className="bg-card rounded-2xl max-w-lg w-full p-6 shadow-card border border-border space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-border">
                    <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                      <span aria-hidden="true" className="material-symbols-outlined text-primary">groups</span>
                      <span>Cadastrar Nova Turma</span>
                    </h3>
                    <button onClick={() => setIsNewClassModalOpen(false)} className="text-slate-500 hover:text-slate-600 cursor-pointer">
                      <span aria-hidden="true" className="material-symbols-outlined">close</span>
                    </button>
                  </div>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newClassForm.name) return;
                    const createdClass = {
                      id: `class-${Date.now()}`,
                      ...newClassForm,
                      taught_skills: [],
                      created_at: new Date().toISOString().split('T')[0]
                    };
                    const updated = [createdClass, ...classesList];
                    setClassesList(updated);
                    setIsNewClassModalOpen(false);
                    setNewClassForm({
                      name: '',
                      subject: 'Geografia',
                      grade: '8º Ano - Ensino Fundamental',
                      shift: 'Matutino',
                      students_count: 30,
                      aee_notes: '',
                      pedagogical_style: ''
                    });
                  }} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nome / Identificação da Turma</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: 8º Ano B - Vespertino"
                        value={newClassForm.name}
                        onChange={e => setNewClassForm({ ...newClassForm, name: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Componente Curricular</label>
                        <input
                          type="text"
                          required
                          value={newClassForm.subject}
                          onChange={e => setNewClassForm({ ...newClassForm, subject: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nº de Alunos</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          required
                          value={newClassForm.students_count || 30}
                          onChange={e => setNewClassForm({ ...newClassForm, students_count: parseInt(e.target.value, 10) || 1 })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Turno</label>
                        <select
                          value={newClassForm.shift}
                          onChange={e => setNewClassForm({ ...newClassForm, shift: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="Matutino">Matutino</option>
                          <option value="Vespertino">Vespertino</option>
                          <option value="Noturno">Noturno</option>
                          <option value="Integral">Integral</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Observações DUA / AEE (Inclusão)</label>
                      <textarea
                        rows={2}
                        placeholder="Ex: 2 alunos com TEA, 1 com baixa visão..."
                        value={newClassForm.aee_notes}
                        onChange={e => setNewClassForm({ ...newClassForm, aee_notes: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsNewClassModalOpen(false)}
                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-full bg-primary hover:brightness-110 text-primary-foreground font-bold text-xs shadow-xs"
                      >
                        Salvar Turma
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* MODAL: NOVO DIÁRIO DE BORDO */}
            {isNewJournalModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
                <div className="bg-card rounded-2xl max-w-lg w-full p-6 shadow-card border border-border space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-border">
                    <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                      <span aria-hidden="true" className="material-symbols-outlined text-primary">auto_stories</span>
                      <span>Registrar Reflexão Pós-Aula</span>
                    </h3>
                    <button onClick={() => setIsNewJournalModalOpen(false)} className="text-slate-500 hover:text-slate-600 cursor-pointer">
                      <span aria-hidden="true" className="material-symbols-outlined">close</span>
                    </button>
                  </div>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newJournalForm.theme) return;
                    const targetCls = classesList.find(c => c.id === newJournalForm.class_id) || classesList[0];
                    const codesArray = newJournalForm.bncc_codes.split(',').map(s => s.trim()).filter(Boolean);
                    const newEntry = {
                      id: `journal-${Date.now()}`,
                      class_id: targetCls ? targetCls.id : 'geral',
                      class_name: targetCls ? targetCls.name : 'Turma Geral',
                      theme: newJournalForm.theme,
                      date: new Date().toISOString().split('T')[0],
                      what_worked: newJournalForm.what_worked,
                      what_to_improve: newJournalForm.what_to_improve,
                      rating: Number(newJournalForm.rating) || 5,
                      bncc_codes: codesArray
                    };
                    setJournalEntries([newEntry, ...journalEntries]);

                    // Atualiza habilidades ministradas na turma
                    if (targetCls && codesArray.length > 0) {
                      const currentSet = new Set(targetCls.taught_skills || []);
                      codesArray.forEach(c => currentSet.add(c));
                      const updatedClasses = classesList.map(c => c.id === targetCls.id ? { ...c, taught_skills: Array.from(currentSet) } : c);
                      setClassesList(updatedClasses);
                    }

                    setIsNewJournalModalOpen(false);
                    setNewJournalForm({
                      class_id: '',
                      theme: '',
                      what_worked: '',
                      what_to_improve: '',
                      rating: 5,
                      bncc_codes: ''
                    });
                  }} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Turma</label>
                      <select
                        value={newJournalForm.class_id}
                        onChange={e => {
                          const newCid = e.target.value;
                          setNewJournalForm({
                            ...newJournalForm,
                            class_id: newCid,
                            selected_plan_id: '',
                            theme: '',
                            bncc_codes: ''
                          });
                        }}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      >
                        {classesList.map(c => (
                          <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>
                        ))}
                      </select>
                    </div>

                    {/* SELETOR SUSPENSO INTELIGENTE DE TEMA / PLANO DE AULA FILTRADO POR TURMA */}
                    {(() => {
                      const selectedCls = classesList.find(c => c.id === newJournalForm.class_id) || classesList[0];
                      const matchedPlans = savedPlans.filter(p => 
                        (p.class_id && p.class_id === selectedCls?.id) ||
                        (p.class_name && selectedCls && p.class_name.toLowerCase() === selectedCls.name.toLowerCase()) ||
                        (selectedCls && p.disciplina && p.disciplina.toLowerCase() === selectedCls.subject.toLowerCase()) ||
                        (p.turmaDescricao && selectedCls && p.turmaDescricao.includes(selectedCls.name))
                      );

                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">description</span>
                              <span>Tema / Objeto da Aula</span>
                            </label>
                            {matchedPlans.length > 0 && (
                              <span className="text-xs font-bold text-primary bg-accent px-2 py-0.5 rounded-full border border-border">
                                {matchedPlans.length} plano{matchedPlans.length > 1 ? 's' : ''} disponível{matchedPlans.length > 1 ? 'is' : ''}
                              </span>
                            )}
                          </div>

                          {/* Seletor Suspenso de Planos da Turma */}
                          <select
                            value={newJournalForm.selected_plan_id || (newJournalForm.theme ? 'manual' : '')}
                            onChange={e => {
                              const planId = e.target.value;
                              if (planId === 'manual') {
                                setNewJournalForm({
                                  ...newJournalForm,
                                  selected_plan_id: 'manual',
                                  theme: ''
                                });
                              } else if (planId) {
                                const foundPlan = savedPlans.find(p => p.id === planId);
                                if (foundPlan) {
                                  const skillsStr = (foundPlan.habilidades || [])
                                    .map(h => typeof h === 'string' ? h : h.codigo)
                                    .filter(Boolean)
                                    .join(', ');
                                  setNewJournalForm({
                                    ...newJournalForm,
                                    selected_plan_id: planId,
                                    theme: foundPlan.tema,
                                    bncc_codes: skillsStr || newJournalForm.bncc_codes
                                  });
                                }
                              } else {
                                setNewJournalForm({
                                  ...newJournalForm,
                                  selected_plan_id: '',
                                  theme: '',
                                  bncc_codes: ''
                                });
                              }
                            }}
                             className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring shadow-2xs cursor-pointer"
                          >
                            <option value="">-- Selecione o Plano de Aula Ministrado --</option>
                            {matchedPlans.length > 0 && (
                              <optgroup label={`Planos de ${selectedCls?.name || 'Turma'}`}>
                                {matchedPlans.map(p => (
                                  <option key={p.id} value={p.id}>
                                    📄 {p.tema} ({p.disciplina} • {p.habilidades?.length || 0} hab.)
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <option value="manual">Digitar outro tema livremente...</option>
                          </select>

                          {/* Campo de texto livre (quando selecionado "manual" ou se o professor quiser digitar) */}
                          {(newJournalForm.selected_plan_id === 'manual' || matchedPlans.length === 0 || !newJournalForm.selected_plan_id) && (
                            <input
                              type="text"
                              required
                              placeholder="Digite o tema da aula (Ex: Geografia do RN: Matriz Eólica)"
                              value={newJournalForm.theme}
                              onChange={e => setNewJournalForm({ ...newJournalForm, theme: e.target.value })}
                              className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring transition"
                            />
                          )}
                        </div>
                      );
                    })()}

                    <div>
                      <label className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block mb-1">O que funcionou muito bem?</label>
                      <textarea
                        rows={2}
                        required
                        placeholder="Ex: Os alunos se engajaram no debate em grupos..."
                        value={newJournalForm.what_worked}
                        onChange={e => setNewJournalForm({ ...newJournalForm, what_worked: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                      {renderDiarioAiControls('what_worked')}
                    </div>

                    <div>
                      <label className="text-xs font-bold text-amber-700 dark:text-amber-300 block mb-1">O que ajustar na próxima aula?</label>
                      <textarea
                        rows={2}
                        required
                        placeholder="Ex: Reduzir tempo da atividade 1 em 10 min..."
                        value={newJournalForm.what_to_improve}
                        onChange={e => setNewJournalForm({ ...newJournalForm, what_to_improve: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                      {renderDiarioAiControls('what_to_improve')}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Habilidades (Separadas por vírgula)</label>
                        <input
                          type="text"
                          placeholder="EF08GE20, RN-GEO-08"
                          value={newJournalForm.bncc_codes}
                          onChange={e => setNewJournalForm({ ...newJournalForm, bncc_codes: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Avaliação Geral (1 a 5)</label>
                        <select
                          value={newJournalForm.rating}
                          onChange={e => setNewJournalForm({ ...newJournalForm, rating: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="5">⭐⭐⭐⭐⭐ (Excelente)</option>
                          <option value="4">⭐⭐⭐⭐ (Muito Bom)</option>
                          <option value="3">⭐⭐⭐ (Regular)</option>
                          <option value="2">⭐⭐ (Desafiador)</option>
                          <option value="1">⭐ (Necessita Revisão)</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsNewJournalModalOpen(false)}
                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-full bg-primary hover:brightness-110 text-primary-foreground font-bold text-xs shadow-xs"
                      >
                        Salvar Reflexão
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

          </div>
  );
};
