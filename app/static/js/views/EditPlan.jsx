window.EditPlan = function EditPlan({
  setCurrentView, editPlanData, setEditPlanData,
  handleSaveFullEdit, handleEditPlanFieldChange, handleOpenFieldModal, showNotification
}) {
  const [isSummarizing, setIsSummarizing] = React.useState(false);
  const [summarizerSupported, setSummarizerSupported] = React.useState(null);
  const [summaryNotice, setSummaryNotice] = React.useState('');
  const [undoVisaoGeral, setUndoVisaoGeral] = React.useState(null);
  const [undoAtividadeVisao, setUndoAtividadeVisao] = React.useState(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveStatus, setSaveStatus] = React.useState('idle');
  const [dirty, setDirty] = React.useState(false);
  const noticeTimerRef = React.useRef(null);

  React.useEffect(() => () => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.detectCapabilities !== 'function') {
      setSummarizerSupported(false);
      return () => { cancelled = true; };
    }
    ai.detectCapabilities()
      .then((caps) => {
        if (!cancelled) setSummarizerSupported(!!(caps && caps.summarizer && caps.summarizer.supported));
      })
      .catch(() => {
        if (!cancelled) setSummarizerSupported(false);
      });
    return () => { cancelled = true; };
  }, []);

  const notifySummary = (msg) => {
    if (typeof showNotification === 'function') showNotification(msg);
    setSummaryNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setSummaryNotice(''), 5000);
  };

  const resumirCampo = async (valor, contexto, aplicar, guardarUndo) => {
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.summarizeText !== 'function' || isSummarizing) return;
    if (!valor || !valor.trim()) {
      notifySummary('Não há texto para resumir.');
      return;
    }
    setIsSummarizing(true);
    setSummaryNotice('');
    try {
      const resumo = await ai.summarizeText(valor, {
        type: 'tldr',
        length: 'medium',
        sharedContext: contexto
      });
      if (resumo) {
        guardarUndo({ original: valor, applied: resumo });
        aplicar(resumo);
        notifySummary('Resumo aplicado. Use "Desfazer resumo" para restaurar o texto original.');
      } else {
        notifySummary('Resumo indisponível neste navegador');
      }
    } catch (err) {
      notifySummary('Resumo indisponível neste navegador');
    } finally {
      setIsSummarizing(false);
    }
  };

  const assinaturaCesta = JSON.stringify(
    (editPlanData && (editPlanData.habilidades || editPlanData.skill_codes || editPlanData.basket)) || []
  );

  React.useEffect(() => {
    if (!editPlanData) return;
    setDirty(true);
  }, [editPlanData]);

  React.useEffect(() => {
    if (!editPlanData || typeof window.deriveComponente !== 'function') return;
    const normalizar = (valor) => (window.normComp ? window.normComp(valor) : (valor || ''));
    const cesta = editPlanData.habilidades || editPlanData.skill_codes || editPlanData.basket || [];
    const pool = (window.allLocalSkills && window.allLocalSkills.length > 0)
      ? window.allLocalSkills
      : (window._bncc_skills_cache || []);
    const derivada = String(window.deriveComponente(cesta, pool) || '').trim();
    if (!derivada) return;
    const atual = String(editPlanData.disciplina || '').trim();
    if (atual && normalizar(atual) === normalizar(derivada)) return;
    if (editPlanData.disciplinaTouched === true && atual) {
      if (typeof showNotification === 'function') {
        showNotification(`Aviso: a cesta é de ${derivada}, mas o campo está em ${atual}.`);
      }
      return;
    }
    const serieComp = String(editPlanData.serie_componente || '');
    const prefixo = serieComp.indexOf(':') !== -1 ? serieComp.slice(0, serieComp.lastIndexOf(':')).trim() : '';
    const serieBase = prefixo || String(editPlanData.serie || '').trim();
    handleEditPlanFieldChange('disciplina', derivada);
    handleEditPlanFieldChange('serie_componente', serieBase ? `${serieBase}: ${derivada}` : derivada);
    if (typeof showNotification === 'function') {
      showNotification(`Componente alinhado às habilidades do plano: ${derivada}.`);
    }
  }, [assinaturaCesta]);

  const [catalogoRecursos, setCatalogoRecursos] = React.useState([]);
  const [novoRecursoId, setNovoRecursoId] = React.useState('');
  const [buscaRecurso, setBuscaRecurso] = React.useState('');

  React.useEffect(() => {
    let ativo = true;
    const seletor = typeof window.RecursosSelector !== 'undefined' ? window.RecursosSelector : null;
    if (!seletor || typeof seletor.loadRecursosCatalog !== 'function') return () => { ativo = false; };
    seletor.loadRecursosCatalog()
      .then((itens) => { if (ativo) setCatalogoRecursos(Array.isArray(itens) ? itens : []); })
      .catch(() => {});
    return () => { ativo = false; };
  }, []);

  const recursosAtuais = (() => {
    const salvos = (editPlanData && Array.isArray(editPlanData.recursos_digitais))
      ? editPlanData.recursos_digitais : [];
    const seletor = typeof window.RecursosSelector !== 'undefined' ? window.RecursosSelector : null;
    if (!seletor || typeof seletor.comStatusLink !== 'function' || catalogoRecursos.length === 0) return salvos;
    return salvos.map((item) => seletor.comStatusLink(item));
  })();

  const opcoesRecursos = React.useMemo(() => {
    const acervo = Array.isArray(catalogoRecursos) ? catalogoRecursos : [];
    if (acervo.length === 0 || !editPlanData) return [];
    const normTexto = (valor) => (typeof window.normKey === 'function' ? window.normKey(valor) : (valor || ''));
    const disciplina = editPlanData.disciplina || '';
    const usados = (Array.isArray(editPlanData.recursos_digitais) ? editPlanData.recursos_digitais : [])
      .map((item) => item && item.id)
      .filter(Boolean);
    const daDisciplina = acervo.filter((item) => item && normTexto(item.disciplina) === normTexto(disciplina));
    const seletor = typeof window.RecursosSelector !== 'undefined' ? window.RecursosSelector : null;
    const ranqueados = (seletor && typeof seletor.selectRecursos === 'function')
      ? seletor.selectRecursos({
          disciplina,
          serie: editPlanData.serie || '',
          habilidades: editPlanData.habilidades || editPlanData.skill_codes || [],
          tema: editPlanData.tema || ''
        }, acervo.length)
      : [];
    const disponiveis = (Array.isArray(ranqueados) ? ranqueados : [])
      .filter((item) => item && item.id && usados.indexOf(item.id) === -1);
    if (disponiveis.length > 0) return disponiveis;
    return daDisciplina.filter((item) => item && item.id && usados.indexOf(item.id) === -1
      && !(seletor && typeof seletor.linkQuebrado === 'function' && seletor.linkQuebrado(item)));
  }, [catalogoRecursos, editPlanData]);

  const opcoesVisiveis = React.useMemo(() => {
    const normalizar = (valor) => {
      if (typeof window.normKey === 'function') return window.normKey(valor);
      if (valor === null || valor === undefined) return '';
      return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
    };
    const termo = normalizar(buscaRecurso).trim();
    if (!termo) return opcoesRecursos;
    return opcoesRecursos.filter((item) => {
      if (!item) return false;
      const tags = Array.isArray(item.tags) ? item.tags.join(' ') : '';
      const texto = `${item.titulo || ''} ${item.descricao || ''} ${tags} ${item.tipo || ''} ${item.fonte || ''}`;
      return normalizar(texto).indexOf(termo) !== -1;
    });
  }, [opcoesRecursos, buscaRecurso]);

  const iconeRecurso = (tipo) => ({ video: 'youtube', app: 'apps', ferramenta: 'build', dica: 'lightbulb' }[tipo] || 'link');
  const rotuloRecurso = (tipo) => ({ video: 'Vídeo', app: 'App', ferramenta: 'Ferramenta', dica: 'Dica' }[tipo] || 'Recurso');

  const adicionarRecurso = (e) => {
    const id = e.target.value;
    setNovoRecursoId('');
    if (!id) return;
    const item = (Array.isArray(catalogoRecursos) ? catalogoRecursos : [])
      .find((recurso) => recurso && recurso.id === id);
    if (!item) return;
    handleEditPlanFieldChange('recursos_digitais', [...recursosAtuais, item]);
  };

  if (!editPlanData) {
    return (
      <window.PlanState
        kind="error"
        title="Plano não encontrado"
        message="O plano selecionado não existe mais. Volte à lista e abra outro plano."
        icon="warning"
      />
    );
  }
  return (
    <div key="edit-plan-view" className="w-full flex flex-col min-h-screen bg-background">
      {/* Sticky Header — PlanPageHeader do kit de planejamento */}
      <window.PlanPageHeader
        icon="note-pencil"
        title="Editor do Plano de Aula"
        subtitle="Edite cada campo diretamente ou use IA para refinar"
        badge={dirty ? 'Não salvo' : null}
        variant="editor"
        onBack={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
        actions={
          <window.PlanActions align="start">
            <button
              onClick={() => {
                setIsSaving(true);
                setSaveStatus('saving');
                Promise.resolve(handleSaveFullEdit())
                  .then(() => {
                    setSaveStatus('saved');
                    setDirty(false);
                    if (typeof showNotification === 'function') showNotification('Alterações salvas com sucesso');
                    setTimeout(() => {
                      setSaveStatus('idle');
                      setIsSaving(false);
                    }, 2000);
                  })
                  .catch(() => {
                    setSaveStatus('idle');
                    setIsSaving(false);
                  });
              }}
              disabled={isSaving}
              className="plan-btn plan-btn--primary"
              aria-label="Salvar Alterações"
            >
              {saveStatus === 'saved' ? (
                <>
                  <span aria-hidden="true" className="app-icon text-[16px]" data-icon="check" />
                  Salvo
                </>
              ) : saveStatus === 'saving' ? (
                <>
                  <span aria-hidden="true" className="app-icon text-[16px] animate-spin" data-icon="loader-circle" />
                  Salvando…
                </>
              ) : (
                <>
                  <span aria-hidden="true" className="app-icon text-[16px]" data-icon="floppy-disk" />
                  Salvar Alterações
                </>
              )}
            </button>
          </window.PlanActions>
        }
      />

      {/* Content */}
      <div className="flex-1 px-4 sm:px-8 py-6 flex justify-center">
        <div className="max-w-[900px] w-full space-y-8">

          {/* === Bloco 1 · Identificação === */}
          <div className="plan-section-group">
            <div className="plan-section-group__header">
              <span className="plan-section-group__icon" data-icon="info" />
              <div>
                <p className="plan-section-group__eyebrow">Bloco 1 · Identificação</p>
                <h2 className="plan-section-group__title">Identificação do plano</h2>
              </div>
            </div>
            <div className="plan-section-group__body">
              {/* === Seção: Informações Gerais === */}
              <window.PlanCard title="Informações Gerais" icon="info">
            {/* Tema */}
            <window.PlanField
              label="Tema / Título da Aula"
              htmlFor="edit-tema"
              action={
                <button
                  type="button"
                  className="plan-field__action-btn plan-hit"
                  aria-label="Editar Tema / Título da Aula no editor completo"
                  onClick={() => handleOpenFieldModal('tema', 'Tema / Título da Aula', editPlanData.tema, 'input')}
                >
                  <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                  Editar
                </button>
              }
            >
              <input
                id="edit-tema"
                type="text"
                value={editPlanData.tema || ''}
                onChange={(e) => handleEditPlanFieldChange('tema', e.target.value)}
              />
            </window.PlanField>
            {/* Grid 2x2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[{key:'disciplina',label:'Disciplina / Componente'},{key:'serie',label:'Ano / Série'},{key:'duracao',label:'Duração'},{key:'metodologia',label:'Metodologia'}].map(f => (
                <window.PlanField
                  key={f.key}
                  label={f.label}
                  htmlFor={`edit-${f.key}`}
                  action={
                    <button
                      type="button"
                      className="plan-field__action-btn plan-hit"
                      aria-label={`Editar ${f.label} no editor completo`}
                      onClick={() => handleOpenFieldModal(f.key, f.label, editPlanData[f.key], 'input')}
                    >
                      <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                      Editar
                    </button>
                  }
                >
                  <input
                    id={`edit-${f.key}`}
                    type="text"
                    value={editPlanData[f.key] || ''}
                    onChange={(e) => handleEditPlanFieldChange(f.key, e.target.value)}
                  />
                </window.PlanField>
              ))}
            </div>
          </window.PlanCard>
          </div>
          </div>

          {/* === Bloco 2 · Planejamento === */}
          <div className="plan-section-group">
            <div className="plan-section-group__header">
              <span className="plan-section-group__icon" data-icon="calendar" />
              <div>
                <p className="plan-section-group__eyebrow">Bloco 2 · Planejamento</p>
                <h2 className="plan-section-group__title">O que será necessário antes da aula</h2>
              </div>
            </div>
            <div className="plan-section-group__body">
              {/* === Seção: Visão Geral === */}
              <window.PlanCard title="Visão Geral da Aula" icon="eye">
            <window.PlanField
              label="Visão Geral da Aula"
              htmlFor="edit-visao-geral"
              action={
                <button
                  type="button"
                  className="plan-field__action-btn plan-hit"
                  aria-label="Editar Visão Geral da Aula no editor completo"
                  onClick={() => handleOpenFieldModal('visao_geral', 'Visão Geral da Aula', editPlanData.visao_geral, 'textarea')}
                >
                  <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                  Editar
                </button>
              }
            >
              <textarea
                id="edit-visao-geral"
                rows={4}
                value={editPlanData.visao_geral || ''}
                onChange={(e) => handleEditPlanFieldChange('visao_geral', e.target.value)}
              />
            </window.PlanField>
            {summarizerSupported === true && (
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => resumirCampo(
                    editPlanData.visao_geral || '',
                    'Visão geral do plano de aula',
                    (valor) => handleEditPlanFieldChange('visao_geral', valor),
                    setUndoVisaoGeral
                  )}
                  disabled={isSummarizing}
                  className="px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <span aria-hidden="true" className={`app-icon text-[14px] ${isSummarizing ? 'animate-spin' : ''}`} data-icon="magic-wand" />
                  <span>{isSummarizing ? 'Resumindo...' : 'Resumir com IA'}</span>
                </button>
                {undoVisaoGeral && editPlanData.visao_geral === undoVisaoGeral.applied && (
                  <button
                    type="button"
                    onClick={() => {
                      handleEditPlanFieldChange('visao_geral', undoVisaoGeral.original);
                      setUndoVisaoGeral(null);
                      setSummaryNotice('');
                    }}
                    className="px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer"
                  >
                    <span aria-hidden="true" className="app-icon text-[14px]" data-icon="arrow-counter-clockwise" />
                    <span>Desfazer resumo</span>
                  </button>
                )}
              </div>
            )}
            {summaryNotice && (
              <p className="text-xs text-muted-foreground mt-2">{summaryNotice}</p>
            )}
          </window.PlanCard>

          {/* === Seção: Materiais Necessários === */}
          <window.PlanCard
            title="Materiais Necessários"
            icon="package"
            actions={
              <button
                type="button"
                onClick={() => handleEditPlanFieldChange('materiais_necessarios', [...(editPlanData.materiais_necessarios || []), ''])}
                className="px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
              >
                <span aria-hidden="true" className="app-icon" data-icon="plus" />
                Adicionar
              </button>
            }
          >
            <div className="space-y-2">
              {(editPlanData.materiais_necessarios || []).length === 0 && (
                <div className="es-card">
                  <window.PlanState
                    kind="empty"
                    title="Nenhum material informado"
                    message='Use "Adicionar" para registrar o primeiro item.'
                    icon="package"
                  />
                </div>
              )}
              {(editPlanData.materiais_necessarios || []).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-5 text-center">{idx + 1}.</span>
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const updated = [...editPlanData.materiais_necessarios];
                      updated[idx] = e.target.value;
                      handleEditPlanFieldChange('materiais_necessarios', updated);
                    }}
                    className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button
                    onClick={() => {
                      const updated = editPlanData.materiais_necessarios.filter((_, i) => i !== idx);
                      handleEditPlanFieldChange('materiais_necessarios', updated);
                    }}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
                  >
                    <span aria-hidden="true" className="app-icon text-[16px]" data-icon="x" />
                  </button>
                </div>
              ))}
            </div>
          </window.PlanCard>

          {/* === Seção: Preparação Necessária === */}
          <window.PlanCard
            title="Preparação Necessária"
            icon="list-checks"
            actions={
              <button
                type="button"
                onClick={() => handleEditPlanFieldChange('preparacao_necessaria', [...(editPlanData.preparacao_necessaria || []), ''])}
                className="px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
              >
                <span aria-hidden="true" className="app-icon" data-icon="plus" />
                Adicionar
              </button>
            }
          >
            <div className="space-y-2">
              {(editPlanData.preparacao_necessaria || []).length === 0 && (
                <div className="es-card">
                  <window.PlanState
                    kind="empty"
                    title="Nenhuma preparação registrada"
                    message='Use "Adicionar" para listar o que preparar antes da aula.'
                    icon="list-checks"
                  />
                </div>
              )}
              {(editPlanData.preparacao_necessaria || []).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-5 text-center">{idx + 1}.</span>
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const updated = [...editPlanData.preparacao_necessaria];
                      updated[idx] = e.target.value;
                      handleEditPlanFieldChange('preparacao_necessaria', updated);
                    }}
                    className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button
                    onClick={() => {
                      const updated = editPlanData.preparacao_necessaria.filter((_, i) => i !== idx);
                      handleEditPlanFieldChange('preparacao_necessaria', updated);
                    }}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
                  >
                    <span aria-hidden="true" className="app-icon text-[16px]" data-icon="x" />
                  </button>
                </div>
              ))}
            </div>
          </window.PlanCard>

          {/* === Seção: Recursos Digitais & Sugestões === */}
          <window.PlanCard title="Recursos Digitais &amp; Sugestões" icon="devices">
            <div className="flex items-center justify-end gap-2 mb-3 flex-wrap">
                <input
                  type="search"
                  value={buscaRecurso}
                  onChange={(e) => setBuscaRecurso(e.target.value)}
                  placeholder="Buscar recurso…"
                  aria-label="Buscar recurso no catálogo"
                  className="bg-input border border-border rounded-full px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring w-[170px]"
                />
                <span className="px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary flex items-center gap-1 select-none">
                  <span aria-hidden="true" className="app-icon text-[14px]" data-icon="plus" />
                  Adicionar
                </span>
                <select
                  value={novoRecursoId}
                  onChange={adicionarRecurso}
                  aria-label="Adicionar recurso digital do catálogo"
                  className="bg-input border border-border rounded-full px-3 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer max-w-[280px]"
                >
                  <option value="">
                    {opcoesVisiveis.length > 0
                      ? 'Selecione um recurso…'
                      : (opcoesRecursos.length > 0 ? 'Nenhum recurso encontrado' : 'Catálogo indisponível')}
                  </option>
                  {opcoesVisiveis.map((item) => (
                    <option key={item.id} value={item.id}>
                      {`${rotuloRecurso(item.tipo)} · ${item.titulo}`}
                    </option>
                  ))}
                </select>
            </div>
            <div className="space-y-2">
              {recursosAtuais.length === 0 && (
                <div className="es-card">
                  <window.PlanState
                    kind="empty"
                    title="Nenhum recurso digital neste plano"
                    message="Selecione um item do catálogo no campo acima para anexar."
                    icon="devices"
                  />
                </div>
              )}
              {recursosAtuais.map((recurso, idx) => (
                <div key={recurso.id || idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="app-icon text-[16px] text-primary shrink-0 mt-2" data-icon={iconeRecurso(recurso.tipo)} />
                  <div className="flex-1 min-w-0 bg-input border border-border rounded-lg px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      {recurso.url ? (
                        <a
                          href={recurso.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-semibold text-foreground underline-offset-2 hover:underline hover:text-primary break-words"
                        >
                          {recurso.titulo}
                        </a>
                      ) : (
                        <span className="text-sm font-semibold text-foreground break-words">{recurso.titulo}</span>
                      )}
                      <button
                        onClick={() => handleEditPlanFieldChange('recursos_digitais', recursosAtuais.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer shrink-0"
                      >
                        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="x" />
                      </button>
                    </div>
                    {recurso.descricao && (
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{recurso.descricao}</p>
                    )}
                    {recurso.dica_professor && (
                      <p className="text-[11px] italic text-muted-foreground mt-1">Dica para o professor: {recurso.dica_professor}</p>
                    )}
                    {recurso.dica_aluno && (
                      <p className="text-[11px] italic text-muted-foreground mt-1">Dica para o aluno: {recurso.dica_aluno}</p>
                    )}
                    {recurso.fonte && (() => {
                      const info = window.RecursosSelector && window.RecursosSelector.statusLinkInfo(recurso);
                      const cor = info && info.tom === 'verde' ? 'text-emerald-700'
                        : info && info.tom === 'ambar' ? 'text-amber-700' : '';
                      return (
                        <>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            Fonte: {recurso.fonte}
                            {info && <span className={cor}> · {info.texto}</span>}
                          </p>
                          {info && info.substituido && (
                            <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mt-1">
                              Link anterior saiu do ar. Um recurso equivalente entrou no lugar — o plano continua o mesmo.
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          </window.PlanCard>
          </div>
          </div>

          {/* === Bloco 3 · Execução === */}
          <div className="plan-section-group">
            <div className="plan-section-group__header">
              <span className="plan-section-group__icon" data-icon="play-circle" />
              <div>
                <p className="plan-section-group__eyebrow">Bloco 3 · Execução</p>
                <h2 className="plan-section-group__title">O que acontece em sala de aula</h2>
              </div>
            </div>
            <div className="plan-section-group__body">
              {/* === Seção: Equívocos Comuns === */}
              <window.PlanCard title="Equívocos Comuns" icon="warning">
            {(editPlanData.equivocos_comuns || []).length === 0 && (
              <div className="es-card">
                <window.PlanState
                  kind="empty"
                  title="Nenhum equívoco mapeado"
                  message="Registre os equívocos recorrentes da turma e onde abordá-los."
                  icon="warning"
                />
              </div>
            )}
            <div className="space-y-3">
              {(editPlanData.equivocos_comuns || []).map((eq, idx) => (
                <div key={idx} className="rounded-xl border border-border p-4 space-y-3" style={{backgroundColor: 'color-mix(in srgb, var(--accent-warning) 10%, transparent)', borderColor: 'color-mix(in srgb, var(--accent-warning) 30%, transparent)'}}>
                  <window.PlanField
                    label={`Equívoco ${idx + 1}`}
                    htmlFor={`edit-equivoco-${idx}`}
                    action={
                      <button
                        type="button"
                        className="plan-field__action-btn plan-hit"
                        aria-label={`Editar Equívoco ${idx + 1} no editor completo`}
                        onClick={() => handleOpenFieldModal(`equivocos_comuns.${idx}.equivoco`, `Equívoco #${idx + 1}`, eq.equivoco, 'textarea')}
                      >
                        <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                        Editar
                      </button>
                    }
                  >
                    <textarea
                      id={`edit-equivoco-${idx}`}
                      rows={2}
                      value={eq.equivoco || ''}
                      onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.equivoco`, e.target.value)}
                    />
                  </window.PlanField>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <window.PlanField label="Onde Abordar" htmlFor={`edit-equivoco-onde-${idx}`}>
                      <input
                        id={`edit-equivoco-onde-${idx}`}
                        type="text"
                        value={eq.onde_abordar || ''}
                        onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.onde_abordar`, e.target.value)}
                      />
                    </window.PlanField>
                    <window.PlanField
                      label="Estratégias"
                      htmlFor={`edit-equivoco-estrategias-${idx}`}
                      action={
                        <button
                          type="button"
                          className="plan-field__action-btn plan-hit"
                          aria-label={`Editar Estratégias de equívoco ${idx + 1} no editor completo`}
                          onClick={() => handleOpenFieldModal(`equivocos_comuns.${idx}.estrategias`, `Estratégias #${idx + 1}`, eq.estrategias, 'textarea')}
                        >
                          <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                          Editar
                        </button>
                      }
                    >
                      <input
                        id={`edit-equivoco-estrategias-${idx}`}
                        type="text"
                        value={eq.estrategias || ''}
                        onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.estrategias`, e.target.value)}
                      />
                    </window.PlanField>
                  </div>
                </div>
              ))}
            </div>
          </window.PlanCard>

          {/* === Seção: Atividades === */}
          <window.PlanCard title="Atividades" icon="graduation-cap">
            {(editPlanData.atividades || []).length === 0 && (
              <div className="es-card">
                <window.PlanState
                  kind="empty"
                  title="Nenhuma atividade registrada"
                  message='Use "Adicionar" para criar a primeira atividade do plano.'
                  icon="graduation-cap"
                />
              </div>
            )}
            <div className="space-y-4">
              {(editPlanData.atividades || []).map((atv, idx) => (
                <div key={idx} className="border-l-4 border-primary bg-accent/30 rounded-xl border border-border p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-primary uppercase tracking-wider">Atividade {idx + 1}</span>
                  </div>
                  {/* Título */}
                  <window.PlanField
                    label="Título"
                    htmlFor={`edit-atv-${idx}-titulo`}
                    action={
                      <button
                        type="button"
                        className="plan-field__action-btn plan-hit"
                        aria-label={`Editar Título da Atividade ${idx + 1} no editor completo`}
                        onClick={() => handleOpenFieldModal('atividades', `Título - Atividade ${idx + 1}`, atv.titulo, 'input', idx, 'titulo')}
                      >
                        <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                        Editar
                      </button>
                    }
                  >
                    <input
                      id={`edit-atv-${idx}-titulo`}
                      type="text"
                      value={atv.titulo || ''}
                      onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'titulo')}
                    />
                  </window.PlanField>
                  {/* Visão Geral da Atividade */}
                  <window.PlanField
                    label="Visão Geral"
                    htmlFor={`edit-atv-${idx}-visao`}
                    action={
                      <button
                        type="button"
                        className="plan-field__action-btn plan-hit"
                        aria-label={`Editar Visão Geral da Atividade ${idx + 1} no editor completo`}
                        onClick={() => handleOpenFieldModal('atividades', `Visão Geral - Atividade ${idx + 1}`, atv.visao_geral, 'textarea', idx, 'visao_geral')}
                      >
                        <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                        Editar
                      </button>
                    }
                  >
                    <textarea
                      id={`edit-atv-${idx}-visao`}
                      rows={2}
                      value={atv.visao_geral || ''}
                      onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'visao_geral')}
                    />
                  </window.PlanField>
                  {summarizerSupported === true && (
                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => resumirCampo(
                            atv.visao_geral || '',
                            'Visão geral de atividade de plano de aula',
                            (valor) => handleEditPlanFieldChange('atividades', valor, idx, 'visao_geral'),
                            (undo) => setUndoAtividadeVisao({ idx, ...undo })
                          )}
                          disabled={isSummarizing}
                          className="px-3 py-1.5 rounded-full border border-border text-[11px] font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <span aria-hidden="true" className={`app-icon text-[14px] ${isSummarizing ? 'animate-spin' : ''}`} data-icon="magic-wand" />
                          <span>{isSummarizing ? 'Resumindo...' : 'Resumir com IA'}</span>
                        </button>
                        {undoAtividadeVisao && undoAtividadeVisao.idx === idx && atv.visao_geral === undoAtividadeVisao.applied && (
                          <button
                            type="button"
                            onClick={() => {
                              handleEditPlanFieldChange('atividades', undoAtividadeVisao.original, idx, 'visao_geral');
                              setUndoAtividadeVisao(null);
                              setSummaryNotice('');
                            }}
                            className="px-3 py-1.5 rounded-full border border-border text-[11px] font-semibold text-muted-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer"
                          >
                            <span aria-hidden="true" className="app-icon text-[14px]" data-icon="arrow-counter-clockwise" />
                            <span>Desfazer resumo</span>
                          </button>
                        )}
                      </div>
                    )}
                  {/* Descrição */}
                  <window.PlanField
                    label="Descrição Detalhada"
                    htmlFor={`edit-atv-${idx}-descricao`}
                    action={
                      <button
                        type="button"
                        className="plan-field__action-btn plan-hit"
                        aria-label={`Editar Descrição da Atividade ${idx + 1} no editor completo`}
                        onClick={() => handleOpenFieldModal('atividades', `Descrição - Atividade ${idx + 1}`, atv.descricao, 'textarea', idx, 'descricao')}
                      >
                        <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                        Editar
                      </button>
                    }
                  >
                    <textarea
                      id={`edit-atv-${idx}-descricao`}
                      rows={4}
                      value={atv.descricao || ''}
                      onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'descricao')}
                    />
                  </window.PlanField>
                  {/* Equívoco e Diferenciação */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <window.PlanField
                      label="Equívoco Comum"
                      htmlFor={`edit-atv-${idx}-equivoco`}
                      action={
                        <button
                          type="button"
                          className="plan-field__action-btn plan-hit"
                          aria-label={`Editar Equívoco da Atividade ${idx + 1} no editor completo`}
                          onClick={() => handleOpenFieldModal('atividades', `Equívoco - Atividade ${idx + 1}`, atv.equivoco_comum, 'textarea', idx, 'equivoco_comum')}
                        >
                          <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                          Editar
                        </button>
                      }
                    >
                      <textarea
                        id={`edit-atv-${idx}-equivoco`}
                        rows={2}
                        value={atv.equivoco_comum || ''}
                        onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'equivoco_comum')}
                      />
                    </window.PlanField>
                    <window.PlanField
                      label="Diferenciação (DUA)"
                      htmlFor={`edit-atv-${idx}-diferenciacao`}
                      action={
                        <button
                          type="button"
                          className="plan-field__action-btn plan-hit"
                          aria-label={`Editar Diferenciação DUA da Atividade ${idx + 1} no editor completo`}
                          onClick={() => handleOpenFieldModal('atividades', `Diferenciação - Atividade ${idx + 1}`, atv.diferenciacao, 'textarea', idx, 'diferenciacao')}
                        >
                          <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                          Editar
                        </button>
                      }
                    >
                      <textarea
                        id={`edit-atv-${idx}-diferenciacao`}
                        rows={2}
                        value={atv.diferenciacao || ''}
                        onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'diferenciacao')}
                      />
                    </window.PlanField>
                  </div>
                </div>
              ))}
            </div>
          </window.PlanCard>
          </div>
          </div>

          {/* === Bloco 4 · Avaliação === */}
          <div className="plan-section-group">
            <div className="plan-section-group__header">
              <span className="plan-section-group__icon" data-icon="clipboard-text" />
              <div>
                <p className="plan-section-group__eyebrow">Bloco 4 · Avaliação</p>
                <h2 className="plan-section-group__title">Como você vai avaliar a aprendizagem</h2>
              </div>
            </div>
            <div className="plan-section-group__body">
              {/* === Seção: Avaliação === */}
          <window.PlanCard title="Avaliação / Ticket de Saída" icon="clipboard-text">
            <div className="space-y-4">
              <window.PlanField
                label="Tarefa"
                htmlFor="edit-avaliacao-tarefa"
                action={
                  <button
                    type="button"
                    className="plan-field__action-btn plan-hit"
                    aria-label="Editar Tarefa de Avaliação no editor completo"
                    onClick={() => handleOpenFieldModal('avaliacao.tarefa', 'Tarefa de Avaliação', editPlanData.avaliacao?.tarefa, 'textarea')}
                  >
                    <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                    Editar
                  </button>
                }
              >
                <textarea
                  id="edit-avaliacao-tarefa"
                  rows={3}
                  value={editPlanData.avaliacao?.tarefa || ''}
                  onChange={(e) => handleEditPlanFieldChange('avaliacao.tarefa', e.target.value)}
                />
              </window.PlanField>
              <window.PlanField
                label="Resposta Exemplar"
                htmlFor="edit-avaliacao-resposta"
                action={
                  <button
                    type="button"
                    className="plan-field__action-btn plan-hit"
                    aria-label="Editar Resposta Exemplar no editor completo"
                    onClick={() => handleOpenFieldModal('avaliacao.resposta_exemplar', 'Resposta Exemplar', editPlanData.avaliacao?.resposta_exemplar, 'textarea')}
                  >
                    <span aria-hidden="true" className="app-icon" data-icon="pencil" />
                    Editar
                  </button>
                }
              >
                <textarea
                  id="edit-avaliacao-resposta"
                  rows={3}
                  value={editPlanData.avaliacao?.resposta_exemplar || ''}
                  onChange={(e) => handleEditPlanFieldChange('avaliacao.resposta_exemplar', e.target.value)}
                />
              </window.PlanField>
            </div>
          </window.PlanCard>

          {/* === Seção: Habilidades BNCC === */}
          <window.PlanCard title="Habilidades BNCC" icon="book-open">
            {(editPlanData.habilidades || []).length === 0 ? (
              <div className="es-card">
                <window.PlanState
                  kind="empty"
                  title="Nenhuma habilidade vinculada"
                  message="Vincule habilidades BNCC ao plano na tela de Novo Plano."
                  icon="book-open"
                />
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 pt-3">
                {(editPlanData.habilidades || []).map((h, idx) => {
                  const codigoHab = h.codigo || h;
                  const slug = (typeof window.EixoTheme !== 'undefined' && typeof window.EixoTheme.doCodigo === 'function')
                    ? window.EixoTheme.doCodigo(codigoHab)
                    : null;
                  const eixo = slug ? window.EixoTheme.lista().find((e) => e.slug === slug) : null;
                  const chipClass = slug ? 'bncc-chip--' + slug : 'bncc-chip--outro';
                  return (
                    <div
                      key={idx}
                      className={`bncc-chip ${chipClass}`}
                      title={eixo ? 'Eixo: ' + eixo.nome : undefined}
                    >
                      <span className="text-xs font-bold text-primary font-mono">{codigoHab}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </window.PlanCard>
          </div>
          </div>

          {/* Rodapé de ações — PlanActions do kit de planejamento */}
          <window.PlanActions align="end">
            <button
              onClick={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
              className="plan-btn"
            >
              Cancelar
            </button>
            <button
              onClick={() => {
                setIsSaving(true);
                setSaveStatus('saving');
                Promise.resolve(handleSaveFullEdit())
                  .then(() => {
                    setSaveStatus('saved');
                    setDirty(false);
                    if (typeof showNotification === 'function') showNotification('Alterações salvas com sucesso');
                    setTimeout(() => {
                      setSaveStatus('idle');
                      setIsSaving(false);
                    }, 2000);
                  })
                  .catch(() => {
                    setSaveStatus('idle');
                    setIsSaving(false);
                  });
              }}
              disabled={isSaving}
              className="plan-btn plan-btn--primary"
              aria-label="Salvar Alterações"
            >
              {saveStatus === 'saved' ? (
                <>
                  <span aria-hidden="true" className="app-icon text-[18px]" data-icon="check" />
                  Salvo
                </>
              ) : saveStatus === 'saving' ? (
                <>
                  <span aria-hidden="true" className="app-icon text-[18px] animate-spin" data-icon="loader-circle" />
                  Salvando…
                </>
              ) : (
                <>
                  <span aria-hidden="true" className="app-icon text-[18px]" data-icon="floppy-disk" />
                  Salvar Alterações
                </>
              )}
            </button>
          </window.PlanActions>

        </div>
      </div>
    </div>
  );
};
