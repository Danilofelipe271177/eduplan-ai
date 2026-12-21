"use strict";

window.EditPlan = function EditPlan({
  setCurrentView,
  editPlanData,
  setEditPlanData,
  handleSaveFullEdit,
  handleEditPlanFieldChange,
  handleOpenFieldModal,
  showNotification
}) {
  const [isSummarizing, setIsSummarizing] = React.useState(false);
  const [summarizerSupported, setSummarizerSupported] = React.useState(null);
  const [summaryNotice, setSummaryNotice] = React.useState('');
  const [undoVisaoGeral, setUndoVisaoGeral] = React.useState(null);
  const [undoAtividadeVisao, setUndoAtividadeVisao] = React.useState(null);
  const noticeTimerRef = React.useRef(null);
  React.useEffect(() => () => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
  }, []);
  React.useEffect(() => {
    let cancelled = false;
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.detectCapabilities !== 'function') {
      setSummarizerSupported(false);
      return () => {
        cancelled = true;
      };
    }
    ai.detectCapabilities().then(caps => {
      if (!cancelled) setSummarizerSupported(!!(caps && caps.summarizer && caps.summarizer.supported));
    }).catch(() => {
      if (!cancelled) setSummarizerSupported(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const notifySummary = msg => {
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
        guardarUndo({
          original: valor,
          applied: resumo
        });
        aplicar(resumo);
        notifySummary('Resumo aplicado. Use "Desfazer resumo" para restaurar o texto original.');
      } else {
        notifySummary('Resumo on-device indisponível neste navegador');
      }
    } catch (err) {
      notifySummary('Resumo on-device indisponível neste navegador');
    } finally {
      setIsSummarizing(false);
    }
  };
  const assinaturaCesta = JSON.stringify(editPlanData && (editPlanData.habilidades || editPlanData.skill_codes || editPlanData.basket) || []);
  React.useEffect(() => {
    if (!editPlanData || typeof window.deriveComponente !== 'function') return;
    const normalizar = valor => window.normComp ? window.normComp(valor) : valor || '';
    const cesta = editPlanData.habilidades || editPlanData.skill_codes || editPlanData.basket || [];
    const pool = window.allLocalSkills && window.allLocalSkills.length > 0 ? window.allLocalSkills : window._bncc_skills_cache || [];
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
    if (!seletor || typeof seletor.loadRecursosCatalog !== 'function') return () => {
      ativo = false;
    };
    seletor.loadRecursosCatalog().then(itens => {
      if (ativo) setCatalogoRecursos(Array.isArray(itens) ? itens : []);
    }).catch(() => {});
    return () => {
      ativo = false;
    };
  }, []);
  const recursosAtuais = editPlanData && Array.isArray(editPlanData.recursos_digitais) ? editPlanData.recursos_digitais : [];
  const opcoesRecursos = React.useMemo(() => {
    const acervo = Array.isArray(catalogoRecursos) ? catalogoRecursos : [];
    if (acervo.length === 0 || !editPlanData) return [];
    const normTexto = valor => typeof window.normKey === 'function' ? window.normKey(valor) : valor || '';
    const disciplina = editPlanData.disciplina || '';
    const usados = (Array.isArray(editPlanData.recursos_digitais) ? editPlanData.recursos_digitais : []).map(item => item && item.id).filter(Boolean);
    const daDisciplina = acervo.filter(item => item && normTexto(item.disciplina) === normTexto(disciplina));
    const seletor = typeof window.RecursosSelector !== 'undefined' ? window.RecursosSelector : null;
    const ranqueados = seletor && typeof seletor.selectRecursos === 'function' ? seletor.selectRecursos({
      disciplina,
      serie: editPlanData.serie || '',
      habilidades: editPlanData.habilidades || editPlanData.skill_codes || [],
      tema: editPlanData.tema || ''
    }, acervo.length) : [];
    const disponiveis = (Array.isArray(ranqueados) ? ranqueados : []).filter(item => item && item.id && usados.indexOf(item.id) === -1);
    if (disponiveis.length > 0) return disponiveis;
    return daDisciplina.filter(item => item && item.id && usados.indexOf(item.id) === -1);
  }, [catalogoRecursos, editPlanData]);
  const opcoesVisiveis = React.useMemo(() => {
    const normalizar = valor => {
      if (typeof window.normKey === 'function') return window.normKey(valor);
      if (valor === null || valor === undefined) return '';
      return String(valor).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    };
    const termo = normalizar(buscaRecurso).trim();
    if (!termo) return opcoesRecursos;
    return opcoesRecursos.filter(item => {
      if (!item) return false;
      const tags = Array.isArray(item.tags) ? item.tags.join(' ') : '';
      const texto = `${item.titulo || ''} ${item.descricao || ''} ${tags} ${item.tipo || ''} ${item.fonte || ''}`;
      return normalizar(texto).indexOf(termo) !== -1;
    });
  }, [opcoesRecursos, buscaRecurso]);
  const iconeRecurso = tipo => ({
    video: 'youtube',
    app: 'apps',
    ferramenta: 'build',
    dica: 'lightbulb'
  })[tipo] || 'link';
  const rotuloRecurso = tipo => ({
    video: 'Vídeo',
    app: 'App',
    ferramenta: 'Ferramenta',
    dica: 'Dica'
  })[tipo] || 'Recurso';
  const adicionarRecurso = e => {
    const id = e.target.value;
    setNovoRecursoId('');
    if (!id) return;
    const item = (Array.isArray(catalogoRecursos) ? catalogoRecursos : []).find(recurso => recurso && recurso.id === id);
    if (!item) return;
    handleEditPlanFieldChange('recursos_digitais', [...recursosAtuais, item]);
  };
  if (!editPlanData) return null;
  return /*#__PURE__*/React.createElement("div", {
    key: "edit-plan-view",
    className: "w-full flex flex-col min-h-screen bg-background"
  }, /*#__PURE__*/React.createElement("header", {
    className: "sticky top-0 z-30 px-4 sm:px-8 py-3 pt-safe bg-background/95 backdrop-blur-md border-b border-border flex justify-between items-center"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setEditPlanData(null);
      setCurrentView('lesson_plan');
    },
    className: "p-2 rounded-full hover:bg-muted transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-muted-foreground"
  }, "arrow_back")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "font-bold text-lg text-foreground flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-primary"
  }, "edit_note"), "Editor do Plano de Aula"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Edite cada campo diretamente ou use IA para refinar"))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setEditPlanData(null);
      setCurrentView('lesson_plan');
    },
    className: "px-4 py-2 rounded-full border border-border text-xs font-semibold text-foreground hover:bg-muted transition cursor-pointer"
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: handleSaveFullEdit,
    className: "px-5 py-2 rounded-full bg-primary text-primary-foreground text-xs font-bold transition hover:brightness-110 flex items-center gap-1.5 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "save"), "Salvar Altera\xE7\xF5es"))), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 px-4 sm:px-8 py-6 flex justify-center"
  }, /*#__PURE__*/React.createElement("div", {
    className: "max-w-[900px] w-full space-y-5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary mb-4 flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "info"), "Informa\xE7\xF5es Gerais"), /*#__PURE__*/React.createElement("div", {
    className: "mb-4"
  }, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1.5"
  }, "Tema / T\xEDtulo da Aula"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: editPlanData.tema || '',
    onChange: e => handleEditPlanFieldChange('tema', e.target.value),
    className: "flex-1 bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('tema', 'Tema / Título da Aula', editPlanData.tema, 'input'),
    className: "px-3 py-2 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit"), "Editar"))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-4"
  }, [{
    key: 'disciplina',
    label: 'Disciplina / Componente'
  }, {
    key: 'serie',
    label: 'Ano / Série'
  }, {
    key: 'duracao',
    label: 'Duração'
  }, {
    key: 'metodologia',
    label: 'Metodologia'
  }].map(f => /*#__PURE__*/React.createElement("div", {
    key: f.key
  }, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1.5"
  }, f.label), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: editPlanData[f.key] || '',
    onChange: e => handleEditPlanFieldChange(f.key, e.target.value),
    className: "flex-1 bg-input border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal(f.key, f.label, editPlanData[f.key], 'input'),
    className: "p-2 rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition cursor-pointer",
    title: "Editar"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit"))))))), /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-3"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "visibility"), "Vis\xE3o Geral da Aula"), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('visao_geral', 'Visão Geral da Aula', editPlanData.visao_geral, 'textarea'),
    className: "px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit"), "Editar")), /*#__PURE__*/React.createElement("textarea", {
    rows: 4,
    value: editPlanData.visao_geral || '',
    onChange: e => handleEditPlanFieldChange('visao_geral', e.target.value),
    className: "w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), summarizerSupported === true && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 mt-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => resumirCampo(editPlanData.visao_geral || '', 'Visão geral do plano de aula', valor => handleEditPlanFieldChange('visao_geral', valor), setUndoVisaoGeral),
    disabled: isSummarizing,
    className: "px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `material-symbols-outlined text-[14px] ${isSummarizing ? 'animate-spin' : ''}`
  }, "auto_awesome"), /*#__PURE__*/React.createElement("span", null, isSummarizing ? 'Resumindo...' : 'Resumir com IA')), undoVisaoGeral && editPlanData.visao_geral === undoVisaoGeral.applied && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      handleEditPlanFieldChange('visao_geral', undoVisaoGeral.original);
      setUndoVisaoGeral(null);
      setSummaryNotice('');
    },
    className: "px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "undo"), /*#__PURE__*/React.createElement("span", null, "Desfazer resumo"))), summaryNotice && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-2"
  }, summaryNotice)), /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-3"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "inventory_2"), "Materiais Necess\xE1rios"), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleEditPlanFieldChange('materiais_necessarios', [...(editPlanData.materiais_necessarios || []), '']),
    className: "px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "add"), "Adicionar")), /*#__PURE__*/React.createElement("div", {
    className: "space-y-2"
  }, (editPlanData.materiais_necessarios || []).map((item, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs text-muted-foreground w-5 text-center"
  }, idx + 1, "."), /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: item,
    onChange: e => {
      const updated = [...editPlanData.materiais_necessarios];
      updated[idx] = e.target.value;
      handleEditPlanFieldChange('materiais_necessarios', updated);
    },
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      const updated = editPlanData.materiais_necessarios.filter((_, i) => i !== idx);
      handleEditPlanFieldChange('materiais_necessarios', updated);
    },
    className: "p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "close")))))), /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-3 mb-3 flex-wrap"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "devices"), "Recursos Digitais & Sugest\xF5es"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: buscaRecurso,
    onChange: e => setBuscaRecurso(e.target.value),
    placeholder: "Buscar recurso\u2026",
    "aria-label": "Buscar recurso no cat\xE1logo",
    className: "bg-input border border-border rounded-full px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring w-[170px]"
  }), /*#__PURE__*/React.createElement("span", {
    className: "px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary flex items-center gap-1 select-none"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "add"), "Adicionar"), /*#__PURE__*/React.createElement("select", {
    value: novoRecursoId,
    onChange: adicionarRecurso,
    "aria-label": "Adicionar recurso digital do cat\xE1logo",
    className: "bg-input border border-border rounded-full px-3 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer max-w-[280px]"
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, opcoesVisiveis.length > 0 ? 'Selecione um recurso…' : opcoesRecursos.length > 0 ? 'Nenhum recurso encontrado' : 'Catálogo indisponível'), opcoesVisiveis.map(item => /*#__PURE__*/React.createElement("option", {
    key: item.id,
    value: item.id
  }, `${rotuloRecurso(item.tipo)} · ${item.titulo}`))))), /*#__PURE__*/React.createElement("div", {
    className: "space-y-2"
  }, recursosAtuais.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Nenhum recurso digital neste plano. Use o seletor acima para anexar itens do cat\xE1logo."), recursosAtuais.map((recurso, idx) => /*#__PURE__*/React.createElement("div", {
    key: recurso.id || idx,
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] text-primary shrink-0 mt-2"
  }, iconeRecurso(recurso.tipo)), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-w-0 bg-input border border-border rounded-lg px-3 py-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-start justify-between gap-2"
  }, recurso.url ? /*#__PURE__*/React.createElement("a", {
    href: recurso.url,
    target: "_blank",
    rel: "noopener noreferrer",
    className: "text-sm font-semibold text-foreground underline-offset-2 hover:underline hover:text-primary break-words"
  }, recurso.titulo) : /*#__PURE__*/React.createElement("span", {
    className: "text-sm font-semibold text-foreground break-words"
  }, recurso.titulo), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleEditPlanFieldChange('recursos_digitais', recursosAtuais.filter((_, i) => i !== idx)),
    className: "p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer shrink-0"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "close"))), recurso.descricao && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-1 leading-relaxed"
  }, recurso.descricao), recurso.dica_professor && /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] italic text-muted-foreground mt-1"
  }, "Dica para o professor: ", recurso.dica_professor), recurso.dica_aluno && /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] italic text-muted-foreground mt-1"
  }, "Dica para o aluno: ", recurso.dica_aluno), recurso.fonte && /*#__PURE__*/React.createElement("p", {
    className: "text-[10px] text-muted-foreground mt-1"
  }, "Fonte: ", recurso.fonte)))))), /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-3"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "checklist"), "Prepara\xE7\xE3o Necess\xE1ria"), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleEditPlanFieldChange('preparacao_necessaria', [...(editPlanData.preparacao_necessaria || []), '']),
    className: "px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "add"), "Adicionar")), /*#__PURE__*/React.createElement("div", {
    className: "space-y-2"
  }, (editPlanData.preparacao_necessaria || []).map((item, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs text-muted-foreground w-5 text-center"
  }, idx + 1, "."), /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: item,
    onChange: e => {
      const updated = [...editPlanData.preparacao_necessaria];
      updated[idx] = e.target.value;
      handleEditPlanFieldChange('preparacao_necessaria', updated);
    },
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      const updated = editPlanData.preparacao_necessaria.filter((_, i) => i !== idx);
      handleEditPlanFieldChange('preparacao_necessaria', updated);
    },
    className: "p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "close")))))), /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-[#f7b928] mb-4 flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "warning"), "Equ\xEDvocos Comuns"), /*#__PURE__*/React.createElement("div", {
    className: "space-y-3"
  }, (editPlanData.equivocos_comuns || []).map((eq, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "bg-[#f7b928]/10 rounded-xl border border-[#f7b928]/30 p-4 space-y-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-[#f7b928] mb-1"
  }, "Equ\xEDvoco"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: 2,
    value: eq.equivoco || '',
    onChange: e => handleEditPlanFieldChange(`equivocos_comuns.${idx}.equivoco`, e.target.value),
    className: "flex-1 bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal(`equivocos_comuns.${idx}.equivoco`, `Equívoco #${idx + 1}`, eq.equivoco, 'textarea'),
    className: "p-2 rounded-lg border border-[#f7b928]/30 text-[#f7b928] hover:bg-[#f7b928]/20 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit")))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-[#f7b928] mb-1"
  }, "Onde Abordar"), /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: eq.onde_abordar || '',
    onChange: e => handleEditPlanFieldChange(`equivocos_comuns.${idx}.onde_abordar`, e.target.value),
    className: "w-full bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-[#f7b928] mb-1"
  }, "Estrat\xE9gias"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: eq.estrategias || '',
    onChange: e => handleEditPlanFieldChange(`equivocos_comuns.${idx}.estrategias`, e.target.value),
    className: "flex-1 bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal(`equivocos_comuns.${idx}.estrategias`, `Estratégias #${idx + 1}`, eq.estrategias, 'textarea'),
    className: "p-2 rounded-lg border border-[#f7b928]/30 text-[#f7b928] hover:bg-[#f7b928]/20 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit"))))))))), /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary mb-4 flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "school"), "Atividades (", (editPlanData.atividades || []).length, ")"), /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, (editPlanData.atividades || []).map((atv, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "border-l-4 border-primary bg-accent/30 rounded-xl border border-border p-5 space-y-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold text-primary uppercase tracking-wider"
  }, "Atividade ", idx + 1)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1"
  }, "T\xEDtulo"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: atv.titulo || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'titulo'),
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('atividades', `Título - Atividade ${idx + 1}`, atv.titulo, 'input', idx, 'titulo'),
    className: "p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1"
  }, "Vis\xE3o Geral"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: 2,
    value: atv.visao_geral || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'visao_geral'),
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('atividades', `Visão Geral - Atividade ${idx + 1}`, atv.visao_geral, 'textarea', idx, 'visao_geral'),
    className: "p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit"))), summarizerSupported === true && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 mt-1.5 flex-wrap"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => resumirCampo(atv.visao_geral || '', 'Visão geral de atividade de plano de aula', valor => handleEditPlanFieldChange('atividades', valor, idx, 'visao_geral'), undo => setUndoAtividadeVisao({
      idx,
      ...undo
    })),
    disabled: isSummarizing,
    className: "px-3 py-1.5 rounded-full border border-border text-[11px] font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `material-symbols-outlined text-[14px] ${isSummarizing ? 'animate-spin' : ''}`
  }, "auto_awesome"), /*#__PURE__*/React.createElement("span", null, isSummarizing ? 'Resumindo...' : 'Resumir com IA')), undoAtividadeVisao && undoAtividadeVisao.idx === idx && atv.visao_geral === undoAtividadeVisao.applied && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      handleEditPlanFieldChange('atividades', undoAtividadeVisao.original, idx, 'visao_geral');
      setUndoAtividadeVisao(null);
      setSummaryNotice('');
    },
    className: "px-3 py-1.5 rounded-full border border-border text-[11px] font-semibold text-muted-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "undo"), /*#__PURE__*/React.createElement("span", null, "Desfazer resumo")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1"
  }, "Descri\xE7\xE3o Detalhada"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: 4,
    value: atv.descricao || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'descricao'),
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('atividades', `Descrição - Atividade ${idx + 1}`, atv.descricao, 'textarea', idx, 'descricao'),
    className: "p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit")))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1"
  }, "Equ\xEDvoco Comum"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: 2,
    value: atv.equivoco_comum || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'equivoco_comum'),
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('atividades', `Equívoco - Atividade ${idx + 1}`, atv.equivoco_comum, 'textarea', idx, 'equivoco_comum'),
    className: "p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1"
  }, "Diferencia\xE7\xE3o (DUA)"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: 2,
    value: atv.diferenciacao || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'diferenciacao'),
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('atividades', `Diferenciação - Atividade ${idx + 1}`, atv.diferenciacao, 'textarea', idx, 'diferenciacao'),
    className: "p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit"))))))))), /*#__PURE__*/React.createElement("div", {
    className: "bg-card rounded-2xl border border-border p-6"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary mb-4 flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "assignment"), "Avalia\xE7\xE3o / Ticket de Sa\xEDda"), /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1.5"
  }, "Tarefa"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: 3,
    value: editPlanData.avaliacao?.tarefa || '',
    onChange: e => handleEditPlanFieldChange('avaliacao.tarefa', e.target.value),
    className: "flex-1 bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('avaliacao.tarefa', 'Tarefa de Avaliação', editPlanData.avaliacao?.tarefa, 'textarea'),
    className: "p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-muted-foreground mb-1.5"
  }, "Resposta Exemplar"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("textarea", {
    rows: 3,
    value: editPlanData.avaliacao?.resposta_exemplar || '',
    onChange: e => handleEditPlanFieldChange('avaliacao.resposta_exemplar', e.target.value),
    className: "flex-1 bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenFieldModal('avaliacao.resposta_exemplar', 'Resposta Exemplar', editPlanData.avaliacao?.resposta_exemplar, 'textarea'),
    className: "p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "edit")))))), /*#__PURE__*/React.createElement("section", {
    "aria-label": "Habilidades BNCC vinculadas",
    className: "px-1 py-2"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "font-bold text-sm text-primary mb-3 flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "menu_book"), "Habilidades BNCC"), (editPlanData.habilidades || []).length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Nenhuma habilidade vinculada a este plano.") : /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-2"
  }, (editPlanData.habilidades || []).map((h, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "inline-flex items-center gap-1.5 bg-accent border border-border rounded-full px-3 py-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold text-primary font-mono"
  }, h.codigo || h))))), /*#__PURE__*/React.createElement("div", {
    className: "flex justify-end gap-3 pb-8"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setEditPlanData(null);
      setCurrentView('lesson_plan');
    },
    className: "px-5 py-3 rounded-full border border-border text-sm font-semibold text-foreground hover:bg-muted transition cursor-pointer"
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: handleSaveFullEdit,
    className: "px-6 py-3 rounded-full bg-primary text-primary-foreground text-sm font-bold transition hover:brightness-110 flex items-center gap-2 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "save"), "Salvar Altera\xE7\xF5es")))));
};
