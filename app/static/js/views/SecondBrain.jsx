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
  // Perfil do cabeçalho do relatório (escola/professor), persistido no navegador
  const [graphProfile, setGraphProfile] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem('eduplan_profile') || '{}'); } catch (_) { return {}; }
  });
  const [isReportCfgOpen, setIsReportCfgOpen] = React.useState(false);
  // Menu de contexto (botão direito) — {x, y, node|null, bgPos?}
  // node null = fundo vazio (a seleção volta ao Núcleo pelo caller com nodes[0])
  const [ctxMenu, setCtxMenu] = React.useState(null);
  const openCtxMenu = (node, clientX, clientY, bgPos) => {
    if (node) setActiveGraphNode(node);
    setCtxMenu({ x: clientX, y: clientY, node: node || null, bgPos: bgPos || null });
  };
  const saveGraphProfile = (patch) => {
    setGraphProfile((prev) => {
      const next = { ...(prev || {}), ...patch };
      try { localStorage.setItem('eduplan_profile', JSON.stringify(next)); } catch (_) {}
      return next;
    });
  };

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

  const NB_TABS = [
    { key: 'turmas', id: 'sb-tab-turmas', panel: 'sb-panel-turmas',
      icon: 'groups', label: 'Turmas', count: classesList.length },
    { key: 'diario', id: 'sb-tab-diario', panel: 'sb-panel-diario',
      icon: 'auto_stories', label: 'Diário', count: journalEntries.length },
    { key: 'cobertura', id: 'sb-tab-cobertura', panel: 'sb-panel-cobertura',
      icon: 'analytics', label: 'Cobertura BNCC', count: null }
  ];

  const KPI_LIST = [
    { label: 'Matriz Total', value: '1.739', unit: 'habilidades', foot: '1.447 Fund. • 192 Médio • 100 Inf.' },
    { label: 'BNCC Geral', value: '1.580', unit: 'habilidades', foot: '✓ Base Nacional Comum' },
    { label: 'BNCC Computação', value: '110', unit: 'habilidades', foot: '43 Pens. • 31 Cult. • 27 Mundo' },
    { label: 'Diretrizes do RN', value: '49', unit: 'SEEC/RN', foot: '49 Fund.' },
    { label: 'Mapa de Foco', value: '396', unit: 'prioritárias', foot: '✓ Instituto Reúna' }
  ];

  const onTabKeyDown = (e) => {
    const order = NB_TABS.map(t => t.key);
    const i = order.indexOf(secondBrainTab);
    let next = null;
    if (e.key === 'ArrowRight') next = order[(i + 1) % order.length];
    else if (e.key === 'ArrowLeft') next = order[(i - 1 + order.length) % order.length];
    else if (e.key === 'Home') next = order[0];
    else if (e.key === 'End') next = order[order.length - 1];
    if (!next) return;
    e.preventDefault();
    setSecondBrainTab(next);
    const el = document.getElementById(`sb-tab-${next}`);
    if (el) {
      el.focus();
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const openGraph = (cls) => {
    if (typeof document !== 'undefined') {
      openGraph._trigger = document.activeElement;
      document.body.style.overflow = 'hidden';
    }
    setSelectedGraphClass(cls);
    setActiveGraphNode(null);
    setGraphFilterType('all');
  };

  const closeGraph = () => {
    setSelectedGraphClass(null);
    setActiveGraphNode(null);
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      const t = openGraph._trigger;
      if (t && t.focus) { try { t.focus(); } catch (_) {} }
    }
  };

  const srOnlyStyle = {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0
  };

  return (
          <div key="second-brain-view" className="second-brain-view max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8 animate-fade-in">
            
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
                  className="bg-card text-card-foreground hover:bg-muted font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-2.5 rounded-full transition-all border border-border flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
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
            <div className="nb-book">
              <div
                role="tablist"
                aria-label="Seções do Caderno Pedagógico"
                className="nb-tablist"
                onKeyDown={onTabKeyDown}
              >
                {NB_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    id={t.id}
                    aria-selected={secondBrainTab === t.key}
                    aria-controls={t.panel}
                    tabIndex={secondBrainTab === t.key ? 0 : -1}
                    onClick={() => setSecondBrainTab(t.key)}
                    className="nb-tab"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined nb-tab__icon">{t.icon}</span>
                    <span className="nb-tab__label">{t.label}</span>
                    {t.count !== null && (
                      <span className="nb-tab__count" aria-label={`${t.count} registros`}>{t.count}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* ABA 1: MINHAS TURMAS */}
              {secondBrainTab === 'turmas' && (
                <div role="tabpanel" id="sb-panel-turmas" aria-labelledby="sb-tab-turmas" tabIndex={0} className="nb-panel nb-panel--turmas">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 nb-stagger">
{classesList.map((cls, i) => (
                        <article
                          key={cls.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => openGraph(cls)}
                          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openGraph(cls))}
                          className={`nb-card nb-card--capa nb-cover-${(i % 6) + 1} notebook-spiral nb-card--graph-hover`}
                          style={{ '--index': i, '--i': i }}
                          aria-label={`Caderno ${cls.name} — ${cls.subject}`}
                        >
                        <header className="nb-card__capa">
                          <p className="nb-card__capa-eyebrow">{cls.subject} • {cls.shift}</p>
                          <h3 className="nb-card__capa-title">
                            <span className="nb-title-t">{cls.name}</span>
                            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_forward</span>
                          </h3>
                        </header>
                        <div className="nb-card__body">
                          <div className="nb-paper">
                          <div className="nb-head">
                            <div className="nb-meta">
                              <div className="nb-meta-l">
                                <span className="nb-badge"><span className="nb-dot" aria-hidden="true"></span>Grafo Ativo</span>
                              </div>
                              <span className="nb-count">{cls.students_count} alunos</span>
                            </div>
                            <p className="nb-grade">{cls.grade}</p>
                          </div>

                          {cls.aee_notes && (
                            <div className="nb-block nb-dua">
                              <p className="nb-block-h">
                                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">accessibility_new</span>
                                <span>Inclusão &amp; DUA:</span>
                              </p>
                              <p className="nb-block-p">{cls.aee_notes}</p>
                            </div>
                          )}

                          {cls.pedagogical_style && (
                            <div className="nb-block nb-style">
                              <p className="nb-block-h">Abordagem Didática:</p>
                              <p className="nb-block-p">{cls.pedagogical_style}</p>
                            </div>
                          )}

                          <div className="nb-foot">
                            <span className="nb-skills">
                              <span aria-hidden="true" className="material-symbols-outlined text-[14px] ic">hub</span>
                              <span className="nb-skills-t">{cls.taught_skills ? `${cls.taught_skills.length} habilidades conectadas` : 'Sem registros'}</span>
                            </span>

                            <div className="nb-actions">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openGraph(cls);
                                }}
                                className="nb-btn nb-btn-graph"
                                title="Ver Grafo Cognitivo e Conexões Curriculares"
                              >
                                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">hub</span>
                                <span>Grafo</span>
                              </button>

                              <button
                                type="button"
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
                                className="nb-btn nb-btn-plan"
                                title="Criar Plano de Aula com IA para esta Turma"
                              >
                                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">auto_awesome</span>
                                <span>Planejar Aula</span>
                              </button>
                            </div>
                          </div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* ABA 2: DIÁRIO DE BORDO & REFLEXÕES PÓS-AULA */}
              {secondBrainTab === 'diario' && (
                <div role="tabpanel" id="sb-panel-diario" aria-labelledby="sb-tab-diario" tabIndex={0} className="nb-panel nb-panel--diario nb-stagger">
                  {journalEntries.length === 0 && (
                    <div className="nb-empty" role="status">
                      <span aria-hidden="true" className="material-symbols-outlined nb-empty-ic">auto_stories</span>
                      <p className="nb-empty-t">Nenhuma reflexão registrada</p>
                      <p className="nb-empty-p">Registre a primeira pós-aula para montar o diário de bordo.</p>
                      <button
                        type="button"
                        onClick={() => setIsNewJournalModalOpen(true)}
                        className="nb-btn nb-btn-plan"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">edit_note</span>
                        <span>Diário de Bordo</span>
                      </button>
                    </div>
                  )}

                  {journalEntries.map((j, i) => (
                    <article key={j.id} className="nb-entry" style={{ '--index': i }}>
                      <header className="nb-entry__head">
                        <span className="nb-entry__stamp">{j.class_name} / {j.date}</span>
                        <span
                          className="nb-entry__rating"
                          role="img"
                          aria-label={`Avaliação da aula: ${j.rating || 5} de 5`}
                        >
                          {Array.from({ length: j.rating || 5 }).map((_, k) => (
                            <span
                              key={k}
                              aria-hidden="true"
                              className="material-symbols-outlined material-symbols-fill nb-entry__star"
                            >star</span>
                          ))}
                        </span>
                        <h3 className="nb-entry__title">{j.theme}</h3>
                      </header>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="nb-note nb-note--good">
                          <div className="nb-note__label">
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">thumb_up</span>
                            <span>O que funcionou muito bem</span>
                          </div>
                          <p>{j.what_worked}</p>
                        </div>

                        <div className="nb-note nb-note--improve">
                          <div className="nb-note__label">
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">psychology</span>
                            <span>O que ajustar na próxima aula</span>
                          </div>
                          <p>{j.what_to_improve}</p>
                        </div>
                      </div>

                      {j.bncc_codes && j.bncc_codes.length > 0 && (
                        <div className="flex items-center gap-2 pt-2">
                          <span className="text-xs font-semibold text-slate-500">Habilidades mobilizadas:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {j.bncc_codes.map((c, idx) => (
                              <span key={idx} className="badge-code">{c}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {/* ABA 3: MAPA DE COBERTURA CURRICULAR BNCC & ESTATÍSTICAS CURRICULARES */}
              {secondBrainTab === 'cobertura' && (
                <div role="tabpanel" id="sb-panel-cobertura" aria-labelledby="sb-tab-cobertura" tabIndex={0} className="nb-panel nb-panel--cobertura space-y-6">

                  {/* PAINEL DE KPIs ESTATÍSTICOS (PANDAS DATA ENGINE) */}
                  {/* LEGENDA VIBRANTE FUNCIONAL V2 — faixas KPI por cor (Stitch 12fbc752) */}
                  <div className="nb-tape-legend" role="list" aria-label="Legenda dos indicadores de cobertura">
                    <span role="listitem"><i aria-hidden="true" data-dot="0" />Matriz Total</span>
                    <span role="listitem"><i aria-hidden="true" data-dot="1" />BNCC Geral</span>
                    <span role="listitem"><i aria-hidden="true" data-dot="2" />BNCC Computação</span>
                    <span role="listitem"><i aria-hidden="true" data-dot="3" />Diretrizes do RN</span>
                    <span role="listitem"><i aria-hidden="true" data-dot="4" />Mapa de Foco</span>
                  </div>
                  <div className="nb-tape nb-stagger">
                    {KPI_LIST.map((k, i) => (
                      <div key={k.label} className="nb-kpi" data-kpi={i} style={{ '--index': i }}>
                        <span className="nb-kpi__label">{k.label}</span>
                        <span className="nb-kpi__value">{k.value} <small>{k.unit}</small></span>
                        <span className="nb-kpi__foot">{k.foot}</span>
                      </div>
                    ))}
                  </div>

                  {/* PAINEL DE PROGRESSÃO CURRICULAR POR TURMA */}
                  <div className="space-y-6">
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

                    <div className="space-y-6 nb-stagger">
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

                        return classesList.map((cls, i) => {
                          const stats = getStatsByDimension(cls);
                          const coverN = (i % 6) + 1;

                          return (
                            <div key={cls.id} className={`nb-page nb-stagger nb-cover-${coverN}`} data-cover={coverN} data-subject={cls.subject || ''} style={{ '--index': i }}>
                              <div className="nb-page__ruler" aria-hidden="true" />
                              <div className="nb-page__body">

                                {/* CABEÇALHO DO CARD DA TURMA */}
                                <header className="nb-page__head">
                                  <span className="nb-page__title">
                                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">school</span>
                                    <span>{cls.name} ({cls.subject})</span>
                                  </span>
                                  <span className="badge-focus nb-cover-pill" data-subject={cls.subject || ''}>
                                    {cls.taught_skills?.length || 0} habilidades no total
                                  </span>
                                </header>

                                {/* AS 3 BARRAS DE CONTROLE DE PERCENTUAL CURRICULAR */}
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">

                                  {/* 1. MEDIDOR BNCC GERAL */}
                                  <div className="nb-meter" data-tone="bncc">
                                    <div className="nb-meter__head">
                                      <span>1. BNCC Geral</span>
                                      <strong>{stats.pctBncc.toFixed(1)}%</strong>
                                    </div>
                                    <div className="nb-meter__track">
                                      <div className="nb-meter__fill" style={{ '--pct': stats.pctBncc / 100 }} />
                                    </div>
                                    <div className="nb-meter__foot">
                                      <span>{stats.taughtBncc} de {stats.totalBncc} registradas</span>
                                      <span>{Math.max(0, stats.totalBncc - stats.taughtBncc)} restantes</span>
                                    </div>
                                  </div>

                                  {/* 2. MEDIDOR BNCC COMPUTAÇÃO */}
                                  <div className="nb-meter" data-tone="comp">
                                    <div className="nb-meter__head">
                                      <span>2. BNCC Computação</span>
                                      <strong>{stats.pctComp.toFixed(1)}%</strong>
                                    </div>
                                    <div className="nb-meter__track">
                                      <div className="nb-meter__fill" style={{ '--pct': stats.pctComp / 100 }} />
                                    </div>
                                    <div className="nb-meter__foot">
                                      <span>{stats.taughtComp} de {stats.totalComp} registradas</span>
                                      <span>{Math.max(0, stats.totalComp - stats.taughtComp)} restantes</span>
                                    </div>
                                  </div>

                                  {/* 3. MEDIDOR DIRETRIZES DO RN */}
                                  <div className="nb-meter" data-tone="rn">
                                    <div className="nb-meter__head">
                                      <span>3. Diretrizes do RN</span>
                                      <strong>{stats.pctRn.toFixed(1)}%</strong>
                                    </div>
                                    <div className="nb-meter__track">
                                      <div className="nb-meter__fill" style={{ '--pct': stats.pctRn / 100 }} />
                                    </div>
                                    <div className="nb-meter__foot">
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
                                      ? 'nb-chip nb-chip--rn bg-[#b45309] border-[#b45309] text-white dark:bg-[#b45309] dark:border-[#b45309] dark:text-white'
                                      : isComp
                                      ? 'nb-chip nb-chip--comp bg-[#0f766e] border-[#0f766e] text-white dark:bg-[#0f766e] dark:border-[#0f766e] dark:text-white'
                                      : 'nb-chip nb-chip--bncc bg-[#1565c0] border-[#1565c0] text-white dark:bg-[#1565c0] dark:border-[#1565c0] dark:text-white';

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
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ============================================================================ */}
            {/* MODAL IMERSIVO: REDE NEURAL BIOLÓGICA & CONEXÕES CURRICULARES DA TURMA */}
            {/* ============================================================================ */}
            {selectedGraphClass && (() => {
              const cls = selectedGraphClass;
              const defaultSkills = ["h1", "h2", "h3", "h4", "h5", "h6"];
              const secondSkill = "h3";

              const clsIdx = Math.max(0, (classesList || []).findIndex((c) => c && c.id === cls.id));
              const clsCover = `nb-cover-${(clsIdx % 6) + 1}`;
              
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
                color: '#1c9cf0',
                bgGradient: 'from-primary to-[#1c9cf0]',
                badge: `${cls.students_count || 25} ALUNOS`,
                x: 450,
                y: 280,
                radius: 48,
                floatOffset: 0
              });

              // 2. Habilidades da BNCC derivadas da turma (até 6, leque no arco superior)
              const taughtSkills = (cls.taught_skills && cls.taught_skills.length > 0)
                ? cls.taught_skills.slice(0, 6)
                : ['EF07CI08', 'EF07CI07'];
              const BNCC_TONE = '#1c9cf0';
              const bnccPos = (idx, total) => {
                if (total === 1) return { x: 450, y: 130 };
                if (total === 2) return idx === 0 ? { x: 450, y: 130 } : { x: 230, y: 280 };
                const ang = (-150 + (idx * 120) / Math.max(total - 1, 1)) * Math.PI / 180;
                return { x: Math.round(450 + 205 * Math.cos(ang)), y: Math.round(280 + 150 * Math.sin(ang)) };
              };
              const bnccMeta = (skill) => {
                if (skill === 'EF07CI08') return { line2: 'Dinâmica dos Ecossistemas', title: `${skill} - Dinâmica dos Ecossistemas`, desc: 'Avaliar como os impactos provocados por catástrofes naturais ou ações humanas alteram a dinâmica de ecossistemas e a biodiversidade.' };
                if (skill === 'EF07CI07') return { line2: 'Ecossistemas Brasileiros', title: `${skill} - Ecossistemas Brasileiros`, desc: 'Caracterizar os principais ecossistemas brasileiros quanto à paisagem, à quantidade de água, ao tipo de solo e à temperatura.' };
                return { line2: 'Habilidade Mobilizada', title: `${skill} - Habilidade Mobilizada`, desc: `Habilidade mobilizada e trabalhada no planejamento curricular da disciplina de ${cls.subject}.` };
              };

              taughtSkills.forEach((skill, si) => {
                const meta = bnccMeta(skill);
                const pos = bnccPos(si, taughtSkills.length);
                nodes.push({
                  id: `bncc-${skill}`,
                  type: 'bncc',
                  code: skill,
                  titleLines: [skill, meta.line2],
                  title: meta.title,
                  subtitle: 'Sinapse Curricular BNCC',
                  desc: meta.desc,
                  icon: 'biotech',
                  color: BNCC_TONE,
                  badge: `BNCC (${cls.subject})`,
                  x: pos.x,
                  y: pos.y,
                  radius: 34,
                  floatOffset: 0.8 + si * 0.4
                });

                edges.push({
                  id: `edge-root-bncc-${si}`,
                  source: 'root',
                  target: `bncc-${skill}`,
                  color: BNCC_TONE,
                  gradientId: si < 2 ? `grad-root-bncc${si + 1}` : 'grad-root-bncc1',
                  type: 'bncc',
                  curvature: si % 2 === 0 ? -15 : 20,
                  pulseSpeed: 1.5 + si * 0.1
                });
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
                color: '#f7b928',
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
                color: '#f7b928',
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
                color: '#00b87a',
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
                color: '#00b87a',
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
                color: '#1c9cf0',
                gradientId: 'grad-cross',
                type: 'cross',
                curvature: 28,
                pulseSpeed: 2.2
              });

              // 6. Injeta Notas e Subnotas Personalizadas da Turma
              // Paleta única do Design System (visível no papel claro e no canvas escuro)
              const NOTE_COLORS = { note: '#f59e0b', subnote: '#e0245e', concept: '#8b5cf6' };
              const classNotes = customGraphNotes.filter(n => n.classId === cls.id || (!n.classId && cls.id === 'turma-7c'));
              classNotes.forEach((note, idx) => {
                const noteColor = NOTE_COLORS[note.type] || NOTE_COLORS.note;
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
              // FILTRO DE NÓS (subgrafo conexo: aresta só aparece com ambos os fins visíveis)
              // ------------------------------------------------------------
              const isNoteType = (t) => t === 'note' || t === 'subnote' || t === 'concept';
              const filteredNodes = nodes.filter(n => {
                if (n.type === 'root') return true;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') return isNoteType(n.type);
                return n.type === graphFilterType;
              });
              const visibleIds = new Set(filteredNodes.map(n => n.id));

              const filteredEdges = edges.filter(e => {
                if (!visibleIds.has(e.source) || !visibleIds.has(e.target)) return false;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') return true; // ambos já são root+notas
                return true; // ambos visíveis => mesma família do filtro (root + tipo)
              });

              const activeNodeData = activeGraphNode || nodes[0];

              // Impressão WYSIWYG: ajusta o viewport ao conteúdo, imprime versão clara, restaura tudo
              const handlePrintGraph = () => {
                if (typeof document === 'undefined' || typeof window === 'undefined') return;
                const snap = {
                  zoom: graphZoom,
                  pan: { x: graphPanOffset.x, y: graphPanOffset.y },
                  pos: { ...graphNodePositions },
                  title: document.title
                };
                // BBox dos nós visíveis (posições efetivas com drag), com folga p/ pílulas/ícones
                let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                filteredNodes.forEach((n) => {
                  const p = graphNodePositions[n.id] || { x: n.x, y: n.y };
                  minX = Math.min(minX, p.x - 115); maxX = Math.max(maxX, p.x + 115);
                  minY = Math.min(minY, p.y - 70); maxY = Math.max(maxY, p.y + 85);
                });
                if (!isFinite(minX)) { minX = 40; minY = 40; maxX = 860; maxY = 520; }
                const w = Math.max(maxX - minX, 50), h = Math.max(maxY - minY, 50);
                const fit = Math.min(Math.max(Math.min(900 / w, 560 / h), 0.4), 2.2);
                const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
                setGraphZoom(fit);
                setGraphPanOffset({ x: 450 - cx * fit, y: 280 - cy * fit });
                // @page paisagem só durante a impressão do grafo (não afeta A4 portrait do plano)
                const prevPageStyle = document.getElementById('graph-page-style');
                if (prevPageStyle && prevPageStyle.parentNode) prevPageStyle.parentNode.removeChild(prevPageStyle);
                const pageStyle = document.createElement('style');
                pageStyle.id = 'graph-page-style';
                pageStyle.textContent = '@page{size:A4 landscape;margin:8mm}';
                document.head.appendChild(pageStyle);
                document.body.classList.add('graph-printing');
                // body overflow inline do openGraph precisa sair p/ paginar (restaurado no cleanup)
                const prevBodyOverflow = document.body.style.overflow;
                document.body.style.overflow = '';
                try { document.title = `grafo-${(cls && cls.id) || 'turma'}`; } catch (_) {}
                showNotification('Preparando impressão do grafo…');
                let cleaned = false;
                const cleanup = () => {
                  if (cleaned) return;
                  cleaned = true;
                  setGraphZoom(snap.zoom);
                  setGraphPanOffset(snap.pan);
                  setGraphNodePositions(snap.pos);
                  document.body.classList.remove('graph-printing');
                  document.body.style.overflow = prevBodyOverflow;
                  const s = document.getElementById('graph-page-style');
                  if (s && s.parentNode) s.parentNode.removeChild(s);
                  try { document.title = snap.title; } catch (_) {}
                  window.removeEventListener('afterprint', cleanup);
                  if (mq && mq.removeEventListener) { try { mq.removeEventListener('change', onMqChange); } catch (_) {} }
                };
                // afterprint (diálogo fechado/impresso) + matchMedia (não depende do evento)
                window.addEventListener('afterprint', cleanup);
                const mq = (window.matchMedia) ? window.matchMedia('print') : null;
                const onMqChange = (e) => { if (!e.matches) cleanup(); };
                if (mq && mq.addEventListener) { try { mq.addEventListener('change', onMqChange); } catch (_) {} }
                // Aguarda o React commitar zoom/pan e pintar (rAF duplo) antes do diálogo
                const openDialog = () => {
                  try { window.print(); } catch (_) { cleanup(); }
                };
                if (window.requestAnimationFrame) {
                  window.requestAnimationFrame(() => window.requestAnimationFrame(() => setTimeout(openDialog, 150)));
                } else {
                  setTimeout(openDialog, 400);
                }
              };

              // ---- Ações do menu de contexto (botão direito), parametrizadas pelo nó clicado ----
              const planWithNode = (n) => {
                const target = n || nodes[0];
                const skillFocus = target.type === 'bncc' ? [target.code] : (cls.taught_skills || []);
                setNovoPlanoForm({
                  ...novoPlanoForm,
                  serie: cls.grade,
                  disciplina: cls.subject,
                  skill_codes: skillFocus,
                  classroom_description: `Turma: ${cls.name} (${cls.students_count} alunos, turno ${cls.shift}). Requisitos DUA: ${cls.aee_notes || ''} | Foco Sináptico: ${target.title}`
                });
                setCtxMenu(null);
                closeGraph();
                setCurrentView('novo_plano');
              };
              const journalWithNode = (n) => {
                const target = n || nodes[0];
                setSelectedClassForJournal(cls);
                setNewJournalForm({
                  ...newJournalForm,
                  class_id: cls.id,
                  theme: `Aula sobre ${target.title}`,
                  bncc_codes: target.type === 'bncc' ? target.code : (cls.taught_skills || []).join(', ')
                });
                setCtxMenu(null);
                closeGraph();
                setIsNewJournalModalOpen(true);
              };
              const addNoteAt = (parentId, pos) => {
                setNewNoteForm({
                  type: 'note', title: '', desc: '', parentId: parentId || 'root',
                  x: pos && isFinite(pos.x) ? pos.x : undefined,
                  y: pos && isFinite(pos.y) ? pos.y : undefined
                });
                setCtxMenu(null);
                setIsAddNoteModalOpen(true);
              };
              const deleteNodeNote = (n) => {
                if (!n || !n.isCustomNote) return;
                setCustomGraphNotes((prev) => prev.filter((x) => x.id !== n.id));
                if (activeGraphNode && activeGraphNode.id === n.id) setActiveGraphNode(null);
                setCtxMenu(null);
                showNotification('Nota removida do grafo.');
              };
              const filterByNodeType = (n) => {
                if (!n) return;
                const t = (n.type === 'note' || n.type === 'subnote' || n.type === 'concept') ? 'notes' : n.type;
                setGraphFilterType(t === 'root' ? 'all' : t);
                setCtxMenu(null);
              };
              const copyNodeText = (n) => {
                if (!n) return;
                const txt = n.code ? `${n.code} — ${n.title}` : n.title;
                try {
                  if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(txt).then(
                      () => showNotification('Copiado: ' + txt),
                      () => showNotification(txt)
                    );
                  } else { showNotification(txt); }
                } catch (_) { showNotification(txt); }
                setCtxMenu(null);
              };
              // Itens do menu conforme o alvo (nó ou fundo vazio)
              const ctxMenuItems = () => {
                const m = ctxMenu;
                if (!m) return { title: '', items: [] };
                if (!m.node) {
                  return {
                    title: 'Fundo do grafo',
                    items: [
                      { icon: 'add_circle', label: 'Adicionar Nota aqui', onSelect: () => addNoteAt('root', m.bgPos) },
                      { separator: true },
                      { icon: 'hub', label: 'Ver tudo', onSelect: () => { setGraphFilterType('all'); setCtxMenu(null); } },
                      { icon: 'center_focus_strong', label: 'Centralizar visão', onSelect: () => { setGraphZoom(1.0); setGraphPanOffset({ x: 0, y: 0 }); setCtxMenu(null); } },
                      { icon: 'picture_as_pdf', label: 'Exportar PDF', onSelect: () => { setCtxMenu(null); showNotification('Use o botão PDF na toolbar para exportar.'); } }
                    ]
                  };
                }
                const n = m.node;
                const items = [
                  { icon: 'visibility', label: 'Ver detalhes', onSelect: () => { setActiveGraphNode(n); setCtxMenu(null); } },
                  { separator: true },
                  { icon: 'auto_awesome', label: 'Planejar Aula com este Foco', onSelect: () => planWithNode(n) },
                  { icon: 'edit_note', label: 'Registrar Diário de Bordo', onSelect: () => journalWithNode(n) },
                  { separator: true },
                  { icon: 'add_circle', label: 'Adicionar Nota vinculada', onSelect: () => addNoteAt(n.id, null) }
                ];
                if (n.isCustomNote) {
                  items.push({ icon: 'delete', label: 'Excluir nota', danger: true, onSelect: () => deleteNodeNote(n) });
                }
                items.push(
                  { icon: 'filter_alt', label: 'Filtrar por este tipo', onSelect: () => filterByNodeType(n) },
                  { icon: 'content_copy', label: 'Copiar código/título', onSelect: () => copyNodeText(n) }
                );
                return { title: ((n.titleLines && n.titleLines[0]) || n.title || 'Nó'), items };
              };

              return (
                <div
                  id="nb-graph-print"
                  className="nb-graph-overlay fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in select-none"
                  onKeyDown={(e) => { if (e.key === 'Escape') closeGraph(); }}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="nb-graph-title"
                    tabIndex={-1}
                    ref={(el) => { if (el) el.focus(); }}
                    className={`nb-graph-modal notebook-spiral ${clsCover} rounded-2xl max-w-6xl w-full h-[92vh] max-h-[880px] shadow-2xl flex flex-col overflow-hidden relative`}
                  >
                    
                    {/* Título compacto só da impressão (versão clara do papel) */}
                    <div className="graph-print-title" aria-hidden="true">
                      <h2>{cls.name} — Grafo Cognitivo da Turma</h2>
                      <p>{cls.subject || 'Turma'} • {cls.grade || ''} • {filteredNodes.length} nós visíveis • {new Date().toLocaleDateString('pt-BR')}</p>
                    </div>

                    {/* ============================================================ */}
                    {/* TOP HEADER: TURMA & FILTROS POR PÍLULAS (fora da impressão) */}
                    {/* ============================================================ */}
                    <div className={`no-print nb-modal__cover nb-graph-cover ${clsCover} flex-col sm:flex-row justify-between gap-4 shrink-0 border-b border-white/10`}>
                      <div className="relative z-10 flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-white relative">
                          <span aria-hidden="true" className="material-symbols-outlined text-[24px] text-white">psychology</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-xs font-bold text-white/85 uppercase tracking-wider">
                              REDE NEURAL DE APRENDIZAGEM •
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white text-xs font-semibold border border-white/15">
                              {cls.subject} • {cls.shift}
                            </span>
                          </div>
                          <h2 id="nb-graph-title" className="font-extrabold text-xl sm:text-2xl text-white tracking-tight">
                            {cls.name}
                          </h2>
                        </div>
                      </div>

                      {/* Filtros em Pílulas & Botão Fechar (Direita) */}
                      <div className="relative z-10 flex items-center gap-2 flex-wrap">
                        <div role="tablist" aria-label="Filtrar nós do grafo" className="bg-slate-900/80 p-1 rounded-full border border-white/15 flex items-center gap-1 shadow-inner overflow-x-auto max-w-full">
                          <button
                            onClick={() => setGraphFilterType('all')}
                            role="tab"
                            aria-selected={graphFilterType === 'all'}
                            aria-label={`Mostrar todos os nós, ${nodes.length} itens`}
                            className={`nb-graph-filter px-3 py-2 min-h-[36px] rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              graphFilterType === 'all' ? 'bg-primary text-primary-foreground shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">hub</span>
                            <span>Todos ({nodes.length})</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('bncc')}
                            role="tab"
                            aria-selected={graphFilterType === 'bncc'}
                            aria-label={`Filtrar por BNCC, ${nodes.filter((n) => n.type === 'bncc').length} itens`}
                            className={`nb-graph-filter px-2.5 py-2 min-h-[36px] rounded-full text-xs font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              graphFilterType === 'bncc' ? 'bg-sky-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-sky-400"></span>
                            <span>BNCC ({nodes.filter((n) => n.type === 'bncc').length})</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('dua')}
                            role="tab"
                            aria-selected={graphFilterType === 'dua'}
                            aria-label={`Filtrar por DUA, ${nodes.filter((n) => n.type === 'dua').length} itens`}
                            className={`nb-graph-filter px-2.5 py-2 min-h-[36px] rounded-full text-xs font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              graphFilterType === 'dua' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-emerald-400"></span>
                            <span>DUA ({nodes.filter((n) => n.type === 'dua').length})</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('methodology')}
                            role="tab"
                            aria-selected={graphFilterType === 'methodology'}
                            aria-label={`Filtrar por métodos, ${nodes.filter((n) => n.type === 'methodology').length} itens`}
                            className={`nb-graph-filter px-2.5 py-2 min-h-[36px] rounded-full text-xs font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              graphFilterType === 'methodology' ? 'bg-amber-600 text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-amber-400"></span>
                            <span>Métodos ({nodes.filter((n) => n.type === 'methodology').length})</span>
                          </button>
                          <button
                            onClick={() => setGraphFilterType('notes')}
                            role="tab"
                            aria-selected={graphFilterType === 'notes'}
                            aria-label={`Filtrar por notas, ${classNotes.length} itens`}
                            className={`nb-graph-filter px-2.5 py-2 min-h-[36px] rounded-full text-xs font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              graphFilterType === 'notes' ? 'bg-[#e0245e] text-white shadow-md' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-pink-400"></span>
                            <span>Notas ({classNotes.length})</span>
                          </button>
                        </div>

                        {/* Botão Fechar Redondo */}
                        <button
                          onClick={closeGraph}
                          className="nb-modal__close"
                          title="Fechar"
                          aria-label="Fechar grafo"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">close</span>
                        </button>
                      </div>
                    </div>

                    {/* ============================================================ */}
                    {/* CORPO: CANVAS ESPACIAL COM FÍSICA & MOVIMENTAÇÃO + PAINEL LATERAL */}
                    {/* ============================================================ */}
                    <div className="nb-graph-body flex-1 flex flex-col lg:flex-row overflow-hidden relative">
                      
                      {/* CANVAS DA REDE NEURAL (ILHA ESCURA DE FOCO + SHELL CLARO) */}
                      <div 
                        className={`nb-graph-canvas flex-1 bg-[#0b1120] relative overflow-hidden flex items-center justify-center p-2 ${
                          graphDraggingNodeId ? 'cursor-grabbing' : (isPanningGraph ? 'cursor-grabbing' : 'cursor-crosshair')
                        }`}
                        style={{ touchAction: 'none' }}
                        onMouseDown={(e) => {
                          // Botão direito abre o menu de contexto, não inicia pan.
                          // Só inicia pan se o clique foi no fundo (não em um nó — nós dão stopPropagation)
                          if (e.button === 2) return;
                          if (ctxMenu) setCtxMenu(null);
                          setIsPanningGraph(true);
                          setPanStartCoords({ x: e.clientX, y: e.clientY });
                        }}
                        onContextMenu={(e) => {
                          // Fundo vazio: menu próprio + posição convertida p/ viewBox
                          if (e.target && e.target.closest && e.target.closest('g[role="button"]')) return;
                          e.preventDefault();
                          setActiveGraphNode(nodes[0]);
                          let bgPos = null;
                          try {
                            const svgElem = e.currentTarget.querySelector('svg');
                            if (svgElem) {
                              const r = svgElem.getBoundingClientRect();
                              const rawX = (e.clientX - r.left) / (r.width / 900);
                              const rawY = (e.clientY - r.top) / (r.height / 560);
                              bgPos = {
                                x: Math.min(Math.max(Math.round((rawX - graphPanOffset.x) / graphZoom), 40), 860),
                                y: Math.min(Math.max(Math.round((rawY - graphPanOffset.y) / graphZoom), 40), 520)
                              };
                            }
                          } catch (_) { bgPos = null; }
                          openCtxMenu(null, e.clientX, e.clientY, bgPos);
                        }}
                        onMouseMove={(e) => {
                          // 1. Drag do Nó Selecionado (conversão viewBox correta)
                          if (graphDraggingNodeId) {
                            const svgElem = e.currentTarget.querySelector('svg');
                            if (svgElem) {
                              const svgRect = svgElem.getBoundingClientRect();
                              const scaleX = svgRect.width / 900;
                              const scaleY = svgRect.height / 560;
                              const rawX = (e.clientX - svgRect.left) / scaleX;
                              const rawY = (e.clientY - svgRect.top) / scaleY;
                              // Inverso de translate(pan) scale(zoom) com origem 0,0
                              const adjustedX = Math.round((rawX - graphPanOffset.x) / graphZoom);
                              const adjustedY = Math.round((rawY - graphPanOffset.y) / graphZoom);
                              
                              setGraphNodePositions(prev => ({
                                ...prev,
                                [graphDraggingNodeId]: {
                                  x: Math.min(Math.max(adjustedX, 40), 860),
                                  y: Math.min(Math.max(adjustedY, 40), 520)
                                }
                              }));
                            }
                            return;
                          }

                          // 2. Pan do Canvas (convertido para unidades viewBox)
                          if (isPanningGraph) {
                            const svgElem = e.currentTarget.querySelector('svg');
                            const scaleX = svgElem ? (svgElem.getBoundingClientRect().width / 900) : 1;
                            const scaleY = svgElem ? (svgElem.getBoundingClientRect().height / 560) : 1;
                            const dx = (e.clientX - panStartCoords.x) / scaleX;
                            const dy = (e.clientY - panStartCoords.y) / scaleY;
                            setGraphPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
                            setPanStartCoords({ x: e.clientX, y: e.clientY });
                            return;
                          }
                        }}
                        onMouseUp={(e) => {
                          // Clique no fundo vazio (sem arrasto) volta a seleção ao Núcleo.
                          // Press iniciado em nó tem stopPropagation no mousedown (graphDraggingNodeId setado) => ignora.
                          if (!graphDraggingNodeId && panStartCoords) {
                            const moved = Math.hypot(e.clientX - panStartCoords.x, e.clientY - panStartCoords.y);
                            if (moved < 5 && nodes[0]) setActiveGraphNode(nodes[0]);
                          }
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                        onMouseLeave={() => {
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                        onWheel={(e) => {
                          // Sem preventDefault: handler React é passivo no Chrome; overlay fixed já bloqueia scroll da página
                          const delta = e.deltaY < 0 ? 0.1 : -0.1;
                          setGraphZoom(prev => Math.min(Math.max(prev + delta, 0.4), 2.2));
                        }}
                        onTouchStart={(e) => {
                          if (e.touches.length === 1) {
                            setIsPanningGraph(true);
                            setPanStartCoords({ x: e.touches[0].clientX, y: e.touches[0].clientY });
                          }
                        }}
                        onTouchMove={(e) => {
                          if (e.touches.length === 1 && isPanningGraph && !graphDraggingNodeId) {
                            const svgElem = e.currentTarget.querySelector('svg');
                            const scaleX = svgElem ? (svgElem.getBoundingClientRect().width / 900) : 1;
                            const scaleY = svgElem ? (svgElem.getBoundingClientRect().height / 560) : 1;
                            const dx = (e.touches[0].clientX - panStartCoords.x) / scaleX;
                            const dy = (e.touches[0].clientY - panStartCoords.y) / scaleY;
                            setGraphPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
                            setPanStartCoords({ x: e.touches[0].clientX, y: e.touches[0].clientY });
                          }
                        }}
                        onTouchEnd={(e) => {
                          // Tap no fundo vazio (sem arrasto) volta a seleção ao Núcleo
                          try {
                            const t = e.changedTouches && e.changedTouches[0];
                            if (t && !graphDraggingNodeId && panStartCoords && nodes[0]) {
                              const moved = Math.hypot(t.clientX - panStartCoords.x, t.clientY - panStartCoords.y);
                              if (moved < 8) setActiveGraphNode(nodes[0]);
                            }
                          } catch (err) { /* mantém seleção atual */ }
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                      >
                        
                        {/* SVG Canvas: fundo estático + viewport interno com pan/zoom */}
                        <svg
                          viewBox="0 0 900 560"
                          className="w-full h-full max-h-[630px] select-none"
                        >
                          <defs>
                            {/* Grade pontilhada sutil sobre canvas escuro */}
                            <pattern id="modern-dot-grid" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
                              <circle cx="14" cy="14" r="1.1" fill="#38bdf8" fillOpacity="0.14" />
                            </pattern>

                            <filter id="soft-glow" x="-20%" y="-20%" width="140%" height="140%">
                              <feGaussianBlur stdDeviation="2.5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>

                            {/* Gradientes Lineares Dinâmicos dos Axônios */}
                            <linearGradient id="grad-root-bncc1" x1="0%" y1="100%" x2="0%" y2="0%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#1c9cf0" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-bncc2" x1="100%" y1="50%" x2="0%" y2="50%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#1c9cf0" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-maker" x1="0%" y1="50%" x2="100%" y2="50%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#f7b928" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-dua" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#00b87a" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-cross" x1="50%" y1="0%" x2="50%" y2="100%">
                              <stop offset="0%" stopColor="#f7b928" stopOpacity="0.85" />
                              <stop offset="100%" stopColor="#00b87a" stopOpacity="0.95" />
                            </linearGradient>
                          </defs>

                          {/* Fundo canvas escuro (ilha de foco) + grade + margem */}
                          <rect width="100%" height="100%" fill="#0b1120" rx="12" className="graph-bg-base pointer-events-none" />
                          <rect width="100%" height="100%" fill="url(#modern-dot-grid)" className="graph-bg-grid pointer-events-none" />
                          <line x1="47" y1="0" x2="47" y2="560" stroke="rgba(56, 189, 248, 0.25)" strokeWidth="1" className="graph-bg-margin pointer-events-none" />

                          {/* Viewport pan/zoom: só nós e arestas transformam, fundo fica fixo */}
                          <g
                            className="graph-viewport"
                            transform={`translate(${graphPanOffset.x}, ${graphPanOffset.y}) scale(${graphZoom})`}
                          >
                          {/* 1. Conexões em traço único (minimalista) */}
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

                              const strokeColor = edge.gradientId ? `url(#${edge.gradientId})` : edge.color;

                              return (
                                <g key={edge.id} className="axon-branch">
                                  <path
                                    id={`axon-${edge.id}`}
                                    d={pathD}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeOpacity={isHighlighted ? 0.95 : 0.7}
                                    strokeWidth={isHighlighted ? 3 : 2}
                                    strokeDasharray={edge.type === 'cross' ? '6 4' : undefined}
                                    strokeLinecap="round"
                                    className={isHighlighted ? 'syn-edge-active' : undefined}
                                    style={isHighlighted ? { color: edge.color } : undefined}
                                  />
                                  {/* Pulso sináptico (SMIL): dot viaja pelo path. */}
                                  <circle
                                    className="syn-dot"
                                    r={edge.type === 'cross' ? 3.5 : 4.5}
                                    fill="#ffffff"
                                    stroke={edge.color}
                                    strokeWidth="2"
                                    style={{ color: edge.color }}
                                  >
                                    <animateMotion
                                      dur={`${((edge.pulseSpeed || 1.8) * 0.8).toFixed(2)}s`}
                                      repeatCount="indefinite"
                                    >
                                      <mpath href={`#axon-${edge.id}`} />
                                    </animateMotion>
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
                                    if (e.button === 2) return; // botão direito abre menu, não arrasta
                                    e.stopPropagation();
                                    if (ctxMenu) setCtxMenu(null);
                                    setGraphDraggingNodeId(n.id);
                                    setActiveGraphNode(n);
                                  }}
                                  onClick={(e) => { e.stopPropagation(); setActiveGraphNode(n); }}
                                  onContextMenu={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    openCtxMenu(n, e.clientX, e.clientY, null);
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  aria-haspopup="menu"
                                  aria-label={`${n.title} — ${n.subtitle || n.badge || n.type}`}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      setActiveGraphNode(n);
                                    }
                                  }}
                                  className="cursor-grab active:cursor-grabbing group"
                                >
                                  <title>{n.title}</title>
                                  {isSelected && (
                                    <circle
                                      className="syn-halo"
                                      r={n.radius + 7}
                                      fill="none"
                                      stroke={n.color}
                                      strokeWidth="3"
                                    />
                                  )}

                                  <g className="syn-float" style={{ animationDelay: `${n.floatOffset || 0}s` }}>
                                  {/* Membrana do Nó (ficha clara) */}
                                  <circle
                                    r={n.radius}
                                    fill="#ffffff"
                                    stroke={n.color}
                                    strokeWidth={isSelected || isDragging ? 3 : 2}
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
                                    {/* Card de Fundo Claro */}
                                    <rect
                                      x="-85"
                                      y="0"
                                      width="170"
                                      height={lines.length > 1 ? 40 : 28}
                                      rx="12"
                                      fill="#ffffff"
                                      stroke={n.color}
                                      strokeWidth={isSelected ? '1.6' : '0.9'}
                                      strokeOpacity={isSelected ? 0.95 : 0.45}
                                    />
                                    {/* Linha 1 do Texto */}
                                    <text
                                      x="0"
                                      y="15"
                                      textAnchor="middle"
                                      className="text-[11.5px] font-bold select-none fill-[#0f1419]"
                                    >
                                      {lines[0]}
                                    </text>
                                    {/* Linha 2 do Texto (Se existir) */}
                                    {lines[1] && (
                                      <text
                                        x="0"
                                        y="29"
                                        textAnchor="middle"
                                        className="text-[9.5px] font-sans font-medium select-none fill-[#475569]"
                                      >
                                        {lines[1]}
                                      </text>
                                    )}
                                  </g>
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
                                  if (e.button === 2) return; // botão direito abre menu, não arrasta
                                  e.stopPropagation();
                                  if (ctxMenu) setCtxMenu(null);
                                  setGraphDraggingNodeId(nodes[0].id);
                                  setActiveGraphNode(nodes[0]);
                                }}
                                onClick={(e) => { e.stopPropagation(); setActiveGraphNode(nodes[0]); }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  openCtxMenu(nodes[0], e.clientX, e.clientY, null);
                                }}
                                role="button"
                                tabIndex={0}
                                aria-haspopup="menu"
                                aria-label={`${nodes[0].title} — núcleo da turma`}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setActiveGraphNode(nodes[0]);
                                  }
                                }}
                                className="cursor-grab active:cursor-grabbing group"
                              >
                                <title>{nodes[0].title}</title>
                                {/* Halo de seleção (só quando o Núcleo está ativo) */}
                                {isSelected && (
                                  <circle
                                    className="syn-halo"
                                    r={nodes[0].radius + 7}
                                    fill="none"
                                    stroke="#1565c0"
                                    strokeWidth="3"
                                  />
                                )}

                                {/* Corpo do Núcleo: SEMPRE renderizado (pisca nunca some) */}
                                <circle
                                  r={nodes[0].radius}
                                  fill="#ffffff"
                                  stroke="#1565c0"
                                  strokeWidth={isSelected || isDraggingRoot ? 3.2 : 2.4}
                                  className="transition-all duration-200 group-hover:scale-105 syn-float"
                                />

                                {/* Ícone Cérebro */}

                                {/* Ícone Cérebro */}
                                <text
                                  textAnchor="middle"
                                  dy="-10"
                                  className="font-['Material_Symbols_Outlined'] text-[24px] select-none pointer-events-none"
                                  fill="#1565c0"
                                >
                                  psychology
                                </text>

                                {/* Texto: Linha 1 (Grade/Série) */}
                                <text
                                  textAnchor="middle"
                                  dy="11"
                                  className="text-[11.5px] font-extrabold select-none pointer-events-none tracking-tight"
                                  fill="#0f1419"
                                >
                                  {nodes[0].gradeText}
                                </text>
                                
                                {/* Texto: Linha 2 (Disciplina) */}
                                <text
                                  textAnchor="middle"
                                  dy="24"
                                  className="text-[9.5px] font-bold select-none pointer-events-none uppercase tracking-wider"
                                  fill="#1565c0"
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
                                    fill="#ffffff"
                                    stroke="#1565c0"
                                    strokeWidth="1.4"
                                    strokeOpacity="0.75"
                                  />
                                  <text
                                    x="0"
                                    y="15"
                                    textAnchor="middle"
                                    className="text-[11.5px] font-bold"
                                    fill="#0f1419"
                                  >
                                    {nodes[0].title}
                                  </text>
                                  <text
                                    x="0"
                                    y="29"
                                    textAnchor="middle"
                                    className="text-[9.5px] font-mono font-medium"
                                    fill="#475569"
                                  >
                                    {nodes[0].studentsText} • {cls.shift}
                                  </text>
                                </g>
                              </g>
                            );
                          })()}
                          </g>{/* /graph-viewport */}
                        </svg>

                        {/* Empty state: filtro sem nós (fora da impressão) */}
                        {filteredNodes.length <= 1 && (
                          <div className="no-print absolute inset-0 flex items-center justify-center pointer-events-none p-6">
                            <div className="pointer-events-auto max-w-xs text-center bg-slate-900/90 border border-white/10 rounded-2xl px-5 py-4 shadow-xl">
                              <p className="text-sm font-bold text-white">Nada por aqui neste filtro</p>
                              <p className="text-xs text-slate-400 mt-1">Adicione uma nota ou troque para Todos para ver a rede completa.</p>
                              <div className="mt-3 flex items-center justify-center gap-2">
                                <button
                                  onClick={() => setGraphFilterType('all')}
                                  className="px-3 py-2 min-h-[36px] rounded-full bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
                                >
                                  Ver tudo
                                </button>
                                <button
                                  onClick={() => setIsAddNoteModalOpen(true)}
                                  className="px-3 py-2 min-h-[36px] rounded-full border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                                >
                                  + Nota
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Hint pan/zoom + minimap (fora da impressão) */}
                        <div className="no-print absolute top-3 right-3 pointer-events-none">
                          <span className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-white/10 text-slate-400 text-[11px] font-medium">
                            Arraste para navegar • Scroll para zoom
                          </span>
                        </div>

                        {/* Toolbar: Centralizar + Imprimir + Exportar SVG (fora da impressão) */}
                        <div className="no-print absolute top-3 left-3 flex items-center gap-1.5 z-20">
                          <button
                            onClick={() => { setGraphZoom(1.0); setGraphPanOffset({ x: 0, y: 0 }); }}
                            className="px-2.5 h-8 rounded-full bg-slate-900/90 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer transition hover:bg-slate-800 flex items-center gap-1"
                            title="Centralizar visão"
                            aria-label="Centralizar visão"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">center_focus_strong</span>
                            <span>Centralizar</span>
                          </button>
                          <button
                            onClick={async (e) => {
                              const svg = e.currentTarget.closest('.nb-graph-canvas').querySelector('svg');
                              if (!svg) return;

                              // Calcula fit idêntico ao botão PDF (viewport exato dos nós visíveis)
                              let fMinX = Infinity, fMinY = Infinity, fMaxX = -Infinity, fMaxY = -Infinity;
                              filteredNodes.forEach((n) => {
                                const p = graphNodePositions[n.id] || { x: n.x, y: n.y };
                                fMinX = Math.min(fMinX, p.x - 115); fMaxX = Math.max(fMaxX, p.x + 115);
                                fMinY = Math.min(fMinY, p.y - 70);  fMaxY = Math.max(fMaxY, p.y + 85);
                              });
                              if (!isFinite(fMinX)) { fMinX = 40; fMinY = 40; fMaxX = 860; fMaxY = 520; }
                              const fW = Math.max(fMaxX - fMinX, 50), fH = Math.max(fMaxY - fMinY, 50);
                              const fFit = Math.min(Math.max(Math.min(900 / fW, 560 / fH), 0.4), 2.2);
                              const fCx = (fMinX + fMaxX) / 2, fCy = (fMinY + fMaxY) / 2;
                              const fit = { zoom: fFit, panX: 450 - fCx * fFit, panY: 280 - fCy * fFit };

                              if (window._exportGraphSvg) {
                                try {
                                  const svgString = await window._exportGraphSvg(svg, fit);
                                  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  const clean = String(cls.id || 'turma').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase();
                                  const today = new Date().toISOString().slice(0, 10);
                                  a.download = `grafo-${clean}-${today}.svg`;
                                  a.click();
                                  setTimeout(() => URL.revokeObjectURL(url), 2000);
                                  showNotification('SVG do grafo exportado com sucesso!');
                                } catch (err) {
                                  console.error('Erro ao exportar SVG:', err);
                                  showNotification('Falha ao exportar SVG.');
                                }
                              } else {
                                showNotification('Função de exportação SVG não disponível.');
                              }
                            }}
                            className="px-2.5 h-8 rounded-full bg-slate-900/90 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer transition hover:bg-slate-800 flex items-center gap-1"
                            title="Exportar grafo como SVG (vetorial, fidelidade 1:1)"
                            aria-label="Exportar grafo como SVG"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">download</span>
                            <span>SVG</span>
                          </button>
                          <button
                            onClick={handlePrintGraph}
                            className="px-2.5 h-8 rounded-full bg-slate-900/90 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer transition hover:bg-slate-800 flex items-center gap-1"
                            title="Imprimir grafo como aparece na tela"
                            aria-label="Imprimir grafo"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">print</span>
                            <span>Imprimir</span>
                          </button>
                          <button
                            onClick={() => {
                              // Fit bbox dos nós visíveis (mesma matemática do handlePrintGraph)
                              let fMinX = Infinity, fMinY = Infinity, fMaxX = -Infinity, fMaxY = -Infinity;
                              filteredNodes.forEach((n) => {
                                const p = graphNodePositions[n.id] || { x: n.x, y: n.y };
                                fMinX = Math.min(fMinX, p.x - 115); fMaxX = Math.max(fMaxX, p.x + 115);
                                fMinY = Math.min(fMinY, p.y - 70); fMaxY = Math.max(fMaxY, p.y + 85);
                              });
                              if (!isFinite(fMinX)) { fMinX = 40; fMinY = 40; fMaxX = 860; fMaxY = 520; }
                              const fW = Math.max(fMaxX - fMinX, 50), fH = Math.max(fMaxY - fMinY, 50);
                              const fFit = Math.min(Math.max(Math.min(900 / fW, 560 / fH), 0.4), 2.2);
                              const fCx = (fMinX + fMaxX) / 2, fCy = (fMinY + fMaxY) / 2;
                              const svg = document.querySelector('#nb-graph-print .nb-graph-canvas svg');
                              if (window.exportGraphToPDF) {
                                window.exportGraphToPDF({
                                  svgEl: svg,
                                  meta: {
                                    clsId: cls.id, clsName: cls.name, subject: cls.subject, grade: cls.grade,
                                    nodesCount: filteredNodes.length,
                                    fit: { zoom: fFit, panX: 450 - fCx * fFit, panY: 280 - fCy * fFit }
                                  }
                                });
                              } else { showNotification('Biblioteca de PDF ainda carregando, tente de novo.'); }
                            }}
                            className="px-2.5 h-8 rounded-full bg-slate-900/90 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer transition hover:bg-slate-800 flex items-center gap-1"
                            title="Exportar grafo como PDF (A4 paisagem)"
                            aria-label="Exportar grafo como PDF"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">picture_as_pdf</span>
                            <span>PDF</span>
                          </button>
                          <button
                            onClick={() => setIsReportCfgOpen((v) => !v)}
                            className="px-2.5 h-8 rounded-full bg-slate-900/90 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer transition hover:bg-slate-800 flex items-center gap-1"
                            title="Relatório A4 profissional do grafo"
                            aria-label="Configurar relatório A4"
                            aria-expanded={isReportCfgOpen}
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">description</span>
                            <span>Relatório</span>
                          </button>
                        </div>

                        {/* Config do relatório: escola/professor + gerar (fora da impressão) */}
                        {isReportCfgOpen && (
                          <div className="no-print absolute top-12 left-3 z-30 w-72 bg-slate-900 border border-white/10 rounded-2xl p-4 shadow-2xl space-y-3">
                            <p className="text-xs font-bold text-white">Cabeçalho do relatório A4</p>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-400">Escola / Instituição</label>
                              <input
                                type="text"
                                value={graphProfile.school || ''}
                                onChange={(e) => saveGraphProfile({ school: e.target.value })}
                                placeholder="Ex: E. M. Paulo Freire"
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-400">Professor(a)</label>
                              <input
                                type="text"
                                value={graphProfile.teacher || ''}
                                onChange={(e) => saveGraphProfile({ teacher: e.target.value })}
                                placeholder="Ex: Maria Silva"
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none"
                              />
                            </div>
                            <button
                              onClick={() => {
                                setIsReportCfgOpen(false);
                                let fMinX = Infinity, fMinY = Infinity, fMaxX = -Infinity, fMaxY = -Infinity;
                                filteredNodes.forEach((n) => {
                                  const p = graphNodePositions[n.id] || { x: n.x, y: n.y };
                                  fMinX = Math.min(fMinX, p.x - 115); fMaxX = Math.max(fMaxX, p.x + 115);
                                  fMinY = Math.min(fMinY, p.y - 70); fMaxY = Math.max(fMaxY, p.y + 85);
                                });
                                if (!isFinite(fMinX)) { fMinX = 40; fMinY = 40; fMaxX = 860; fMaxY = 520; }
                                const fW = Math.max(fMaxX - fMinX, 50), fH = Math.max(fMaxY - fMinY, 50);
                                const fFit = Math.min(Math.max(Math.min(900 / fW, 560 / fH), 0.4), 2.2);
                                const fCx = (fMinX + fMaxX) / 2, fCy = (fMinY + fMaxY) / 2;
                                const labelOf = (n) => (n && ((n.titleLines && n.titleLines[0]) || n.title)) || '';
                                const byId = (id) => nodes.find((x) => x.id === id);
                                const FILTER_LABELS = { all: 'Todos', bncc: 'BNCC', dua: 'DUA/Inclusão', methodology: 'Metodologias', notes: 'Notas e Insights' };
                                const svg = document.querySelector('#nb-graph-print .nb-graph-canvas svg');
                                if (window.exportGraphReportToPDF) {
                                  window.exportGraphReportToPDF({
                                    svgEl: svg,
                                    report: {
                                      cls: {
                                        id: cls.id, name: cls.name, subject: cls.subject, grade: cls.grade,
                                        shift: cls.shift, students: `${cls.students_count || 25} estudantes`,
                                        skills: taughtSkills
                                      },
                                      profile: graphProfile,
                                      filterLabel: `${FILTER_LABELS[graphFilterType] || 'Todos'} (${filteredNodes.length} nós)`,
                                      counts: {
                                        total: filteredNodes.length,
                                        bncc: filteredNodes.filter((n) => n.type === 'bncc').length,
                                        dua: filteredNodes.filter((n) => n.type === 'dua').length,
                                        methodology: filteredNodes.filter((n) => n.type === 'methodology').length,
                                        notes: classNotes.length
                                      },
                                      nodes: filteredNodes.map((n) => ({
                                        code: n.code || (n.id && n.id.indexOf('bncc-') === 0 ? n.id.slice(5) : ''),
                                        title: labelOf(n), type: n.type, desc: n.desc || ''
                                      })),
                                      edges: filteredEdges.map((e) => ({
                                        from: labelOf(byId(e.source)), to: labelOf(byId(e.target)), type: e.type
                                      })),
                                      notes: classNotes.map((n) => ({ title: n.title, desc: n.desc })),
                                      aeeNotes: cls.aee_notes || '', pedStyle: cls.pedagogical_style || '',
                                      fit: { zoom: fFit, panX: 450 - fCx * fFit, panY: 280 - fCy * fFit }
                                    }
                                  });
                                } else { showNotification('Biblioteca de PDF ainda carregando, tente de novo.'); }
                              }}
                              className="w-full px-3 py-2 min-h-[40px] rounded-xl bg-primary text-primary-foreground text-xs font-bold cursor-pointer transition hover:brightness-110 flex items-center justify-center gap-1.5"
                            >
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">download</span>
                              <span>Gerar relatório A4</span>
                            </button>
                          </div>
                        )}

                        {/* CONTROLES DE ZOOM (DOCK ESCURO, 44px touch — fora da impressão) */}
                        <div className="no-print absolute bottom-4 left-4 bg-slate-900/90 p-1.5 rounded-2xl border border-white/10 flex items-center gap-1 shadow z-20">
                          <button
                            onClick={() => setGraphZoom(prev => Math.min(prev + 0.15, 2.2))}
                            className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center text-sm font-bold cursor-pointer transition"
                            title="Aumentar Zoom"
                            aria-label="Aumentar zoom"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">add</span>
                          </button>
                          <button
                            onClick={() => {
                              setGraphZoom(1.0);
                              setGraphPanOffset({ x: 0, y: 0 });
                              setGraphNodePositions({});
                            }}
                            className="px-2.5 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono font-bold cursor-pointer transition flex items-center gap-1"
                            title="Resetar Posições & Zoom (100%)"
                            aria-label="Resetar zoom e posições"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">center_focus_strong</span>
                            <span>100%</span>
                          </button>
                          <button
                            onClick={() => setGraphZoom(prev => Math.max(prev - 0.15, 0.4))}
                            className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center text-sm font-bold cursor-pointer transition"
                            title="Diminuir Zoom"
                            aria-label="Diminuir zoom"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">remove</span>
                          </button>
                        </div>
                      </div>

                      {/* PAINEL LATERAL DIREITO (fora da impressão: só o grafo sai no papel) */}
                      {/* ============================================================ */}
                      <div className="no-print w-full lg:w-96 bg-slate-950/95 border-t lg:border-t-0 lg:border-l border-slate-800/80 p-5 sm:p-6 flex flex-col justify-between overflow-y-auto space-y-4 shrink-0">
                        
                        <div className="space-y-4">
                          {/* Badge da Turma */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-accent text-primary border border-border">
                              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">psychology</span>
                              <span>{cls.students_count || 25} ALUNOS</span>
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
                                <div className="w-4 h-4 rounded-full bg-primary flex items-center justify-center border border-[#1e9df1]">
                                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">psychology</span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Núcleo da Turma</span>
                                  <span className="text-xs text-slate-500">Soma cerebral com {cls.students_count || 25} alunos</span>
                                </div>
                              </div>

                              {/* 2. Sinapse BNCC */}
                              <div className="flex items-center gap-2.5">
                                <div aria-hidden="true" className="w-4 h-4 rounded-full bg-sky-500 border border-sky-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Sinapse BNCC</span>
                                  <span className="text-xs nb-graph-dim text-slate-500">Habilidades e competências mobilizadas</span>
                                </div>
                              </div>

                              {/* 3. Metodologia Ativa */}
                              <div className="flex items-center gap-2.5">
                                <div aria-hidden="true" className="w-4 h-4 rounded-full bg-amber-500 border border-amber-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Metodologia Ativa</span>
                                  <span className="text-xs nb-graph-dim text-slate-500">Práticas Maker, Projetos e Desafios</span>
                                </div>
                              </div>

                              {/* 4. Inclusão DUA / AEE */}
                              <div className="flex items-center gap-2.5">
                                <div aria-hidden="true" className="w-4 h-4 rounded-full bg-emerald-500 border border-emerald-300"></div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Inclusão DUA / AEE</span>
                                  <span className="text-xs nb-graph-dim text-slate-500">Acessibilidade e engajamento adaptativo</span>
                                </div>
                              </div>

                              {/* 5. Nota de Campo Docente */}
                              <div className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80">
                                <div className="w-4 h-4 rounded-full bg-slate-100 border border-slate-400 flex items-center justify-center">
                                  <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-slate-900">edit_note</span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Nota de Campo</span>
                                  <span className="text-xs text-slate-500">Observações e registros docentes</span>
                                </div>
                              </div>

                              {/* 6. Subnota / Insight IA */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-pink-500 border border-pink-300 flex items-center justify-center">
                                  <span className="text-[8px] text-white font-bold">●</span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Subnota / Insight IA</span>
                                  <span className="text-xs text-slate-500">Hipóteses e diagnósticos de aprendizagem</span>
                                </div>
                              </div>

                              {/* 7. Conceito / Tag (#) */}
                              <div className="flex items-center gap-2.5">
                                <div className="w-4 h-4 rounded-full bg-amber-400 border border-amber-200 flex items-center justify-center">
                                  <span className="text-[8px] text-amber-950 font-bold">#</span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-slate-200 font-semibold text-xs">Conceito / Tag</span>
                                  <span className="text-xs text-slate-500">Evidências e tópicos de interesse</span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-slate-800 space-y-1.5 text-xs text-slate-500">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-1 rounded-full bg-sky-400"></div>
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
                              closeGraph();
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
                              closeGraph();
                              setIsNewJournalModalOpen(true);
                            }}
                            className="w-full py-2 text-center text-xs font-semibold text-slate-400 hover:text-white underline-offset-4 hover:underline transition cursor-pointer"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">edit_note</span>
                            <span>Registrar Diário de Bordo</span>
                          </button>
                        </div>

                      </div>
                    </div>

                    {/* MENU DE CONTEXTO do botão direito (nó ou fundo vazio) */}
                    {ctxMenu && window.GraphContextMenu && (() => {
                      const built = ctxMenuItems();
                      return (
                        <window.GraphContextMenu
                          key={`${ctxMenu.x}-${ctxMenu.y}-${(ctxMenu.node && ctxMenu.node.id) || 'bg'}`}
                          x={ctxMenu.x}
                          y={ctxMenu.y}
                          title={built.title}
                          items={built.items}
                          onClose={() => setCtxMenu(null)}
                        />
                      );
                    })()}

                    {/* ============================================================ */}
                    {/* MODAL: ADICIONAR NOTA / SUBNOTA NO GRAFO */}
                    {/* ============================================================ */}
                    {isAddNoteModalOpen && (
                      <div className="no-print absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in">
                        <div className="bg-slate-900 border border-[#1e9df1]/40 rounded-2xl max-w-lg w-full p-6 text-white shadow-2xl space-y-5">
                          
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
                              className="w-9 h-9 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition"
                              aria-label="Fechar adicionar nota"
                            >
                              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">close</span>
                            </button>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newNoteForm.title.trim()) return;

                              const typeColors = {
                                note: '#f59e0b',
                                subnote: '#e0245e',
                                concept: '#8b5cf6'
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
                                x: (typeof newNoteForm.x === 'number' && isFinite(newNoteForm.x) ? newNoteForm.x : 300 + (Math.random() * 200 - 100)),
                                y: (typeof newNoteForm.y === 'number' && isFinite(newNoteForm.y) ? newNoteForm.y : 360 + (Math.random() * 120 - 60)),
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
              <window.ModalBase
                onClose={() => setIsNewClassModalOpen(false)}
                labelledBy="sb-modal-turma-title"
                describedBy="sb-modal-turma-desc"
                size="lg"
                panelClassName="nb-modal"
              >
                <div className="nb-modal__cover nb-modal__cover--turma">
                  <span aria-hidden="true" className="material-symbols-outlined nb-modal__cover-icon">groups</span>
                  <div className="nb-modal__cover-text">
                    <p className="nb-modal__eyebrow">Caderno Pedagógico</p>
                    <h3 id="sb-modal-turma-title" className="nb-modal__title">Cadastrar Nova Turma</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsNewClassModalOpen(false)}
                    className="nb-modal__close"
                    aria-label="Fechar diálogo"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined">close</span>
                  </button>
                </div>

                <div className="nb-modal__body">
                  <p id="sb-modal-turma-desc" className="sr-only" style={srOnlyStyle}>
                    Formulário de cadastro de turma com identificação, componente curricular, turno e observações de inclusão.
                  </p>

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
                        className="nb-btn-ghost"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="btn-stitch-primary nb-btn-tall"
                      >
                        Salvar Turma
                      </button>
                    </div>
                  </form>
                </div>
              </window.ModalBase>
            )}

            {/* MODAL: NOVO DIÁRIO DE BORDO */}
            {isNewJournalModalOpen && (
              <window.ModalBase
                onClose={() => setIsNewJournalModalOpen(false)}
                labelledBy="sb-modal-diario-title"
                describedBy="sb-modal-diario-desc"
                size="lg"
                panelClassName="nb-modal"
              >
                <div className="nb-modal__cover nb-modal__cover--diario">
                  <span aria-hidden="true" className="material-symbols-outlined nb-modal__cover-icon">auto_stories</span>
                  <div className="nb-modal__cover-text">
                    <p className="nb-modal__eyebrow">Caderno Pedagógico</p>
                    <h3 id="sb-modal-diario-title" className="nb-modal__title">Registrar Reflexão Pós-Aula</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsNewJournalModalOpen(false)}
                    className="nb-modal__close"
                    aria-label="Fechar diálogo"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined">close</span>
                  </button>
                </div>

                <div className="nb-modal__body">
                  <p id="sb-modal-diario-desc" className="sr-only" style={srOnlyStyle}>
                    Formulário de registro pós-aula com turma, tema da aula, o que funcionou, o que ajustar, avaliação e habilidades mobilizadas.
                  </p>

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
                        className="nb-btn-ghost"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="btn-stitch-primary nb-btn-tall"
                      >
                        Salvar Reflexão
                      </button>
                    </div>
                  </form>
                </div>
              </window.ModalBase>
            )}

          </div>
  );
};
