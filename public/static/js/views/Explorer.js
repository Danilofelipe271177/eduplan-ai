"use strict";

window.Explorer = function Explorer(props) {
  const {
    currentView,
    setCurrentView,
    allLocalSkills,
    skills,
    loadingSkills,
    filters,
    setFilters,
    currentPage,
    setCurrentPage,
    totalPages,
    totalSkills,
    basket,
    toggleBasket,
    openSkillDetail,
    formatGradeLabel,
    cleanAndFormatSkillText,
    filterOptions,
    activeQuickChip,
    setActiveQuickChip,
    QUICK_PEDAGOGICAL_SUGGESTIONS
  } = props;
  return /*#__PURE__*/React.createElement("div", {
    key: "explorer-view",
    className: "max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 py-3 md:py-8 w-full min-w-0 max-w-full overflow-x-hidden space-y-4 sm:space-y-6 pb-40 md:pb-12"
  }, /*#__PURE__*/React.createElement(window.PageHero, {
    badgeIcon: "travel_explore",
    badge: "BNCC & Diretrizes RN",
    title: "Explorador Curricular",
    titleId: "explorer-title",
    subtitle: /*#__PURE__*/React.createElement(React.Fragment, null, "Consulte ", allLocalSkills.length ? new Intl.NumberFormat('pt-BR').format(allLocalSkills.length) : '…', " habilidades com busca sem\xE2ntica e filtros pedag\xF3gicos."),
    actions: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "inline-flex items-center justify-center gap-1.5 bg-card border border-border rounded-full text-foreground font-semibold text-xs px-3 py-2 shadow-xs"
    }, /*#__PURE__*/React.createElement("span", {
      className: "w-2 h-2 rounded-full bg-[#00b87a]"
    }), /*#__PURE__*/React.createElement("span", null, allLocalSkills.length ? new Intl.NumberFormat('pt-BR').format(allLocalSkills.length) : '…', " Habilidades Ativas")), /*#__PURE__*/React.createElement("button", {
      onClick: () => setCurrentView('novo_plano'),
      className: "rounded-full bg-primary text-primary-foreground font-bold text-xs sm:text-sm px-4 py-2 transition hover:brightness-95 flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[16px] text-primary-foreground"
    }, "auto_fix_high"), /*#__PURE__*/React.createElement("span", null, "Criar Novo Plano")))
  }), /*#__PURE__*/React.createElement("div", {
    className: "bg-card border border-border rounded-2xl p-3 sm:p-5 md:p-6 shadow-xs space-y-3.5 w-full min-w-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "space-y-1.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between text-xs"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-bold text-foreground flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] text-primary"
  }, "search"), /*#__PURE__*/React.createElement("span", null, "Pesquisa Curricular")), filters.q && /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold text-primary"
  }, totalSkills.toLocaleString('pt-BR'), " resultado", totalSkills !== 1 ? 's' : '', " \u2022 ordenado por relev\xE2ncia")), /*#__PURE__*/React.createElement("div", {
    className: "relative w-full min-w-0"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-[18px] pointer-events-none"
  }, "search"), /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: filters.q,
    onChange: e => {
      const val = e.target.value;
      setFilters(prev => ({
        ...prev,
        q: val
      }));
      setActiveQuickChip('');
      setCurrentPage(1);
    },
    placeholder: "Buscar por c\xF3digo (ex: EF01CI02) ou conceito...",
    className: "w-full bg-input border border-border rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring outline-none transition"
  }), filters.q && /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setFilters(prev => ({
        ...prev,
        q: ''
      }));
      setActiveQuickChip('');
      setCurrentPage(1);
    },
    className: "absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "close")))), /*#__PURE__*/React.createElement("div", {
    className: "space-y-1.5 w-full"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider"
  }, /*#__PURE__*/React.createElement("span", {
    className: "material-symbols-outlined text-[15px] text-amber-500"
  }, "tips_and_updates"), /*#__PURE__*/React.createElement("span", null, "Sugest\xF5es R\xE1pidas:")), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 w-full"
  }, QUICK_PEDAGOGICAL_SUGGESTIONS.map(chip => {
    const isSelected = activeQuickChip === chip.id || filters.q && filters.q.toLowerCase() === chip.query.toLowerCase();
    return /*#__PURE__*/React.createElement("button", {
      key: chip.id,
      type: "button",
      "aria-pressed": isSelected,
      onClick: () => {
        if (isSelected) {
          setFilters(prev => ({
            ...prev,
            q: ''
          }));
          setActiveQuickChip('');
        } else {
          setFilters(prev => ({
            ...prev,
            q: chip.query
          }));
          setActiveQuickChip(chip.id);
        }
        setCurrentPage(1);
      },
      className: `quick-chip quick-chip-${chip.id}${isSelected ? ' active' : ''}`,
      title: chip.label
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined chip-icon",
      style: {
        fontVariationSettings: isSelected ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
      }
    }, chip.icon), /*#__PURE__*/React.createElement("span", {
      className: "truncate"
    }, chip.label));
  }))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 w-full min-w-0"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "text-xs font-bold text-muted-foreground uppercase block mb-0.5"
  }, "Ano / Faixa"), /*#__PURE__*/React.createElement("select", {
    value: filters.ano,
    onChange: e => {
      setFilters(prev => ({
        ...prev,
        ano: e.target.value
      }));
      setCurrentPage(1);
    },
    className: "w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Todos os Anos / Faixas"), (filterOptions.anos_grupos || []).map(group => /*#__PURE__*/React.createElement("optgroup", {
    key: group.grupo || group.label,
    label: group.grupo || group.label
  }, (group.opcoes || group.options || []).map(opt => /*#__PURE__*/React.createElement("option", {
    key: opt.valor || opt.value,
    value: opt.valor || opt.value
  }, opt.label)))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "text-xs font-bold text-muted-foreground uppercase block mb-0.5"
  }, "Componente"), /*#__PURE__*/React.createElement("select", {
    value: filters.componente,
    onChange: e => {
      setFilters(prev => ({
        ...prev,
        componente: e.target.value
      }));
      setCurrentPage(1);
    },
    className: "w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Todos os Componentes"), (filterOptions.componentes || []).map(comp => /*#__PURE__*/React.createElement("option", {
    key: comp,
    value: comp
  }, comp)))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "text-xs font-bold text-muted-foreground uppercase block mb-0.5"
  }, "Etapa de Ensino"), /*#__PURE__*/React.createElement("select", {
    value: filters.etapa,
    onChange: e => {
      setFilters(prev => ({
        ...prev,
        etapa: e.target.value
      }));
      setCurrentPage(1);
    },
    className: "w-full bg-input border border-border rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Todas as Etapas"), (filterOptions.etapas || []).map(et => /*#__PURE__*/React.createElement("option", {
    key: et,
    value: et
  }, et))))), /*#__PURE__*/React.createElement("div", {
    className: "pt-2 border-t border-border"
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setFilters(prev => ({
        ...prev,
        apenas_bncc: !prev.apenas_bncc,
        apenas_computacao: false,
        apenas_rn_comp: false
      }));
      setCurrentPage(1);
    },
    className: `px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${filters.apenas_bncc ? 'bg-primary text-primary-foreground border-primary shadow-xs' : 'border border-border hover:bg-muted text-foreground'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "menu_book"), /*#__PURE__*/React.createElement("span", null, "BNCC")), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setFilters(prev => ({
        ...prev,
        apenas_computacao: !prev.apenas_computacao,
        apenas_bncc: false,
        apenas_rn_comp: false
      }));
      setCurrentPage(1);
    },
    className: `px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${filters.apenas_computacao ? 'bg-primary text-primary-foreground border-primary shadow-xs' : 'border border-border hover:bg-muted text-foreground'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "memory"), /*#__PURE__*/React.createElement("span", null, "Computa\xE7\xE3o")), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setFilters(prev => ({
        ...prev,
        apenas_rn_comp: !prev.apenas_rn_comp,
        apenas_bncc: false,
        apenas_computacao: false
      }));
      setCurrentPage(1);
    },
    className: `px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${filters.apenas_rn_comp ? 'bg-primary text-primary-foreground border-primary shadow-xs' : 'border border-border hover:bg-muted text-foreground'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "label"), /*#__PURE__*/React.createElement("span", null, "Diretrizes RN")), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setFilters(prev => ({
        ...prev,
        apenas_foco: !prev.apenas_foco
      }));
      setCurrentPage(1);
    },
    className: `px-2.5 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1 border ${filters.apenas_foco ? 'bg-primary text-primary-foreground border-primary shadow-xs' : 'border border-border hover:bg-muted text-foreground'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "target"), /*#__PURE__*/React.createElement("span", null, "Mapa de Foco"))), (filters.q || filters.etapa || filters.componente || filters.ano || filters.apenas_bncc || filters.apenas_foco || filters.apenas_computacao || filters.apenas_rn_comp) && /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setFilters({
        q: '',
        etapa: '',
        componente: '',
        ano: '',
        apenas_bncc: false,
        apenas_foco: false,
        apenas_computacao: false,
        apenas_rn_comp: false
      });
      setActiveQuickChip('');
      setCurrentPage(1);
    },
    className: "w-full sm:w-auto mt-2 px-3 py-1 rounded-full text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/20 hover:bg-destructive/15 transition flex items-center justify-center gap-1 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "filter_alt_off"), /*#__PURE__*/React.createElement("span", null, "Limpar Filtros")))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between text-xs text-muted-foreground font-semibold px-1"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", {
    className: "text-foreground font-bold"
  }, totalSkills.toLocaleString('pt-BR')), " habilidades"), /*#__PURE__*/React.createElement("div", null, "P\xE1g. ", /*#__PURE__*/React.createElement("strong", {
    className: "text-foreground font-bold"
  }, currentPage), " / ", /*#__PURE__*/React.createElement("strong", {
    className: "text-foreground font-bold"
  }, totalPages))), loadingSkills ? /*#__PURE__*/React.createElement("div", {
    role: "status",
    "aria-live": "polite",
    "aria-busy": "true",
    "aria-label": "Carregando cat\xE1logo pedag\xF3gico"
  }, /*#__PURE__*/React.createElement(window.SkeletonCard, {
    lines: 6
  }), /*#__PURE__*/React.createElement("p", {
    className: "text-center text-xs font-semibold text-muted-foreground mt-4"
  }, "Carregando cat\xE1logo pedag\xF3gico...")) : skills.length === 0 ? /*#__PURE__*/React.createElement("div", {
    className: "p-8 text-center bg-card rounded-2xl border border-border space-y-3 w-full"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-muted-foreground text-[40px]"
  }, "search_off"), /*#__PURE__*/React.createElement("h3", {
    className: "font-bold text-foreground text-sm"
  }, "Nenhuma habilidade encontrada"), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-xs"
  }, "Tente ajustar os filtros selecionados ou limpar a busca."), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setFilters({
        q: '',
        etapa: '',
        componente: '',
        ano: '',
        apenas_bncc: false,
        apenas_foco: false,
        apenas_computacao: false,
        apenas_rn_comp: false
      });
      setActiveQuickChip('');
      setCurrentPage(1);
    },
    className: "rounded-full bg-primary text-primary-foreground px-4 py-2 font-bold text-xs transition hover:brightness-95 inline-flex items-center gap-1.5 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "refresh"), /*#__PURE__*/React.createElement("span", null, "Ver Todas as Habilidades"))) : /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5 w-full min-w-0"
  }, skills.map((skill, idx) => {
    const codigo = skill.codigo || '';
    const inBasket = basket.includes(codigo);
    const gradeLabel = formatGradeLabel(skill);
    const isRnDirect = skill.diretriz_rn === true || skill.tag === 'Diretrizes do RN' || codigo.endsWith('RN') || codigo.startsWith('RN-COMP');
    const isRnExclusive = codigo.endsWith('RN') || skill.origem_rn === 'Estadual (RN)' || skill.tag && skill.tag.startsWith('RN') || skill.tag === 'Diretrizes do RN';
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
    const semanticTooltip = showSemanticBadge ? 'Relevância ' + semanticBand + ' • ' + matchTypeLabel : '';
    const semanticBadgeClass = semanticMatch >= 70 ? 'bg-primary text-primary-foreground border-primary' : semanticMatch >= 40 ? 'bg-primary/10 text-primary border-primary/30' : 'bg-muted text-muted-foreground border-border';
    return /*#__PURE__*/React.createElement("div", {
      key: codigo || 'unknown-' + idx,
      className: "bg-card border border-border rounded-2xl p-3 sm:p-4 md:p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between w-full min-w-0 max-w-full overflow-visible "
    }, /*#__PURE__*/React.createElement("div", {
      className: "space-y-2 min-w-0"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center justify-between gap-1.5 flex-nowrap w-full min-w-0"
    }, /*#__PURE__*/React.createElement("span", {
      className: "bg-primary/10 text-primary border border-primary/30 font-mono text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
    }, codigo), /*#__PURE__*/React.createElement("div", {
      className: "flex items-center gap-1 flex-wrap justify-end shrink-0"
    }, showSemanticBadge && /*#__PURE__*/React.createElement("span", {
      title: semanticTooltip,
      "aria-label": semanticTooltip,
      className: 'text-xs font-extrabold px-1.5 py-0.5 rounded-full border shrink-0 inline-flex items-center gap-0.5 ' + semanticBadgeClass
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[14px]"
    }, "psychology"), /*#__PURE__*/React.createElement("span", null, 'Relevância ' + semanticBand)), skill.em_foco && /*#__PURE__*/React.createElement("span", {
      className: "bg-[#f7b928]/15 text-amber-700 dark:text-amber-400 text-xs font-bold px-1.5 py-0.5 rounded-full border border-[#f7b928]/30 shrink-0 inline-flex items-center gap-1"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[13px] font-normal"
    }, "filter_center_focus"), "Foco"), isRnExclusive ? /*#__PURE__*/React.createElement("span", {
      className: "bg-muted text-foreground text-xs font-bold px-1.5 py-0.5 rounded-full border border-border shrink-0"
    }, "Diretriz RN") : isComp ? /*#__PURE__*/React.createElement("span", {
      className: "bg-primary/10 text-primary text-xs font-bold px-1.5 py-0.5 rounded-full border border-primary/30 shrink-0"
    }, "Computa\xE7\xE3o") : /*#__PURE__*/React.createElement("span", {
      className: "bg-[#00b87a]/10 text-[#00b87a] text-xs font-bold px-1.5 py-0.5 rounded-full border border-[#00b87a]/30 shrink-0"
    }, "BNCC"))), /*#__PURE__*/React.createElement("div", {
      className: "text-xs font-semibold text-primary flex items-center gap-1 min-w-0"
    }, /*#__PURE__*/React.createElement("span", {
      className: "truncate"
    }, skill.componente || skill.area || (isRnDirect ? 'Computação' : 'Geral')), /*#__PURE__*/React.createElement("span", {
      className: "text-border"
    }, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "text-muted-foreground shrink-0"
    }, gradeLabel || (isRnDirect ? 'Diretrizes (RN)' : 'Geral'))), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-foreground leading-relaxed line-clamp-4 text-justify break-words"
    }, cleanAndFormatSkillText(skill.habilidade).join('\n\n')), skill.unidade_tematica && /*#__PURE__*/React.createElement("div", {
      className: "text-xs text-muted-foreground bg-muted p-1.5 rounded-lg border border-border truncate"
    }, /*#__PURE__*/React.createElement("span", {
      className: "font-semibold text-foreground"
    }, "Unidade:"), " ", skill.unidade_tematica)), /*#__PURE__*/React.createElement("div", {
      className: "pt-2.5 border-t border-border flex items-center justify-between gap-1.5 mt-3 w-full min-w-0"
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => openSkillDetail(codigo),
      className: "text-xs font-bold text-primary hover:underline flex items-center gap-1 py-1 px-1 shrink-0 cursor-pointer"
    }, /*#__PURE__*/React.createElement("span", null, "Ver Detalhes"), /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-sm"
    }, "arrow_forward")), /*#__PURE__*/React.createElement("button", {
      onClick: () => toggleBasket(codigo),
      "aria-pressed": inBasket,
      "aria-label": inBasket ? `Remover ${codigo} da cesta` : `Incluir ${codigo} na cesta`,
      className: `text-xs font-bold px-2.5 py-1.5 rounded-full transition flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer ${inBasket ? 'bg-primary text-primary-foreground shadow-xs' : 'border border-border hover:bg-muted text-foreground'}`
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[14px]"
    }, inBasket ? 'check' : 'add'), /*#__PURE__*/React.createElement("span", null, inBasket ? 'Incluído' : '+ Incluir'))));
  })), totalPages > 1 && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between sm:justify-center gap-2 pt-3 pb-8 w-full min-w-0"
  }, /*#__PURE__*/React.createElement("button", {
    disabled: currentPage === 1,
    onClick: () => {
      setCurrentPage(prev => Math.max(prev - 1, 1));
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    },
    className: "px-3 py-1.5 bg-card border border-border rounded-full text-xs font-bold text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition cursor-pointer"
  }, "\u2190 Anterior"), /*#__PURE__*/React.createElement("span", {
    className: "text-xs text-muted-foreground font-semibold"
  }, currentPage, " / ", totalPages), /*#__PURE__*/React.createElement("button", {
    disabled: currentPage === totalPages,
    onClick: () => {
      setCurrentPage(prev => Math.min(prev + 1, totalPages));
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    },
    className: "px-3 py-1.5 bg-card border border-border rounded-full text-xs font-bold text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition cursor-pointer"
  }, "Pr\xF3xima \u2192")), basket.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "md:hidden fixed bottom-20 left-3 right-3 z-40 bg-foreground text-background p-3 rounded-2xl shadow-lg border border-border flex items-center justify-between gap-2 animate-slide-up"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold"
  }, basket.length), /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold"
  }, basket.length === 1 ? '1 Habilidade na Cesta' : `${basket.length} Habilidades na Cesta`)), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('novo_plano'),
    className: "px-3 py-1.5 bg-primary text-primary-foreground hover:brightness-95 rounded-full text-xs font-extrabold flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", null, "Planejar"), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "arrow_forward"))));
};
