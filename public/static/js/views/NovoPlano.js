"use strict";

window.NovoPlano = function NovoPlano({
  setCurrentView,
  handleGeneratePlan,
  novoPlanoForm,
  setNovoPlanoForm,
  classesList,
  setBasket,
  basket,
  toggleBasket,
  showNotification,
  setTurmaDescricao,
  getDurationInfo,
  getMethodologyInfo,
  getBloomInfo,
  isDurationDropdownOpen,
  setIsDurationDropdownOpen,
  isMethodologyDropdownOpen,
  setIsMethodologyDropdownOpen,
  isBloomDropdownOpen,
  setIsBloomDropdownOpen,
  DURATION_PRESETS,
  MACRO_ABORDAGENS,
  BLOOM_LEVELS,
  ragDocName,
  ragDocText,
  ragDocPages,
  ragDocTables,
  isUploadingRag,
  handleFileUpload,
  handleRemoveRagDoc,
  setIsRagPreviewOpen,
  objectivesApproved,
  handleGenerateObjectives,
  isGeneratingObjectives,
  sugestedObjectives,
  setSugestedObjectives,
  objectivesFeedback,
  setObjectivesFeedback,
  turmaDescricao,
  isGenerating,
  generatingStep,
  allLocalSkills,
  ragUploadProgress,
  temaAtualidadeContexto,
  onRemoverTemaAtualidade
}) {
  const bloomLevels = BLOOM_LEVELS && BLOOM_LEVELS.length > 0 ? BLOOM_LEVELS : window.BLOOM_LEVELS || [];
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
    return catalogoSkills.filter(s => skillMatch.matchAno(s, serieAtual)).slice().sort((a, b) => String(a.codigo || '').localeCompare(String(b.codigo || '')));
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
    setNovoPlanoForm(prev => ({
      ...prev,
      disciplina: opcoesComponente[0]
    }));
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
    const normalizar = valor => window.normComp ? window.normComp(valor) : valor || '';
    if (!disciplinaDerivada || normalizar(disciplinaAtual) === normalizar(disciplinaDerivada)) {
      avisoDivergenciaRef.current = '';
      return;
    }
    if (opcoesComponente.length > 0 && opcoesComponente.indexOf(disciplinaDerivada) === -1) return;
    if (!novoPlanoForm.disciplinaTouched) {
      avisoDivergenciaRef.current = '';
      setNovoPlanoForm(prev => prev.disciplina === disciplinaDerivada ? prev : {
        ...prev,
        disciplina: disciplinaDerivada
      });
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
    const habilidadesDaCesta = (basket || []).map(codigo => catalogoSkills.find(s => s && s.codigo === codigo)).filter(Boolean);
    if (habilidadesDaCesta.length === 0) {
      if (showNotification) showNotification('Selecione uma habilidade primeiro');
      return;
    }
    const {
      buildConnectorQuery,
      rankConnectorCandidates,
      windowSuggestions,
      CONNECTOR_WINDOW
    } = window;
    if (typeof buildConnectorQuery !== 'function' || typeof rankConnectorCandidates !== 'function' || typeof windowSuggestions !== 'function') {
      if (showNotification) showNotification('Erro ao buscar sugestões');
      return;
    }
    setIsSuggestOpen(true);
    setSuggestError('');
    setSuggestLoading(true);
    try {
      const {
        params
      } = buildConnectorQuery(habilidadesDaCesta, novoPlanoForm);
      const res = await fetch('/api/semantic-search?' + new URLSearchParams(params).toString());
      if (!res.ok) throw new Error('Erro na busca');
      const data = await res.json();
      const results = Array.isArray(data) ? data : data.results || data.items || [];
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
  const adicionarSugestao = codigo => {
    if (!codigo) return;
    cestaMudouPeloConectorRef.current = true;
    toggleBasket(codigo);
    setSuggestedSkills(prev => prev.filter(entry => {
      const skill = entry && entry.skill ? entry.skill : entry;
      return String(skill && (skill.codigo || skill.code || skill.id) || '') !== codigo;
    }));
    setSuggestPool(prev => prev.filter(entry => {
      const skill = entry && entry.skill ? entry.skill : entry;
      return String(skill && (skill.codigo || skill.code || skill.id) || '') !== codigo;
    }));
  };
  const adicionarTodasSugestoes = () => {
    cestaMudouPeloConectorRef.current = true;
    (suggestedSkills || []).forEach(entry => {
      const skill = entry && entry.skill ? entry.skill : entry;
      const codigo = String(skill && (skill.codigo || skill.code || skill.id) || '');
      if (codigo) toggleBasket(codigo);
    });
    setSuggestedSkills([]);
    setSuggestPool([]);
    setIsSuggestOpen(false);
  };
  return /*#__PURE__*/React.createElement("div", {
    key: "novo-plano-view",
    className: "max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8"
  }, /*#__PURE__*/React.createElement(window.PlanPageHeader, {
    eyebrow: "IA Pedagogica Especializada",
    title: "Gerador de Plano de Aula Inteligente",
    subtitle: "Preencha os dados essenciais da aula.",
    icon: "sparkle",
    badge: "BNCC",
    onBack: () => setCurrentView('saved_plans'),
    children: /*#__PURE__*/React.createElement("span", {
      className: "plan-header-meta"
    }, "COMPONENTE \xB7 S\xC9RIE \xB7 DURA\xC7\xC3O")
  }), temaAtualidadeContexto && /*#__PURE__*/React.createElement("section", {
    className: "tema-atualidade-contexto",
    "aria-label": "Tema de atualidades no contexto da gera\xE7\xE3o"
  }, /*#__PURE__*/React.createElement("h3", null, "Tema de atualidades: ", temaAtualidadeContexto.titulo), /*#__PURE__*/React.createElement("p", null, temaAtualidadeContexto.resumo), /*#__PURE__*/React.createElement("p", null, "Fonte:", ' ', /*#__PURE__*/React.createElement("a", {
    href: temaAtualidadeContexto.fonte_url,
    target: "_blank",
    rel: "noopener noreferrer"
  }, temaAtualidadeContexto.fonte_nome), temaAtualidadeContexto.fonte_publicado_em ? ` · publicado em ${window.TemasAtualidades ? window.TemasAtualidades.formatarData(temaAtualidadeContexto.fonte_publicado_em) : temaAtualidadeContexto.fonte_publicado_em}` : '', ' ', "\u2014 a fonte entra citada no contexto da gera\xE7\xE3o, sem chamada extra de IA."), temaAtualidadeContexto.sensibilidade === 'revisao-obrigatoria' && /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Tema sens\xEDvel \u2014 revis\xE3o obrigat\xF3ria antes de usar em sala.")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "tema-atualidade-remover",
    onClick: () => onRemoverTemaAtualidade && onRemoverTemaAtualidade()
  }, "Remover tema de atualidades do contexto")), /*#__PURE__*/React.createElement("form", {
    onSubmit: handleGeneratePlan,
    className: "space-y-6"
  }, /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Contexto Escolar",
    icon: "school",
    description: "Defina o ano e componente curricular."
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 md:grid-cols-2 gap-5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "md:col-span-2 p-4 rounded-2xl bg-accent border border-border space-y-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "novo-plano-turma",
    className: "text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px] text-primary",
    "data-icon": "brain"
  }), /*#__PURE__*/React.createElement("span", null, "Vincular \xE0 Turma do Caderno Pedag\xF3gico (Sincroniza\xE7\xE3o Oficial)")), novoPlanoForm.class_id && /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold text-[#00b87a] flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-2 h-2 rounded-full bg-[#00b87a]"
  }), /*#__PURE__*/React.createElement("span", null, "Turma Vinculada"))), /*#__PURE__*/React.createElement("select", {
    id: "novo-plano-turma",
    value: novoPlanoForm.class_id || '',
    onChange: e => {
      const cid = e.target.value;
      if (!cid) {
        setNovoPlanoForm(prev => ({
          ...prev,
          class_id: '',
          class_name: ''
        }));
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
    },
    className: "w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm font-semibold text-foreground focus:ring-2 focus:ring-ring outline-none cursor-pointer transition"
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "-- Nenhuma Turma Espec\xEDfica (Plano Geral) --"), classesList.map(cls => /*#__PURE__*/React.createElement("option", {
    key: cls.id,
    value: cls.id
  }, cls.name, " \u2022 ", cls.subject, " (", cls.grade, ") - ", cls.students_count || 25, " alunos"))), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Ao selecionar uma turma cadastrada, a s\xE9rie, disciplina, perfil de inclus\xE3o DUA e habilidades s\xE3o preenchidos automaticamente.")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Etapa / Ano Escolar",
    htmlFor: "serie"
  }, /*#__PURE__*/React.createElement("select", {
    value: novoPlanoForm.serie,
    onChange: e => setNovoPlanoForm({
      ...novoPlanoForm,
      serie: e.target.value
    })
  }, /*#__PURE__*/React.createElement("optgroup", {
    label: "Educa\xE7\xE3o Infantil"
  }, /*#__PURE__*/React.createElement("option", {
    value: "Beb\xEAs (0 a 1 ano e 6 meses)"
  }, "Beb\xEAs (0 a 1 ano e 6 meses)"), /*#__PURE__*/React.createElement("option", {
    value: "Crian\xE7as bem pequenas (1 a 3 anos)"
  }, "Crian\xE7as bem pequenas (1 a 3 anos)"), /*#__PURE__*/React.createElement("option", {
    value: "Crian\xE7as pequenas (4 a 5 anos)"
  }, "Crian\xE7as pequenas (4 a 5 anos)")), /*#__PURE__*/React.createElement("optgroup", {
    label: "Ensino Fundamental - Anos Iniciais"
  }, /*#__PURE__*/React.createElement("option", {
    value: "1\xBA Ano - Ensino Fundamental"
  }, "1\xBA Ano - Ensino Fundamental"), /*#__PURE__*/React.createElement("option", {
    value: "2\xBA Ano - Ensino Fundamental"
  }, "2\xBA Ano - Ensino Fundamental"), /*#__PURE__*/React.createElement("option", {
    value: "3\xBA Ano - Ensino Fundamental"
  }, "3\xBA Ano - Ensino Fundamental"), /*#__PURE__*/React.createElement("option", {
    value: "4\xBA Ano - Ensino Fundamental"
  }, "4\xBA Ano - Ensino Fundamental"), /*#__PURE__*/React.createElement("option", {
    value: "5\xBA Ano - Ensino Fundamental"
  }, "5\xBA Ano - Ensino Fundamental")), /*#__PURE__*/React.createElement("optgroup", {
    label: "Ensino Fundamental - Anos Finais"
  }, /*#__PURE__*/React.createElement("option", {
    value: "6\xBA Ano - Ensino Fundamental"
  }, "6\xBA Ano - Ensino Fundamental"), /*#__PURE__*/React.createElement("option", {
    value: "7\xBA Ano - Ensino Fundamental"
  }, "7\xBA Ano - Ensino Fundamental"), /*#__PURE__*/React.createElement("option", {
    value: "8\xBA Ano - Ensino Fundamental"
  }, "8\xBA Ano - Ensino Fundamental"), /*#__PURE__*/React.createElement("option", {
    value: "9\xBA Ano - Ensino Fundamental"
  }, "9\xBA Ano - Ensino Fundamental")), /*#__PURE__*/React.createElement("optgroup", {
    label: "Ensino M\xE9dio"
  }, /*#__PURE__*/React.createElement("option", {
    value: "1\xAA S\xE9rie - Ensino M\xE9dio"
  }, "1\xAA S\xE9rie - Ensino M\xE9dio"), /*#__PURE__*/React.createElement("option", {
    value: "2\xAA S\xE9rie - Ensino M\xE9dio"
  }, "2\xAA S\xE9rie - Ensino M\xE9dio"), /*#__PURE__*/React.createElement("option", {
    value: "3\xAA S\xE9rie - Ensino M\xE9dio"
  }, "3\xAA S\xE9rie - Ensino M\xE9dio"))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Componente Curricular",
    htmlFor: "disciplina"
  }, /*#__PURE__*/React.createElement("select", {
    value: disciplinaAtual,
    onChange: e => setNovoPlanoForm({
      ...novoPlanoForm,
      disciplina: e.target.value,
      disciplinaTouched: true
    })
  }, opcoesComponente.length === 0 ? /*#__PURE__*/React.createElement("option", {
    value: ""
  }, disciplinaAtual || 'derivado da habilidade') : /*#__PURE__*/React.createElement(React.Fragment, null, !disciplinaAtual && /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "derivado da habilidade"), opcoesComponente.map(comp => /*#__PURE__*/React.createElement("option", {
    key: comp,
    value: comp
  }, comp)))))), /*#__PURE__*/React.createElement("div", {
    className: "md:col-span-2"
  }, /*#__PURE__*/React.createElement(window.PlanField, {
    label: "Tema da Aula",
    htmlFor: "tema"
  }, /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: novoPlanoForm.tema,
    onChange: e => setNovoPlanoForm({
      ...novoPlanoForm,
      tema: e.target.value
    }),
    placeholder: "Ex: Introdu\xE7\xE3o a Algoritmos e Resolu\xE7\xE3o de Problemas",
    required: true
  }))))), /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Habilidades BNCC & RN",
    icon: "bookmark",
    description: "C\xF3digos selecionados para ancorar este plano."
  }, /*#__PURE__*/React.createElement("div", {
    className: "catalogo-actions"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsSkillsCatalogOpen(!isSkillsCatalogOpen),
    "aria-haspopup": "dialog",
    "aria-expanded": isSkillsCatalogOpen,
    className: "btn-catalogo-primary"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": isSkillsCatalogOpen ? 'close' : 'content_paste'
  }), /*#__PURE__*/React.createElement("span", null, isSkillsCatalogOpen ? 'Fechar catálogo' : 'Catálogo completo')), /*#__PURE__*/React.createElement("button", {
    type: "button",
    ref: suggestButtonRef,
    "aria-haspopup": "dialog",
    "aria-expanded": isSuggestOpen,
    onClick: () => {
      carregarSugestoes();
    },
    className: "btn-conector-computacao"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "hub"
  }), /*#__PURE__*/React.createElement("span", null, "Conector Transversal Computa\xE7\xE3o"))), /*#__PURE__*/React.createElement(window.Dropdown, {
    open: isSkillsDropdownOpen,
    onToggle: () => setIsSkillsDropdownOpen(!isSkillsDropdownOpen),
    onClose: () => setIsSkillsDropdownOpen(false),
    menuLabel: "Selecionar habilidades da BNCC",
    menuClassName: "absolute z-50 left-0 right-0 top-full mt-2 bg-popover border border-border rounded-2xl shadow-card p-2 max-h-[420px] overflow-y-auto dropdown-scroll pr-1.5",
    renderTrigger: ({
      ref,
      expanded,
      toggle
    }) => /*#__PURE__*/React.createElement("button", {
      ref: ref,
      type: "button",
      onClick: toggle,
      "aria-expanded": expanded,
      "aria-haspopup": "listbox",
      className: "w-full flex items-center justify-between gap-3 bg-input border border-dashed border-border rounded-xl px-4 py-3 text-sm text-foreground hover:border-primary/50 hover:bg-accent transition-all"
    }, /*#__PURE__*/React.createElement("span", {
      className: "flex items-center gap-2 min-w-0"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[18px] text-primary",
      "data-icon": "plus-circle"
    }), /*#__PURE__*/React.createElement("span", {
      className: "font-semibold truncate"
    }, "Adicionar habilidades")), /*#__PURE__*/React.createElement("span", {
      className: "shrink-0 flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-accent text-primary border border-border"
    }, catalogoSkills.length === 0 ? 'carregando…' : `${habilidadesFiltradas.length} disponíveis`))
  }, !etapaAtual ? /*#__PURE__*/React.createElement("div", {
    className: "p-4 text-center text-xs text-muted-foreground"
  }, "Selecione uma Etapa / Ano Escolar v\xE1lida para listar as habilidades.") : habilidadesFiltradas.length === 0 ? /*#__PURE__*/React.createElement("div", {
    className: "p-4 text-center space-y-3"
  }, catalogoSkills.length === 0 ? /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "error",
    title: "Cat\xE1logo indispon\xEDvel",
    message: "Verifique a conex\xE3o e recarregue a p\xE1gina.",
    icon: "warning"
  }) : /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Nenhuma habilidade de ", /*#__PURE__*/React.createElement("b", {
    className: "text-foreground"
  }, disciplinaAtual), " em", ' ', /*#__PURE__*/React.createElement("b", {
    className: "text-foreground"
  }, serieAtual), " no cat\xE1logo."), catalogoSkills.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setRelaxarComponente(true),
    className: "bg-primary text-primary-foreground px-4 py-2 rounded-full text-xs font-bold transition-all hover:brightness-110"
  }, "Mostrar todas da etapa/ano (", habilidadesDaEtapa.length, ")")) : /*#__PURE__*/React.createElement("div", {
    className: "space-y-1"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-2 px-2 pb-2 mb-1 border-b border-border"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] text-muted-foreground truncate"
  }, habilidadesFiltradas.length, " habilidade(s) \u2014 ", rotuloFiltro, relaxarComponente ? ' • filtro de componente relaxado' : ''), /*#__PURE__*/React.createElement("span", {
    className: "flex gap-2 shrink-0"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: adicionarVisiveis,
    className: "text-[11px] font-bold text-primary hover:underline"
  }, "+ vis\xEDveis"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: removerVisiveis,
    className: "text-[11px] font-bold text-muted-foreground hover:underline"
  }, "limpar"))), visiveis.map(skill => {
    const codigo = skill.codigo || '';
    const marcada = basket.indexOf(codigo) !== -1;
    const isRn = window.SkillOrigin.isRn(skill);
    return /*#__PURE__*/React.createElement("button", {
      key: codigo,
      type: "button",
      role: "option",
      "aria-selected": marcada,
      onClick: () => toggleBasket(codigo),
      "data-eixo": window.EixoTheme.info(skill) ? window.EixoTheme.info(skill).slug : 'none',
      className: `w-full text-left flex items-start gap-3 px-3 py-2 rounded-xl transition-colors eixo-bar ${window.EixoTheme.classe(skill)} ${marcada ? 'bg-accent' : 'hover:bg-muted'}`
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: `mt-0.5 w-4 h-4 shrink-0 rounded border flex items-center justify-center text-[10px] font-bold ${marcada ? 'bg-primary border-primary text-primary-foreground' : 'border-border bg-input'}`
    }, marcada ? '✓' : ''), /*#__PURE__*/React.createElement("span", {
      className: "flex-1 min-w-0"
    }, /*#__PURE__*/React.createElement("span", {
      className: "flex items-center gap-1.5 flex-wrap"
    }, /*#__PURE__*/React.createElement("span", {
      className: "font-mono text-[11px] font-bold text-primary"
    }, codigo), isRn && /*#__PURE__*/React.createElement("span", {
      className: "text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#00b87a]/15 text-[#00b87a]"
    }, "RN"), window.EixoTheme.info(skill) && /*#__PURE__*/React.createElement("span", {
      className: 'eixo-chip eixo--' + window.EixoTheme.info(skill).slug,
      title: 'Eixo: ' + window.EixoTheme.nome(skill)
    }, window.EixoTheme.info(skill).curto)), /*#__PURE__*/React.createElement("span", {
      className: "block text-xs text-foreground/90 mt-0.5",
      style: {
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden'
      }
    }, skill.habilidade)));
  }), habilidadesFiltradas.length > listaLimite && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setListaLimite(listaLimite + 200),
    className: "w-full text-center text-[11px] font-bold text-primary py-2 rounded-xl hover:bg-muted transition-colors"
  }, "Mostrar mais (", habilidadesFiltradas.length - listaLimite, " restantes)"))), /*#__PURE__*/React.createElement("div", null, basket.length === 0 ? /*#__PURE__*/React.createElement(window.PlanState, {
    kind: "empty",
    title: "Cesta vazia",
    message: "Nenhuma habilidade adicionada \xE0 cesta ainda.",
    icon: "sparkle",
    action: /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => setCurrentView('explorer'),
      className: "bg-primary text-primary-foreground px-4 py-2 rounded-full text-xs font-bold transition-all hover:brightness-110"
    }, "Explorar Habilidades BNCC")
  }) : /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-2 pt-1"
  }, basket.map(code => {
    const slugCesta = window.EixoTheme.doCodigo(code);
    const eixoCesta = slugCesta ? window.EixoTheme.lista().find(eixo => eixo.slug === slugCesta) : null;
    return /*#__PURE__*/React.createElement("span", {
      key: code,
      className: 'inline-flex items-center gap-1.5 bg-accent text-primary font-mono text-xs font-bold px-3 py-1.5 rounded-full border border-border ' + (slugCesta ? 'eixo--' + slugCesta : ''),
      title: eixoCesta ? 'Eixo: ' + eixoCesta.nome : undefined
    }, slugCesta && /*#__PURE__*/React.createElement("span", {
      className: "eixo-dot",
      "aria-hidden": "true"
    }), /*#__PURE__*/React.createElement("span", null, code), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => toggleBasket(code),
      className: "hover:text-destructive transition-colors inline-flex items-center justify-center",
      style: {
        width: '44px',
        height: '44px',
        margin: '-10px -14px -10px 0',
        flex: 'none'
      },
      "aria-label": 'Remover habilidade ' + code + ' da cesta'
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "x"
    })));
  })), cestaForaDoFiltro.length > 0 && /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] text-muted-foreground pt-2"
  }, cestaForaDoFiltro.length, " habilidade(s) da cesta est\xE3o fora do filtro atual de", ' ', rotuloFiltro, " \u2014 elas continuam v\xE1lidas para gerar o plano."))), /*#__PURE__*/React.createElement(window.PlanCard, {
    title: "Estrat\xE9gia Pedag\xF3gica & RAG",
    icon: "psychology",
    description: "Metodologias e upload de documentos para contexto."
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 md:grid-cols-2 gap-5"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "plan-field__label mb-2 flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px] text-[#f7b928]",
    "data-icon": "clock"
  }), "Dura\xE7\xE3o Prevista"), /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-semibold px-2 py-0.5 rounded-full bg-[#f7b928]/10 text-[#f7b928] border border-[#f7b928]/30"
  }, novoPlanoForm.duracao || 50, " min")), /*#__PURE__*/React.createElement(window.Dropdown, {
    open: isDurationDropdownOpen,
    onToggle: () => {
      setIsDurationDropdownOpen(!isDurationDropdownOpen);
      setIsMethodologyDropdownOpen(false);
      setIsBloomDropdownOpen(false);
    },
    onClose: () => setIsDurationDropdownOpen(false),
    menuLabel: "Carga hor\xE1ria",
    menuClassName: "absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg animate-in fade-in zoom-in-95 duration-150 p-2 pr-1.5 max-h-[380px] overflow-y-auto dropdown-scroll",
    renderTrigger: ({
      ref: triggerRef,
      expanded,
      toggle
    }) => {
      const currentDur = getDurationInfo(novoPlanoForm.duracao);
      return /*#__PURE__*/React.createElement("button", {
        ref: triggerRef,
        type: "button",
        "aria-haspopup": "listbox",
        "aria-expanded": expanded,
        onClick: toggle,
        className: `w-full text-left bg-input border ${isDurationDropdownOpen ? 'border-ring ring-2 ring-ring' : 'border-border hover:border-muted-foreground/40'} rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-2.5 min-w-0"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon text-[20px] text-[#f7b928] shrink-0 select-none",
        "data-icon": currentDur.icon || 'schedule'
      }), /*#__PURE__*/React.createElement("div", {
        className: "min-w-0"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-1.5"
      }, /*#__PURE__*/React.createElement("span", {
        className: "font-bold text-sm text-foreground truncate"
      }, currentDur.sublabel || `${currentDur.minutos} minutos`)), /*#__PURE__*/React.createElement("p", {
        className: "text-xs text-muted-foreground truncate"
      }, currentDur.descricao || `${currentDur.minutos} min`))), /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-1 shrink-0 text-muted-foreground transition-colors"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: `app-icon text-[20px] transition-transform duration-200 ${isDurationDropdownOpen ? 'rotate-180 text-primary' : ''}`,
        "data-icon": "caret-down"
      })));
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-3 py-2 border-b border-border mb-1.5 flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "plan-field__label"
  }, "Carga Hor\xE1ria"), /*#__PURE__*/React.createElement("span", {
    className: "text-xs text-[#f7b928] font-semibold"
  }, "Presets Sugeridos")), /*#__PURE__*/React.createElement("div", {
    className: "space-y-1"
  }, DURATION_PRESETS.map(preset => {
    const isSelected = parseInt(novoPlanoForm.duracao, 10) === preset.minutos;
    return /*#__PURE__*/React.createElement("button", {
      key: preset.minutos,
      type: "button",
      role: "option",
      "aria-selected": isSelected,
      onClick: () => {
        setNovoPlanoForm({
          ...novoPlanoForm,
          duracao: preset.minutos
        });
        setIsDurationDropdownOpen(false);
      },
      className: `w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${isSelected ? 'bg-[#f7b928]/10 border border-[#f7b928]/30' : 'hover:bg-muted border border-transparent'}`
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[20px] text-[#f7b928] shrink-0 mt-0.5 select-none",
      "data-icon": preset.icon || 'schedule'
    }), /*#__PURE__*/React.createElement("div", {
      className: "flex-1 min-w-0"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center justify-between gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: `text-sm font-bold ${isSelected ? 'text-foreground' : 'text-foreground'}`
    }, preset.aulas, " (", preset.tipo, ")"), isSelected && /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[#f7b928] text-[18px] shrink-0",
      "data-icon": "check-circle"
    })), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground mt-0.5 leading-snug"
    }, preset.descricao)));
  })), /*#__PURE__*/React.createElement("div", {
    className: "mt-2 pt-2 border-t border-border px-2"
  }, /*#__PURE__*/React.createElement("label", {
    className: "text-xs font-semibold text-muted-foreground mb-1.5 block"
  }, "Outra dura\xE7\xE3o (digite em minutos):"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    type: "number",
    min: "10",
    max: "600",
    step: "5",
    value: novoPlanoForm.duracao,
    onChange: e => setNovoPlanoForm({
      ...novoPlanoForm,
      duracao: e.target.value
    }),
    placeholder: "Ex: 80",
    className: "flex-1 bg-input border border-border rounded-lg px-3 py-1.5 text-xs text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring",
    onClick: e => e.stopPropagation()
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsDurationDropdownOpen(false),
    className: "px-3 py-1.5 bg-primary text-primary-foreground hover:brightness-110 rounded-full text-xs font-semibold transition-all cursor-pointer"
  }, "OK"))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "plan-field__label mb-2 flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px] text-primary",
    "data-icon": "brain"
  }), "Abordagem Metodol\xF3gica"), /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-semibold px-2 py-0.5 rounded-full bg-accent text-primary border border-border"
  }, "8 Macroabordagens")), /*#__PURE__*/React.createElement(window.Dropdown, {
    open: isMethodologyDropdownOpen,
    onToggle: () => {
      setIsMethodologyDropdownOpen(!isMethodologyDropdownOpen);
      setIsDurationDropdownOpen(false);
      setIsBloomDropdownOpen(false);
    },
    onClose: () => setIsMethodologyDropdownOpen(false),
    menuLabel: "Macroabordagem did\xE1tica",
    menuClassName: "absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg animate-in fade-in zoom-in-95 duration-150 p-2 pr-1.5 max-h-[380px] overflow-y-auto dropdown-scroll",
    renderTrigger: ({
      ref: triggerRef,
      expanded,
      toggle
    }) => {
      const currentMethod = getMethodologyInfo(novoPlanoForm.metodologia);
      return /*#__PURE__*/React.createElement("button", {
        ref: triggerRef,
        type: "button",
        "aria-haspopup": "listbox",
        "aria-expanded": expanded,
        onClick: toggle,
        className: `w-full text-left bg-input border ${isMethodologyDropdownOpen ? 'border-ring ring-2 ring-ring' : 'border-border hover:border-muted-foreground/40'} rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-2.5 min-w-0"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon text-[20px] text-primary shrink-0 select-none",
        "data-icon": currentMethod.icon || 'psychology'
      }), /*#__PURE__*/React.createElement("div", {
        className: "min-w-0"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-2"
      }, /*#__PURE__*/React.createElement("span", {
        className: "font-bold text-sm text-foreground truncate"
      }, currentMethod.nome)), /*#__PURE__*/React.createElement("p", {
        className: "text-xs text-muted-foreground truncate"
      }, currentMethod.exemplos))), /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-1 shrink-0 text-muted-foreground transition-colors"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: `app-icon text-[20px] transition-transform duration-200 ${isMethodologyDropdownOpen ? 'rotate-180 text-primary' : ''}`,
        "data-icon": "caret-down"
      })));
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-3 py-2 border-b border-border mb-1 flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "plan-field__label"
  }, "Macroabordagem Did\xE1tica"), /*#__PURE__*/React.createElement("span", {
    className: "text-xs text-primary font-semibold"
  }, "BNCC & Inova\xE7\xE3o")), /*#__PURE__*/React.createElement("div", {
    className: "space-y-1"
  }, MACRO_ABORDAGENS.map(method => {
    const isSelected = novoPlanoForm.metodologia === method.id || novoPlanoForm.metodologia === 'metodologias_ativas' && method.id === 'ativa' || novoPlanoForm.metodologia === 'gamificada_maker' && method.id === 'maker' || novoPlanoForm.metodologia === 'expositiva_dialogada' && method.id === 'problematizadora';
    return /*#__PURE__*/React.createElement("button", {
      key: method.id,
      type: "button",
      role: "option",
      "aria-selected": isSelected,
      onClick: () => {
        setNovoPlanoForm({
          ...novoPlanoForm,
          metodologia: method.id
        });
        setIsMethodologyDropdownOpen(false);
      },
      className: `w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${isSelected ? 'bg-accent border border-border' : 'hover:bg-muted border border-transparent'}`
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: `app-icon text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`,
      "data-icon": method.icon || 'psychology'
    }), /*#__PURE__*/React.createElement("div", {
      className: "flex-1 min-w-0"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center justify-between gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: `text-sm font-bold ${isSelected ? 'text-primary' : 'text-foreground'}`
    }, method.nome), isSelected && /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-primary text-[18px] shrink-0",
      "data-icon": "check-circle"
    })), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground mt-0.5 leading-snug"
    }, /*#__PURE__*/React.createElement("span", {
      className: "font-semibold text-muted-foreground"
    }, "Exemplos: "), method.exemplos)));
  })))), /*#__PURE__*/React.createElement("div", {
    className: "md:col-span-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "plan-field__label mb-2 flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px] text-primary",
    "data-icon": "head-circuit"
  }), "N\xEDvel Cognitivo \u2014 Taxonomia de Bloom"), currentBloom && /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-semibold px-2 py-0.5 rounded-full bg-accent text-primary border border-border normal-case tracking-normal"
  }, "N\xEDvel ", currentBloom.nivel, " de 6")), /*#__PURE__*/React.createElement(window.Dropdown, {
    open: isBloomDropdownOpen,
    onToggle: () => {
      setIsBloomDropdownOpen(!isBloomDropdownOpen);
      setIsDurationDropdownOpen(false);
      setIsMethodologyDropdownOpen(false);
    },
    onClose: () => setIsBloomDropdownOpen(false),
    menuLabel: "N\xEDvel cognitivo da Taxonomia de Bloom",
    menuClassName: "absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg animate-in fade-in zoom-in-95 duration-150 p-2 pr-1.5 max-h-[380px] overflow-y-auto dropdown-scroll",
    renderTrigger: ({
      ref: triggerRef,
      expanded,
      toggle
    }) => {
      return /*#__PURE__*/React.createElement("button", {
        ref: triggerRef,
        type: "button",
        "aria-haspopup": "listbox",
        "aria-expanded": expanded,
        onClick: toggle,
        className: `w-full text-left bg-input border ${isBloomDropdownOpen ? 'border-ring ring-2 ring-ring' : 'border-border hover:border-muted-foreground/40'} rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-2.5 min-w-0"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon text-[20px] text-primary shrink-0 select-none",
        "data-icon": currentBloom && currentBloom.icon || 'psychology_alt'
      }), /*#__PURE__*/React.createElement("div", {
        className: "min-w-0"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-2"
      }, /*#__PURE__*/React.createElement("span", {
        className: "font-bold text-sm text-foreground truncate"
      }, currentBloom ? `${currentBloom.nivel}. ${currentBloom.nome}` : 'Selecionar nível cognitivo')), /*#__PURE__*/React.createElement("p", {
        className: "text-xs text-muted-foreground truncate"
      }, currentBloom && currentBloom.exemplos || 'Lembrar, Compreender, Aplicar, Analisar, Avaliar, Criar'))), /*#__PURE__*/React.createElement("div", {
        className: "flex items-center gap-1 shrink-0 text-muted-foreground transition-colors"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: `app-icon text-[20px] transition-transform duration-200 ${isBloomDropdownOpen ? 'rotate-180 text-primary' : ''}`,
        "data-icon": "caret-down"
      })));
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-3 py-2 border-b border-border mb-1 flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "plan-field__label"
  }, "N\xEDvel Cognitivo"), /*#__PURE__*/React.createElement("span", {
    className: "text-xs text-primary font-semibold"
  }, "Bloom Revisada")), /*#__PURE__*/React.createElement("div", {
    className: "space-y-1"
  }, bloomLevels.map(level => {
    const isSelected = (novoPlanoForm.bloom_level || 'compreender') === level.id;
    return /*#__PURE__*/React.createElement("button", {
      key: level.id,
      type: "button",
      role: "option",
      "aria-selected": isSelected,
      onClick: () => {
        setNovoPlanoForm({
          ...novoPlanoForm,
          bloom_level: level.id
        });
        setIsBloomDropdownOpen(false);
      },
      className: `w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${isSelected ? 'bg-violet-100 border border-violet-300' : 'hover:bg-muted border border-transparent'}`
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: `app-icon text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`,
      "data-icon": level.icon || 'psychology_alt'
    }), /*#__PURE__*/React.createElement("div", {
      className: "flex-1 min-w-0"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center justify-between gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: `text-sm font-bold ${isSelected ? 'text-primary' : 'text-foreground'}`
    }, level.nivel, ". ", level.nome), isSelected && /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-primary text-[18px] shrink-0",
      "data-icon": "check-circle"
    })), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground mt-0.5 leading-snug"
    }, /*#__PURE__*/React.createElement("span", {
      className: "font-semibold text-muted-foreground"
    }, "Verbos: "), level.verbos), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground mt-0.5 leading-snug"
    }, level.descricao)));
  }))), currentBloom && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-1.5 leading-snug flex items-start gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px] text-primary shrink-0",
    "data-icon": "lightbulb"
  }), /*#__PURE__*/React.createElement("span", null, "A IA vai priorizar o n\xEDvel ", currentBloom.nome, " nos objetivos, atividades e avalia\xE7\xE3o."))), /*#__PURE__*/React.createElement("div", {
    className: "md:col-span-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rounded-2xl border border-dashed px-4 py-3.5 sm:px-5 transition-all",
    style: novoPlanoForm.dua_ativo ? {
      borderColor: '#00b87a',
      backgroundColor: 'rgba(0, 184, 122, 0.06)',
      boxShadow: '0 0 0 1px rgba(0, 184, 122, 0.35), 0 0 18px rgba(0, 184, 122, 0.18)'
    } : {
      borderColor: 'var(--border, #cbd5e1)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3 min-w-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all",
    style: novoPlanoForm.dua_ativo ? {
      backgroundColor: '#00b87a',
      color: '#ffffff',
      boxShadow: '0 0 12px rgba(0, 184, 122, 0.55)'
    } : {
      backgroundColor: 'var(--muted, #f1f5f9)',
      color: '#94a3b8'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    "data-icon": "accessibility_new"
  })), /*#__PURE__*/React.createElement("div", {
    className: "min-w-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-baseline gap-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xl font-extrabold tracking-wide transition-all",
    style: novoPlanoForm.dua_ativo ? {
      color: '#007a52',
      textShadow: '0 0 10px rgba(0, 184, 122, 0.65), 0 0 22px rgba(0, 184, 122, 0.35)'
    } : {
      color: '#64748b'
    }
  }, "DUA"), /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] font-bold uppercase tracking-widest",
    style: {
      color: novoPlanoForm.dua_ativo ? '#007a52' : '#64748b'
    }
  }, novoPlanoForm.dua_ativo ? 'Ligado' : 'Desligado')), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground leading-snug"
  }, /*#__PURE__*/React.createElement("strong", {
    className: "text-foreground"
  }, "Desenho Universal para a Aprendizagem"), ' ', "\u2014 metodologia inclusiva aplicada \xE0 gera\xE7\xE3o do plano."))), /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "switch",
    "aria-checked": !!novoPlanoForm.dua_ativo,
    "aria-label": "Ativar DUA (Desenho Universal para a Aprendizagem) neste plano",
    onClick: () => setNovoPlanoForm({
      ...novoPlanoForm,
      dua_ativo: !novoPlanoForm.dua_ativo
    }),
    className: "relative shrink-0 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2",
    style: {
      width: '52px',
      height: '44px',
      minWidth: '52px',
      minHeight: '44px',
      flex: 'none',
      alignSelf: 'center',
      borderRadius: '999px',
      border: 'none',
      padding: 0,
      backgroundColor: 'transparent'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "absolute transition-all",
    style: Object.assign({
      top: '7px',
      left: 0,
      width: '52px',
      height: '30px',
      borderRadius: '999px'
    }, novoPlanoForm.dua_ativo ? {
      backgroundColor: '#00b87a',
      boxShadow: '0 0 12px rgba(0, 184, 122, 0.55)'
    } : {
      backgroundColor: '#cbd5e1'
    })
  }), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "absolute bg-white shadow transition-all",
    style: {
      top: '10px',
      width: '24px',
      height: '24px',
      borderRadius: '999px',
      left: novoPlanoForm.dua_ativo ? '25px' : '3px'
    }
  }))), novoPlanoForm.dua_ativo && /*#__PURE__*/React.createElement("div", {
    className: "mt-3 pt-3 border-t",
    style: {
      borderColor: 'rgba(0, 184, 122, 0.3)'
    }
  }, /*#__PURE__*/React.createElement("ul", {
    className: "grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs leading-snug"
  }, /*#__PURE__*/React.createElement("li", {
    className: "rounded-xl bg-card border px-3 py-2",
    style: {
      borderColor: 'rgba(0, 184, 122, 0.35)'
    }
  }, /*#__PURE__*/React.createElement("strong", {
    style: {
      color: '#007a52'
    }
  }, "Representa\xE7\xE3o"), /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground"
  }, " \u2014 m\xFAltiplos meios: conte\xFAdo em mais de um formato (texto, esquema visual, demonstra\xE7\xE3o).")), /*#__PURE__*/React.createElement("li", {
    className: "rounded-xl bg-card border px-3 py-2",
    style: {
      borderColor: 'rgba(0, 184, 122, 0.35)'
    }
  }, /*#__PURE__*/React.createElement("strong", {
    style: {
      color: '#007a52'
    }
  }, "A\xE7\xE3o e express\xE3o"), /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground"
  }, " \u2014 m\xFAltiplos meios: mais de um jeito de mostrar o que aprendeu, mesmos crit\xE9rios para todos.")), /*#__PURE__*/React.createElement("li", {
    className: "rounded-xl bg-card border px-3 py-2",
    style: {
      borderColor: 'rgba(0, 184, 122, 0.35)'
    }
  }, /*#__PURE__*/React.createElement("strong", {
    style: {
      color: '#007a52'
    }
  }, "Engajamento"), /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground"
  }, " \u2014 m\xFAltiplos meios: escolhas dentro do tema e relev\xE2ncia para o cotidiano."))), /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] text-muted-foreground mt-2 leading-snug"
  }, "Vale para este plano, nos objetivos, atividades, avalia\xE7\xE3o e materiais \u2014 desenho para todos desde o in\xEDcio, sem separar a turma. O plano gerado ganha o selo ", /*#__PURE__*/React.createElement("strong", {
    style: {
      color: '#007a52'
    }
  }, "DUA ATIVO"), ".")))), /*#__PURE__*/React.createElement("div", {
    className: "md:col-span-2 p-5 bg-card rounded-2xl border border-border space-y-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-start sm:items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: `w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${ragDocName ? 'bg-primary text-primary-foreground' : 'bg-accent text-primary'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    "data-icon": ragDocName ? 'description' : 'upload_file'
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "font-bold text-sm text-foreground"
  }, "Material Complementar (RAG)"), ragDocName && /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#00b87a]/10 text-[#00b87a] border border-[#00b87a]/30"
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-1.5 h-1.5 rounded-full bg-[#00b87a]"
  }), "Extra\xE7\xE3o RAG Ativa")), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, ragDocName ? 'O conteúdo estruturado será utilizado como referência pedagógica contextual.' : 'Anexe um PDF ou documento para a IA estruturar o conteúdo e enriquecer a aula.'))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 shrink-0 self-end sm:self-center flex-wrap"
  }, ragDocName && ragDocText && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsRagPreviewOpen(true),
    className: "bg-primary text-primary-foreground hover:brightness-110 font-bold text-xs px-3.5 py-2.5 rounded-full cursor-pointer transition-all flex items-center gap-1.5",
    title: "Visualizar pr\xE9via do texto e tabelas extra\xEDdas"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "eye"
  }), /*#__PURE__*/React.createElement("span", null, "Visualizar Pr\xE9via")), /*#__PURE__*/React.createElement("label", {
    className: "bg-card border border-border text-primary hover:bg-muted font-bold text-xs px-3.5 py-2.5 rounded-full cursor-pointer transition-all flex items-center gap-2 shrink-0"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": ragDocName ? 'swap_horiz' : 'attach_file'
  }), /*#__PURE__*/React.createElement("span", null, isUploadingRag ? 'Extraindo...' : ragDocName ? 'Substituir PDF' : 'Anexar PDF / Texto'), /*#__PURE__*/React.createElement("input", {
    type: "file",
    onChange: handleFileUpload,
    accept: ".pdf,.txt,.docx",
    className: "hidden"
  })), ragDocName && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleRemoveRagDoc,
    className: "p-2.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition cursor-pointer",
    title: "Remover documento contextual"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "trash"
  })))), isUploadingRag && ragUploadProgress && /*#__PURE__*/React.createElement("div", {
    className: "pt-2 border-t border-border space-y-2 animate-fade-in"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between text-xs"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-medium text-foreground"
  }, ragUploadProgress.phase === 'enviando' ? `Enviando... ${ragUploadProgress.pct}%` : `Extraindo (${ragUploadProgress.pages_done || 0}/${ragUploadProgress.pages_total || '?'} páginas) — ${ragUploadProgress.pct || 0}%`), /*#__PURE__*/React.createElement("span", {
    className: "text-muted-foreground font-mono"
  }, ragUploadProgress.pct || 0, "%")), /*#__PURE__*/React.createElement("div", {
    className: "h-1.5 bg-muted rounded-full overflow-hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "h-full bg-primary transition-all duration-300",
    style: {
      width: `${Math.min(Math.max(ragUploadProgress.pct || 0, 0), 100)}%`
    }
  }))), ragDocName && /*#__PURE__*/React.createElement("div", {
    className: "pt-2 border-t border-border flex items-center gap-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("div", {
    className: "inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-xl text-xs font-semibold text-foreground border border-border"
  }, /*#__PURE__*/React.createElement("span", null, "\uD83D\uDCC4 ", ragDocName, " \u2022 ", ragDocPages || 1, " ", ragDocPages === 1 ? 'página' : 'páginas', " \u2022 Markdown Estruturado (RAG IA)")), ragDocTables > 0 && /*#__PURE__*/React.createElement("div", {
    className: "inline-flex items-center gap-1 px-2.5 py-1 bg-[#f7b928]/10 text-[#f7b928] rounded-xl text-xs font-bold border border-[#f7b928]/30"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[14px]",
    "data-icon": "table"
  }), /*#__PURE__*/React.createElement("span", null, ragDocTables, " ", ragDocTables === 1 ? 'tabela encontrada' : 'tabelas encontradas')), ragDocText && /*#__PURE__*/React.createElement("span", {
    className: "text-xs text-muted-foreground font-mono"
  }, "(", ragDocText.length, " caracteres indexados)"))))), !objectivesApproved ?
  /*#__PURE__*/
  /* ETAPA 1: Botão Pílula Azul Arredondada */
  React.createElement("div", {
    className: "pt-6 flex flex-col items-center justify-center gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleGenerateObjectives,
    disabled: isGeneratingObjectives || basket.length === 0,
    "aria-disabled": isGeneratingObjectives || basket.length === 0,
    className: "bg-primary hover:brightness-110 text-primary-foreground font-bold text-sm sm:text-base px-8 py-3.5 rounded-full flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    "data-icon": "magic-wand"
  }), /*#__PURE__*/React.createElement("span", null, isGeneratingObjectives ? 'Gerando objetivos de aprendizagem com IA...' : 'Gerar objetivos de aprendizagem')), basket.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-[#f7b928] font-medium flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "warning"
  }), "Selecione pelo menos uma habilidade da BNCC acima para gerar os objetivos.")) :
  /*#__PURE__*/
  /* ETAPA 2: Caixa de Objetivos Sugeridos + Descrição da Turma + Botão Final */
  React.createElement("div", {
    className: "bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-6 animate-fade-in"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "text-sm font-bold text-foreground mb-2 block"
  }, "Objetivos de aprendizagem sugeridos*"), /*#__PURE__*/React.createElement("div", {
    className: "rounded-xl border-2 border-primary bg-card p-3.5"
  }, /*#__PURE__*/React.createElement("textarea", {
    value: sugestedObjectives,
    onChange: e => setSugestedObjectives(e.target.value),
    rows: 4,
    className: "w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y",
    placeholder: "Objetivos de aprendizagem gerados pela IA...",
    required: true
  })), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2.5"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Sempre revise e edite os objetivos de aprendizado para que sejam espec\xEDficos e relevantes para sua turma"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 shrink-0"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setObjectivesFeedback('like'),
    "aria-pressed": objectivesFeedback === 'like',
    "aria-label": "Gostei dos objetivos",
    className: `p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'like' ? 'border-primary bg-accent text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`,
    title: "Gostei dos objetivos"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "thumbs-up"
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setObjectivesFeedback('dislike'),
    "aria-pressed": objectivesFeedback === 'dislike',
    "aria-label": "N\xE3o gostei dos objetivos",
    className: `p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'dislike' ? 'border-destructive bg-destructive/10 text-destructive' : 'border-transparent text-muted-foreground hover:text-foreground'}`,
    title: "N\xE3o gostei dos objetivos"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "thumbs-down"
  }))))), /*#__PURE__*/React.createElement("hr", {
    className: "border-border my-4"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "text-sm font-bold text-foreground mb-2 block"
  }, "Descreva sua turma (opcional)"), /*#__PURE__*/React.createElement("div", {
    className: "rounded-xl border border-border bg-card p-3.5"
  }, /*#__PURE__*/React.createElement("textarea", {
    value: turmaDescricao,
    onChange: e => setTurmaDescricao(e.target.value),
    rows: 3,
    className: "w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-muted-foreground",
    placeholder: "Por exemplo, tamanho, recursos dispon\xEDveis, necessidades de aprendizado, interesses"
  })), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground mt-1.5 leading-relaxed"
  }, "Descreva a turma de forma geral, sem nome, nota, diagn\xF3stico ou qualquer dado que identifique um aluno. Esta descri\xE7\xE3o vai para a IA ao gerar o plano.")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "text-sm font-bold text-foreground mb-2 block"
  }, "Recursos que deseja utilizar na aula (opcional)"), /*#__PURE__*/React.createElement("div", {
    className: "rounded-xl border border-border bg-card p-3.5"
  }, /*#__PURE__*/React.createElement("textarea", {
    value: novoPlanoForm.recursos || '',
    onChange: e => setNovoPlanoForm({
      ...novoPlanoForm,
      recursos: e.target.value
    }),
    rows: 3,
    className: "w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-muted-foreground",
    placeholder: "Ex: projetor, laborat\xF3rio de inform\xE1tica, cartazes, aplicativos de simuladores, v\xEDdeos curtos"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "pt-4 flex justify-center"
  }, /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: isGenerating || basket.length === 0,
    "aria-disabled": isGenerating || basket.length === 0,
    "aria-live": "polite",
    className: "bg-primary hover:brightness-110 text-primary-foreground font-bold text-base px-8 py-4 rounded-full flex items-center justify-center gap-2.5 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer max-w-full"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px] shrink-0",
    "data-icon": "magic-wand"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-center"
  }, isGenerating ? generatingStep : 'Gerar Plano de Aula com IA'))))), isSkillsCatalogOpen && /*#__PURE__*/React.createElement(window.SkillCatalogModal, {
    open: isSkillsCatalogOpen,
    onClose: () => setIsSkillsCatalogOpen(false),
    skills: catalogoSkills,
    basket: basket,
    toggleBasket: toggleBasket,
    serieInicial: serieAtual,
    disciplinaInicial: disciplinaDerivada,
    showNotification: showNotification
  }), /*#__PURE__*/React.createElement(window.ComputacaoConnectorModal, {
    open: isSuggestOpen,
    onClose: () => setIsSuggestOpen(false),
    suggestions: suggestedSkills,
    loading: suggestLoading,
    error: suggestError,
    basketCount: (basket || []).length,
    onAdd: adicionarSugestao,
    onAddAll: adicionarTodasSugestoes,
    onRegenerate: () => {
      carregarSugestoes();
    }
  }));
};
