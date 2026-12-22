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
        notifySummary('Resumo indisponível neste navegador');
      }
    } catch (err) {
      notifySummary('Resumo indisponível neste navegador');
    } finally {
      setIsSummarizing(false);
    }
  };
  const assinaturaCesta = JSON.stringify(editPlanData && (editPlanData.habilidades || editPlanData.skill_codes || editPlanData.basket) || []);
  React.useEffect(() => {
    if (!editPlanData) return;
    setDirty(true);
  }, [editPlanData]);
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
  if (!editPlanData) {
    return /*#__PURE__*/React.createElement(window.PlanState, {
      kind: "error",
      title: "Plano n\xE3o encontrado",
      message: "O plano selecionado n\xE3o existe mais. Volte \xE0 lista e abra outro plano.",
      icon: "warning"
    });
  }
  return /*#__PURE__*/React.createElement("div", {
    key: "edit-plan-view",
    className: "w-full flex flex-col min-h-screen bg-background"
  }, /*#__PURE__*/React.createElement(window.PlanPageHeader, {
    icon: "note-pencil",
    title: "Editor do Plano de Aula",
    subtitle: "Edite cada campo diretamente ou use IA para refinar",
    badge: dirty ? 'Não salvo' : null,
    variant: "editor",
    onBack: () => {
      setEditPlanData(null);
      setCurrentView('lesson_plan');
    },
    actions: /*#__PURE__*/React.createElement(window.PlanActions, {
      align: "start"
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => {
        setIsSaving(true);
        setSaveStatus('saving');
        Promise.resolve(handleSaveFullEdit()).then(() => {
          setSaveStatus('saved');
          setDirty(false);
          if (typeof showNotification === 'function') showNotification('Alterações salvas com sucesso');
          setTimeout(() => {
            setSaveStatus('idle');
            setIsSaving(false);
          }, 2000);
        }).catch(() => {
          setSaveStatus('idle');
          setIsSaving(false);
        });
      },
      disabled: isSaving,
      className: "plan-btn plan-btn--primary",
      "aria-label": "Salvar Altera\xE7\xF5es"
    }, saveStatus === 'saved' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "check"
    }), "Salvo") : saveStatus === 'saving' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px] animate-spin",
      "data-icon": "loader-circle"
    }), "Salvando\u2026") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "floppy-disk"
    }), "Salvar Altera\xE7\xF5es")))
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 px-4 sm:px-8 py-6 flex justify-center"
  }, /*#__PURE__*/React.createElement("div", {
    className: "max-w-[900px] w-full space-y-8"
  }, /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group"
  }, /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__header"
  }, /*#__PURE__*/React.createElement("span", {
    className: "plan-section-group__icon",
    "data-icon": "info"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "plan-section-group__eyebrow"
  }, "Bloco 1 \xB7 Identifica\xE7\xE3o"), /*#__PURE__*/React.createElement("h2", {
    className: "plan-section-group__title"
  }, "Identifica\xE7\xE3o do plano"))), /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__body"
  }, /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Informa\xE7\xF5es Gerais",
    icon: "info"
  }, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Tema / T\xEDtulo da Aula",
    htmlFor: "edit-tema",
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": "Editar Tema / T\xEDtulo da Aula no editor completo",
      onClick: () => handleOpenFieldModal('tema', 'Tema / Título da Aula', editPlanData.tema, 'input')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("input", {
    id: "edit-tema",
    type: "text",
    value: editPlanData.tema || '',
    onChange: e => handleEditPlanFieldChange('tema', e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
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
  }].map(f => /*#__PURE__*/React.createElement(window.PlanField, {
    key: f.key,
    label: f.label,
    htmlFor: `edit-${f.key}`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar ${f.label} no editor completo`,
      onClick: () => handleOpenFieldModal(f.key, f.label, editPlanData[f.key], 'input')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("input", {
    id: `edit-${f.key}`,
    type: "text",
    value: editPlanData[f.key] || '',
    onChange: e => handleEditPlanFieldChange(f.key, e.target.value)
  }))))))), /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group"
  }, /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__header"
  }, /*#__PURE__*/React.createElement("span", {
    className: "plan-section-group__icon",
    "data-icon": "calendar"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "plan-section-group__eyebrow"
  }, "Bloco 2 \xB7 Planejamento"), /*#__PURE__*/React.createElement("h2", {
    className: "plan-section-group__title"
  }, "O que ser\xE1 necess\xE1rio antes da aula"))), /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__body"
  }, /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Vis\xE3o Geral da Aula",
    icon: "eye"
  }, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Vis\xE3o Geral da Aula",
    htmlFor: "edit-visao-geral",
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": "Editar Vis\xE3o Geral da Aula no editor completo",
      onClick: () => handleOpenFieldModal('visao_geral', 'Visão Geral da Aula', editPlanData.visao_geral, 'textarea')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: "edit-visao-geral",
    rows: 4,
    value: editPlanData.visao_geral || '',
    onChange: e => handleEditPlanFieldChange('visao_geral', e.target.value)
  })), summarizerSupported === true && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 mt-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => resumirCampo(editPlanData.visao_geral || '', 'Visão geral do plano de aula', valor => handleEditPlanFieldChange('visao_geral', valor), setUndoVisaoGeral),
    disabled: isSummarizing,
    className: "px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `app-icon text-[14px] ${isSummarizing ? 'animate-spin' : ''}`,
    "data-icon": "magic-wand"
  }), /*#__PURE__*/React.createElement("span", null, isSummarizing ? 'Resumindo...' : 'Resumir com IA')), undoVisaoGeral && editPlanData.visao_geral === undoVisaoGeral.applied && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      handleEditPlanFieldChange('visao_geral', undoVisaoGeral.original);
      setUndoVisaoGeral(null);
      setSummaryNotice('');
    },
    className: "px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[14px]",
    "data-icon": "arrow-counter-clockwise"
  }), /*#__PURE__*/React.createElement("span", null, "Desfazer resumo"))), summaryNotice && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-2"
  }, summaryNotice)), /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Materiais Necess\xE1rios",
    icon: "package",
    actions: /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => handleEditPlanFieldChange('materiais_necessarios', [...(editPlanData.materiais_necessarios || []), '']),
      className: "px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "plus"
    }), "Adicionar")
  }, /*#__PURE__*/React.createElement("div", {
    className: "space-y-2"
  }, (editPlanData.materiais_necessarios || []).length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "es-card"
  }, /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "empty",
    title: "Nenhum material informado",
    message: "Use \"Adicionar\" para registrar o primeiro item.",
    icon: "package"
  })), (editPlanData.materiais_necessarios || []).map((item, idx) => /*#__PURE__*/React.createElement("div", {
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
    className: "app-icon text-[16px]",
    "data-icon": "x"
  })))))), /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Prepara\xE7\xE3o Necess\xE1ria",
    icon: "list-checks",
    actions: /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => handleEditPlanFieldChange('preparacao_necessaria', [...(editPlanData.preparacao_necessaria || []), '']),
      className: "px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "plus"
    }), "Adicionar")
  }, /*#__PURE__*/React.createElement("div", {
    className: "space-y-2"
  }, (editPlanData.preparacao_necessaria || []).length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "es-card"
  }, /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "empty",
    title: "Nenhuma prepara\xE7\xE3o registrada",
    message: "Use \"Adicionar\" para listar o que preparar antes da aula.",
    icon: "list-checks"
  })), (editPlanData.preparacao_necessaria || []).map((item, idx) => /*#__PURE__*/React.createElement("div", {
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
    className: "app-icon text-[16px]",
    "data-icon": "x"
  })))))), /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Recursos Digitais & Sugest\xF5es",
    icon: "devices"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-end gap-2 mb-3 flex-wrap"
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
    className: "app-icon text-[14px]",
    "data-icon": "plus"
  }), "Adicionar"), /*#__PURE__*/React.createElement("select", {
    value: novoRecursoId,
    onChange: adicionarRecurso,
    "aria-label": "Adicionar recurso digital do cat\xE1logo",
    className: "bg-input border border-border rounded-full px-3 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer max-w-[280px]"
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, opcoesVisiveis.length > 0 ? 'Selecione um recurso…' : opcoesRecursos.length > 0 ? 'Nenhum recurso encontrado' : 'Catálogo indisponível'), opcoesVisiveis.map(item => /*#__PURE__*/React.createElement("option", {
    key: item.id,
    value: item.id
  }, `${rotuloRecurso(item.tipo)} · ${item.titulo}`)))), /*#__PURE__*/React.createElement("div", {
    className: "space-y-2"
  }, recursosAtuais.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "es-card"
  }, /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "empty",
    title: "Nenhum recurso digital neste plano",
    message: "Selecione um item do cat\xE1logo no campo acima para anexar.",
    icon: "devices"
  })), recursosAtuais.map((recurso, idx) => /*#__PURE__*/React.createElement("div", {
    key: recurso.id || idx,
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px] text-primary shrink-0 mt-2",
    "data-icon": iconeRecurso(recurso.tipo)
  }), /*#__PURE__*/React.createElement("div", {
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
    className: "app-icon text-[16px]",
    "data-icon": "x"
  }))), recurso.descricao && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-1 leading-relaxed"
  }, recurso.descricao), recurso.dica_professor && /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] italic text-muted-foreground mt-1"
  }, "Dica para o professor: ", recurso.dica_professor), recurso.dica_aluno && /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] italic text-muted-foreground mt-1"
  }, "Dica para o aluno: ", recurso.dica_aluno), recurso.fonte && /*#__PURE__*/React.createElement("p", {
    className: "text-[10px] text-muted-foreground mt-1"
  }, "Fonte: ", recurso.fonte)))))))), /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group"
  }, /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__header"
  }, /*#__PURE__*/React.createElement("span", {
    className: "plan-section-group__icon",
    "data-icon": "play-circle"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "plan-section-group__eyebrow"
  }, "Bloco 3 \xB7 Execu\xE7\xE3o"), /*#__PURE__*/React.createElement("h2", {
    className: "plan-section-group__title"
  }, "O que acontece em sala de aula"))), /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__body"
  }, /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Equ\xEDvocos Comuns",
    icon: "warning"
  }, (editPlanData.equivocos_comuns || []).length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "es-card"
  }, /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "empty",
    title: "Nenhum equ\xEDvoco mapeado",
    message: "Registre os equ\xEDvocos recorrentes da turma e onde abord\xE1-los.",
    icon: "warning"
  })), /*#__PURE__*/React.createElement("div", {
    className: "space-y-3"
  }, (editPlanData.equivocos_comuns || []).map((eq, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "rounded-xl border border-border p-4 space-y-3",
    style: {
      backgroundColor: 'color-mix(in srgb, var(--accent-warning) 10%, transparent)',
      borderColor: 'color-mix(in srgb, var(--accent-warning) 30%, transparent)'
    }
  }, /*#__PURE__*/React.createElement(window.PlanField, {
    label: `Equívoco ${idx + 1}`,
    htmlFor: `edit-equivoco-${idx}`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar Equívoco ${idx + 1} no editor completo`,
      onClick: () => handleOpenFieldModal(`equivocos_comuns.${idx}.equivoco`, `Equívoco #${idx + 1}`, eq.equivoco, 'textarea')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: `edit-equivoco-${idx}`,
    rows: 2,
    value: eq.equivoco || '',
    onChange: e => handleEditPlanFieldChange(`equivocos_comuns.${idx}.equivoco`, e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Onde Abordar",
    htmlFor: `edit-equivoco-onde-${idx}`
  }, /*#__PURE__*/React.createElement("input", {
    id: `edit-equivoco-onde-${idx}`,
    type: "text",
    value: eq.onde_abordar || '',
    onChange: e => handleEditPlanFieldChange(`equivocos_comuns.${idx}.onde_abordar`, e.target.value)
  })), /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Estrat\xE9gias",
    htmlFor: `edit-equivoco-estrategias-${idx}`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar Estratégias de equívoco ${idx + 1} no editor completo`,
      onClick: () => handleOpenFieldModal(`equivocos_comuns.${idx}.estrategias`, `Estratégias #${idx + 1}`, eq.estrategias, 'textarea')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("input", {
    id: `edit-equivoco-estrategias-${idx}`,
    type: "text",
    value: eq.estrategias || '',
    onChange: e => handleEditPlanFieldChange(`equivocos_comuns.${idx}.estrategias`, e.target.value)
  }))))))), /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Atividades",
    icon: "graduation-cap"
  }, (editPlanData.atividades || []).length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "es-card"
  }, /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "empty",
    title: "Nenhuma atividade registrada",
    message: "Use \"Adicionar\" para criar a primeira atividade do plano.",
    icon: "graduation-cap"
  })), /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, (editPlanData.atividades || []).map((atv, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "border-l-4 border-primary bg-accent/30 rounded-xl border border-border p-5 space-y-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold text-primary uppercase tracking-wider"
  }, "Atividade ", idx + 1)), /*#__PURE__*/React.createElement(window.PlanField, {
    label: "T\xEDtulo",
    htmlFor: `edit-atv-${idx}-titulo`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar Título da Atividade ${idx + 1} no editor completo`,
      onClick: () => handleOpenFieldModal('atividades', `Título - Atividade ${idx + 1}`, atv.titulo, 'input', idx, 'titulo')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("input", {
    id: `edit-atv-${idx}-titulo`,
    type: "text",
    value: atv.titulo || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'titulo')
  })), /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Vis\xE3o Geral",
    htmlFor: `edit-atv-${idx}-visao`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar Visão Geral da Atividade ${idx + 1} no editor completo`,
      onClick: () => handleOpenFieldModal('atividades', `Visão Geral - Atividade ${idx + 1}`, atv.visao_geral, 'textarea', idx, 'visao_geral')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: `edit-atv-${idx}-visao`,
    rows: 2,
    value: atv.visao_geral || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'visao_geral')
  })), summarizerSupported === true && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 flex-wrap"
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
    className: `app-icon text-[14px] ${isSummarizing ? 'animate-spin' : ''}`,
    "data-icon": "magic-wand"
  }), /*#__PURE__*/React.createElement("span", null, isSummarizing ? 'Resumindo...' : 'Resumir com IA')), undoAtividadeVisao && undoAtividadeVisao.idx === idx && atv.visao_geral === undoAtividadeVisao.applied && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      handleEditPlanFieldChange('atividades', undoAtividadeVisao.original, idx, 'visao_geral');
      setUndoAtividadeVisao(null);
      setSummaryNotice('');
    },
    className: "px-3 py-1.5 rounded-full border border-border text-[11px] font-semibold text-muted-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[14px]",
    "data-icon": "arrow-counter-clockwise"
  }), /*#__PURE__*/React.createElement("span", null, "Desfazer resumo"))), /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Descri\xE7\xE3o Detalhada",
    htmlFor: `edit-atv-${idx}-descricao`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar Descrição da Atividade ${idx + 1} no editor completo`,
      onClick: () => handleOpenFieldModal('atividades', `Descrição - Atividade ${idx + 1}`, atv.descricao, 'textarea', idx, 'descricao')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: `edit-atv-${idx}-descricao`,
    rows: 4,
    value: atv.descricao || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'descricao')
  })), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Equ\xEDvoco Comum",
    htmlFor: `edit-atv-${idx}-equivoco`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar Equívoco da Atividade ${idx + 1} no editor completo`,
      onClick: () => handleOpenFieldModal('atividades', `Equívoco - Atividade ${idx + 1}`, atv.equivoco_comum, 'textarea', idx, 'equivoco_comum')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: `edit-atv-${idx}-equivoco`,
    rows: 2,
    value: atv.equivoco_comum || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'equivoco_comum')
  })), /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Diferencia\xE7\xE3o (DUA)",
    htmlFor: `edit-atv-${idx}-diferenciacao`,
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": `Editar Diferenciação DUA da Atividade ${idx + 1} no editor completo`,
      onClick: () => handleOpenFieldModal('atividades', `Diferenciação - Atividade ${idx + 1}`, atv.diferenciacao, 'textarea', idx, 'diferenciacao')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: `edit-atv-${idx}-diferenciacao`,
    rows: 2,
    value: atv.diferenciacao || '',
    onChange: e => handleEditPlanFieldChange('atividades', e.target.value, idx, 'diferenciacao')
  }))))))))), /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group"
  }, /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__header"
  }, /*#__PURE__*/React.createElement("span", {
    className: "plan-section-group__icon",
    "data-icon": "clipboard-text"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "plan-section-group__eyebrow"
  }, "Bloco 4 \xB7 Avalia\xE7\xE3o"), /*#__PURE__*/React.createElement("h2", {
    className: "plan-section-group__title"
  }, "Como voc\xEA vai avaliar a aprendizagem"))), /*#__PURE__*/React.createElement("div", {
    className: "plan-section-group__body"
  }, /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Avalia\xE7\xE3o / Ticket de Sa\xEDda",
    icon: "clipboard-text"
  }, /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Tarefa",
    htmlFor: "edit-avaliacao-tarefa",
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": "Editar Tarefa de Avalia\xE7\xE3o no editor completo",
      onClick: () => handleOpenFieldModal('avaliacao.tarefa', 'Tarefa de Avaliação', editPlanData.avaliacao?.tarefa, 'textarea')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: "edit-avaliacao-tarefa",
    rows: 3,
    value: editPlanData.avaliacao?.tarefa || '',
    onChange: e => handleEditPlanFieldChange('avaliacao.tarefa', e.target.value)
  })), /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Resposta Exemplar",
    htmlFor: "edit-avaliacao-resposta",
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "plan-field__action-btn plan-hit",
      "aria-label": "Editar Resposta Exemplar no editor completo",
      onClick: () => handleOpenFieldModal('avaliacao.resposta_exemplar', 'Resposta Exemplar', editPlanData.avaliacao?.resposta_exemplar, 'textarea')
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "pencil"
    }), "Editar")
  }, /*#__PURE__*/React.createElement("textarea", {
    id: "edit-avaliacao-resposta",
    rows: 3,
    value: editPlanData.avaliacao?.resposta_exemplar || '',
    onChange: e => handleEditPlanFieldChange('avaliacao.resposta_exemplar', e.target.value)
  })))), /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Habilidades BNCC",
    icon: "book-open"
  }, (editPlanData.habilidades || []).length === 0 ? /*#__PURE__*/React.createElement("div", {
    className: "es-card"
  }, /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "empty",
    title: "Nenhuma habilidade vinculada",
    message: "Vincule habilidades BNCC ao plano na tela de Novo Plano.",
    icon: "book-open"
  })) : /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-2 pt-3"
  }, (editPlanData.habilidades || []).map((h, idx) => {
    const codigoHab = h.codigo || h;
    const slug = typeof window.EixoTheme !== 'undefined' && typeof window.EixoTheme.doCodigo === 'function' ? window.EixoTheme.doCodigo(codigoHab) : null;
    const eixo = slug ? window.EixoTheme.lista().find(e => e.slug === slug) : null;
    const chipClass = slug ? 'bncc-chip--' + slug : 'bncc-chip--outro';
    return /*#__PURE__*/React.createElement("div", {
      key: idx,
      className: `bncc-chip ${chipClass}`,
      title: eixo ? 'Eixo: ' + eixo.nome : undefined
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-xs font-bold text-primary font-mono"
    }, codigoHab));
  }))))), /*#__PURE__*/React.createElement(window.PlanActions, {
    align: "end"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setEditPlanData(null);
      setCurrentView('lesson_plan');
    },
    className: "plan-btn"
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setIsSaving(true);
      setSaveStatus('saving');
      Promise.resolve(handleSaveFullEdit()).then(() => {
        setSaveStatus('saved');
        setDirty(false);
        if (typeof showNotification === 'function') showNotification('Alterações salvas com sucesso');
        setTimeout(() => {
          setSaveStatus('idle');
          setIsSaving(false);
        }, 2000);
      }).catch(() => {
        setSaveStatus('idle');
        setIsSaving(false);
      });
    },
    disabled: isSaving,
    className: "plan-btn plan-btn--primary",
    "aria-label": "Salvar Altera\xE7\xF5es"
  }, saveStatus === 'saved' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "check"
  }), "Salvo") : saveStatus === 'saving' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px] animate-spin",
    "data-icon": "loader-circle"
  }), "Salvando\u2026") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "floppy-disk"
  }), "Salvar Altera\xE7\xF5es"))))));
};
