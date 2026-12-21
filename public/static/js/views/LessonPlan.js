"use strict";

window.LessonPlan = function LessonPlan({
  setCurrentView,
  activePlanView,
  normalizePlanData,
  allLocalSkills,
  exportStudentWorksheetDocx,
  exportTeacherGuideDocx,
  exportPlanToA4PDF,
  exportPlanToDocx,
  handleOpenEditPlan,
  onGenerateSupportMaterial,
  supportLoadingId,
  supportAiReady,
  supportAiMessage
}) {
  if (!activePlanView) return null;
  const poolSkills = Array.isArray(allLocalSkills) && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || [];
  const componentePlano = typeof window.resolveComponenteDoPlano === 'function' ? window.resolveComponenteDoPlano(activePlanView, poolSkills) : activePlanView.disciplina || 'Componente Curricular';
  // Exibição de data (Agente Exibição): window.formatPlanDate com typeof
  // check + fallback local mínimo dd/mm/aaaa. Só exibição, sem mudar dados.
  const _formatPlanDate = typeof window !== 'undefined' && typeof window.formatPlanDate === 'function' ? window.formatPlanDate : function (plan) {
    try {
      var input = plan;
      if (typeof input === 'string' || typeof input === 'number' || input instanceof Date) input = {
        data: input
      };
      var parseFn = typeof window !== 'undefined' && typeof window.parsePlanDate === 'function' ? window.parsePlanDate : function (p) {
        try {
          if (!p || typeof p !== 'object') return null;
          var raw = p.data !== undefined && p.data !== null && p.data !== '' ? p.data : p.created_at;
          if (raw === undefined || raw === null) return null;
          if (typeof raw !== 'string') return null;
          var s = raw.trim();
          if (!s) return null;
          if (s.toLowerCase() === 'hoje') return new Date();
          var br = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
          if (br) return new Date(parseInt(br[3], 10), parseInt(br[2], 10) - 1, parseInt(br[1], 10));
          var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (iso) return new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10));
          var d = new Date(s);
          return isNaN(d.getTime()) ? null : d;
        } catch (e) {
          return null;
        }
      };
      var dt = parseFn(input);
      if (!dt || !(dt instanceof Date) || isNaN(dt.getTime())) return 'Hoje';
      var dd = String(dt.getDate()).padStart(2, '0');
      var mm = String(dt.getMonth() + 1).padStart(2, '0');
      return dd + '/' + mm + '/' + dt.getFullYear();
    } catch (e) {
      return 'Hoje';
    }
  };
  return /*#__PURE__*/React.createElement("div", {
    key: "lesson-plan-view",
    className: "w-full min-w-0 max-w-full overflow-x-hidden flex flex-col min-h-screen bg-background pb-40 md:pb-12"
  }, /*#__PURE__*/React.createElement("header", {
    className: "sticky top-0 z-30 px-3 sm:px-6 lg:px-8 py-3 bg-background border-b border-border flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 shadow-xs w-full min-w-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5 min-w-0"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('saved_plans'),
    className: "w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-border bg-background text-muted-foreground hover:bg-muted hover:text-primary flex items-center justify-center transition cursor-pointer shrink-0",
    title: "Voltar para Meus Planos"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px]"
  }, "arrow_back")), /*#__PURE__*/React.createElement("div", {
    className: "min-w-0 flex-1"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5 min-w-0"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "font-extrabold text-sm sm:text-base text-foreground leading-tight truncate"
  }, activePlanView.tema || 'Plano de Aula'), /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-xs font-bold bg-accent text-primary border border-border shrink-0"
  }, /*#__PURE__*/React.createElement("span", null, "BNCC"))), /*#__PURE__*/React.createElement("p", {
    className: "text-xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 truncate"
  }, /*#__PURE__*/React.createElement("span", null, componentePlano), /*#__PURE__*/React.createElement("span", null, "\u2022"), /*#__PURE__*/React.createElement("span", null, activePlanView.serie || 'Série'), /*#__PURE__*/React.createElement("span", null, "\u2022"), /*#__PURE__*/React.createElement("span", null, activePlanView.duracao || '100 min')))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5 flex-wrap justify-between md:justify-end w-full md:w-auto shrink-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => exportStudentWorksheetDocx(activePlanView),
    className: "px-2.5 py-1.5 rounded-full bg-[#00b87a] hover:brightness-110 text-white text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs",
    title: "Baixar Caderno de Atividades para os Estudantes (.docx)"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "assignment"), /*#__PURE__*/React.createElement("span", null, "Ficha Aluno")), /*#__PURE__*/React.createElement("button", {
    onClick: () => exportTeacherGuideDocx(activePlanView),
    className: "px-2.5 py-1.5 rounded-full bg-primary text-primary-foreground hover:brightness-110 text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs",
    title: "Baixar Roteiro Docente com Cronograma e Gabarito (.docx)"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "menu_book"), /*#__PURE__*/React.createElement("span", null, "Roteiro Prof."))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: exportPlanToA4PDF,
    className: "px-2.5 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer",
    title: "Baixar PDF A4"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] text-rose-600"
  }, "picture_as_pdf"), /*#__PURE__*/React.createElement("span", null, "PDF")), /*#__PURE__*/React.createElement("button", {
    onClick: () => exportPlanToDocx(activePlanView, allLocalSkills),
    className: "px-2.5 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer",
    title: "Baixar DOCX"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] text-primary"
  }, "description"), /*#__PURE__*/React.createElement("span", null, "Word")), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleOpenEditPlan(activePlanView),
    className: "px-2.5 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs sm:text-xs font-semibold transition flex items-center gap-1 cursor-pointer",
    title: "Editar Plano"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "edit"))))), /*#__PURE__*/React.createElement("div", {
    className: "p-2 sm:p-6 lg:p-8 flex-1 flex justify-center bg-muted w-full min-w-0 max-w-full overflow-x-hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "max-w-[820px] w-full shadow-card rounded-xl sm:rounded-2xl overflow-hidden border border-border bg-white min-w-0"
  }, (() => {
    const plan = normalizePlanData(activePlanView, allLocalSkills);
    const serieComp = typeof window.resolveSerieComponente === 'function' ? window.resolveSerieComponente(plan, poolSkills) : plan.serie_componente || `${plan.serie}: ${plan.disciplina}`;
    const auditoria = typeof window.linhaAuditoriaHabilidades === 'function' ? window.linhaAuditoriaHabilidades(plan, poolSkills) : '';
    return /*#__PURE__*/React.createElement("article", {
      id: "a4-plan-sheet",
      className: "a4-page bg-white text-slate-900 w-full p-4 sm:p-8 md:p-12 relative border-0 rounded-none shadow-none text-left min-w-0 max-w-full overflow-visible ",
      style: {
        backgroundColor: '#ffffff',
        color: '#0f1419',
        fontFamily: "'Open Sans', sans-serif",
        border: 'none',
        borderRadius: '0',
        boxShadow: 'none'
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "border-b-2 border-foreground pb-4 mb-5"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center justify-between gap-3 mb-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-xs sm:text-sm font-black text-foreground uppercase tracking-wide truncate"
    }, serieComp), /*#__PURE__*/React.createElement("span", {
      className: "inline-flex items-center gap-1 px-2.5 py-0.5 bg-accent border border-border rounded-full text-primary text-xs font-bold shrink-0"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[14px] text-primary"
    }, "verified"), /*#__PURE__*/React.createElement("span", null, "BNCC & Diretrizes"))), /*#__PURE__*/React.createElement("h1", {
      className: "text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight"
    }, plan.tema), /*#__PURE__*/React.createElement("div", {
      className: "flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2.5"
    }, /*#__PURE__*/React.createElement("span", {
      className: "flex items-center gap-1"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[14px]"
    }, "timer"), plan.duracao), /*#__PURE__*/React.createElement("span", null, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "flex items-center gap-1"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[14px]"
    }, "psychology"), plan.metodologia), /*#__PURE__*/React.createElement("span", null, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "flex items-center gap-1"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[14px]"
    }, "calendar_month"), _formatPlanDate(plan)), /*#__PURE__*/React.createElement("span", null, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "text-slate-500 font-mono text-xs"
    }, "Motor: ", plan.ai_engine)), auditoria && /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-slate-500 dark:text-slate-400 mt-2 font-medium"
    }, auditoria)), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 page-break-inside-avoid"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-primary text-[18px]"
    }, "visibility"), /*#__PURE__*/React.createElement("span", null, "Vis\xE3o Geral da Aula")), /*#__PURE__*/React.createElement("p", {
      className: "text-xs sm:text-sm text-slate-800 leading-relaxed text-justify"
    }, plan.visao_geral)), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 page-break-inside-avoid"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "text-base font-bold text-slate-900 mb-2.5 border-b border-slate-200 pb-1 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-primary text-[18px]"
    }, "account_tree"), /*#__PURE__*/React.createElement("span", null, "Habilidades da BNCC & Diretrizes do RN")), /*#__PURE__*/React.createElement("div", {
      className: "space-y-2.5"
    }, (plan.habilidades || []).map((hab, i) => /*#__PURE__*/React.createElement("div", {
      key: i,
      className: "p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-start gap-2.5"
    }, /*#__PURE__*/React.createElement("span", {
      className: "inline-block bg-foreground text-background font-mono font-bold text-xs px-2.5 py-1 rounded-md shrink-0 self-start"
    }, hab.codigo), /*#__PURE__*/React.createElement("p", {
      className: "text-xs sm:text-sm text-slate-800 leading-relaxed text-justify flex-1"
    }, hab.descricao))))), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 page-break-inside-avoid"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-primary text-[18px]"
    }, "inventory_2"), /*#__PURE__*/React.createElement("span", null, "Materiais Necess\xE1rios")), /*#__PURE__*/React.createElement("ul", {
      className: "space-y-1.5 text-xs sm:text-sm text-slate-800"
    }, (plan.materiais_necessarios || []).map((mat, i) => /*#__PURE__*/React.createElement("li", {
      key: i,
      className: "flex items-start gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-primary font-bold"
    }, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "leading-relaxed"
    }, mat))))), (() => {
      const recursos = Array.isArray(plan.recursos_digitais) ? plan.recursos_digitais : [];
      if (recursos.length === 0) return null;
      const icone = {
        video: 'youtube',
        app: 'apps',
        ferramenta: 'build',
        dica: 'lightbulb'
      };
      const rotulos = {
        video: 'Vídeo',
        app: 'App',
        ferramenta: 'Ferramenta',
        dica: 'Dica'
      };
      return /*#__PURE__*/React.createElement("section", {
        className: "mb-6 page-break-inside-avoid"
      }, /*#__PURE__*/React.createElement("h2", {
        className: "text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "material-symbols-outlined text-primary text-[18px]"
      }, "devices"), /*#__PURE__*/React.createElement("span", null, "Recursos Digitais & Sugest\xF5es")), /*#__PURE__*/React.createElement("div", {
        className: "space-y-2.5"
      }, recursos.map((recurso, i) => /*#__PURE__*/React.createElement("div", {
        key: recurso.id || i,
        className: "p-3.5 bg-slate-50 rounded-xl border border-slate-200/90"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-start gap-2.5"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "material-symbols-outlined text-primary text-[18px] shrink-0 mt-0.5"
      }, icone[recurso.tipo] || 'link'), /*#__PURE__*/React.createElement("div", {
        className: "min-w-0 flex-1"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex flex-wrap items-center gap-2"
      }, recurso.url ? /*#__PURE__*/React.createElement("a", {
        href: recurso.url,
        target: "_blank",
        rel: "noopener noreferrer",
        className: "text-sm font-bold text-slate-900 underline-offset-2 hover:underline hover:text-primary break-words"
      }, recurso.titulo) : /*#__PURE__*/React.createElement("span", {
        className: "text-sm font-bold text-slate-900 break-words"
      }, recurso.titulo), /*#__PURE__*/React.createElement("span", {
        className: "inline-flex items-center px-2 py-0.5 rounded-full border border-slate-200 bg-white text-[10px] font-bold uppercase tracking-wide text-slate-600"
      }, rotulos[recurso.tipo] || recurso.tipo)), recurso.descricao && /*#__PURE__*/React.createElement("p", {
        className: "text-xs sm:text-sm text-slate-800 leading-relaxed mt-1"
      }, recurso.descricao), recurso.dica_professor && /*#__PURE__*/React.createElement("p", {
        className: "text-[11px] text-slate-600 italic mt-1.5"
      }, "Dica para o professor: ", recurso.dica_professor), recurso.dica_aluno && /*#__PURE__*/React.createElement("p", {
        className: "text-[11px] text-slate-600 italic mt-1"
      }, "Dica para o aluno: ", recurso.dica_aluno), recurso.fonte && /*#__PURE__*/React.createElement("p", {
        className: "text-[10px] text-slate-500 mt-1.5"
      }, "Fonte: ", recurso.fonte)))))));
    })(), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 page-break-inside-avoid"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-primary text-[18px]"
    }, "checklist"), /*#__PURE__*/React.createElement("span", null, "Prepara\xE7\xE3o Necess\xE1ria")), /*#__PURE__*/React.createElement("ul", {
      className: "space-y-1.5 text-xs sm:text-sm text-slate-800"
    }, (plan.preparacao_necessaria || []).map((prep, i) => /*#__PURE__*/React.createElement("li", {
      key: i,
      className: "flex items-start gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-primary font-bold"
    }, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "leading-relaxed"
    }, prep))))), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 page-break-inside-avoid"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-amber-600 text-[18px]"
    }, "warning"), /*#__PURE__*/React.createElement("span", null, "Equ\xEDvocos Comuns")), /*#__PURE__*/React.createElement("div", {
      className: "space-y-2.5"
    }, (plan.equivocos_comuns || []).map((eq, i) => /*#__PURE__*/React.createElement("div", {
      key: i,
      className: "p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 text-xs sm:text-sm text-slate-800 leading-relaxed"
    }, /*#__PURE__*/React.createElement("p", {
      className: "font-semibold text-amber-950 mb-1"
    }, "\u2022 ", typeof eq === 'string' ? eq : eq.equivoco, eq.onde_abordar && /*#__PURE__*/React.createElement("span", {
      className: "text-slate-600 font-normal"
    }, " Este equ\xEDvoco deve ser abordado na ", eq.onde_abordar, ".")), eq.estrategias && /*#__PURE__*/React.createElement("p", {
      className: "text-slate-700"
    }, /*#__PURE__*/React.createElement("strong", {
      className: "text-amber-900"
    }, "Estrat\xE9gias:"), " ", eq.estrategias))))), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 space-y-5"
    }, (plan.atividades || []).map((ativ, i) => /*#__PURE__*/React.createElement("div", {
      key: i,
      className: "p-5 bg-slate-50 rounded-2xl border border-slate-200/90 page-break-inside-avoid space-y-3"
    }, /*#__PURE__*/React.createElement("h3", {
      className: "text-base font-extrabold text-foreground border-b border-slate-200 pb-1.5 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: "w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0"
    }, i + 1), /*#__PURE__*/React.createElement("span", null, ativ.titulo)), ativ.visao_geral && /*#__PURE__*/React.createElement("p", {
      className: "text-xs sm:text-sm text-slate-800 leading-relaxed"
    }, /*#__PURE__*/React.createElement("strong", {
      className: "text-slate-900"
    }, "Vis\xE3o Geral da Atividade:"), " ", ativ.visao_geral), ativ.descricao && /*#__PURE__*/React.createElement("div", {
      className: "text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line"
    }, /*#__PURE__*/React.createElement("strong", {
      className: "text-slate-900 block mb-1"
    }, "Descri\xE7\xE3o:"), /*#__PURE__*/React.createElement("p", {
      className: "text-slate-700 text-justify"
    }, ativ.descricao)), ativ.equivoco_comum && /*#__PURE__*/React.createElement("div", {
      className: "p-3 bg-amber-50/90 rounded-xl border border-amber-200 text-xs text-slate-800"
    }, /*#__PURE__*/React.createElement("strong", {
      className: "text-amber-950"
    }, "Equ\xEDvoco Comum:"), " ", ativ.equivoco_comum), ativ.diferenciacao && /*#__PURE__*/React.createElement("div", {
      className: "p-3 bg-emerald-50/90 rounded-xl border border-emerald-200 text-xs text-slate-800"
    }, /*#__PURE__*/React.createElement("strong", {
      className: "text-emerald-950"
    }, "Diferencia\xE7\xE3o:"), " ", ativ.diferenciacao)))), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 p-5 bg-accent/40 rounded-2xl border border-border page-break-inside-avoid space-y-3"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "text-base font-bold text-foreground border-b border-border pb-1.5 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-primary text-[18px]"
    }, "quiz"), /*#__PURE__*/React.createElement("span", null, "Avalia\xE7\xE3o / Ticket de Sa\xEDda")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
      className: "text-xs sm:text-sm text-slate-900 font-semibold mb-1"
    }, "Tarefa:"), /*#__PURE__*/React.createElement("p", {
      className: "text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-border"
    }, plan.avaliacao?.tarefa || 'Os alunos devem escrever uma breve síntese demonstrando a compreensão dos conceitos fundamentais.')), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
      className: "text-xs sm:text-sm text-foreground font-semibold mb-1"
    }, "Resposta Exemplar:"), /*#__PURE__*/React.createElement("p", {
      className: "text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-border text-justify"
    }, plan.avaliacao?.resposta_exemplar || 'O aluno deve argumentar demonstrando domínio conceitual e relacionando causas e consequências com fundamentação crítica.'))), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 p-5 bg-muted rounded-2xl border border-border page-break-inside-avoid",
      "aria-label": "Materiais de apoio ao professor"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "text-base font-bold text-foreground mb-1 flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-primary text-[18px]"
    }, "auto_awesome"), /*#__PURE__*/React.createElement("span", null, "Materiais de apoio ao professor")), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground mb-3"
    }, "Clique para gerar um material a partir deste plano. O resultado abre em um modal com copiar e baixar DOCX."), /*#__PURE__*/React.createElement("div", {
      className: "flex flex-nowrap w-full overflow-x-auto"
    }, [{
      id: 'dever_casa',
      label: 'Dever de casa',
      icon: 'home_work',
      title: 'Crie uma atividade de dever de casa que ajude a absorver o conteúdo desta aula'
    }, {
      id: 'mais_opcoes',
      label: 'Mais opções',
      icon: 'diversity_3',
      title: 'Inclua mais opções para os estudantes.'
    }, {
      id: 'avaliacoes_formativas',
      label: 'Avaliações formativas',
      icon: 'quiz',
      title: 'Desenvolva avaliações formativas (por exemplo, atividades de conclusão, enquetes rápidas) para cada atividade.'
    }, {
      id: 'ganchos',
      label: 'Mais ganchos',
      icon: 'bolt',
      title: 'Criar mais ganchos'
    }, {
      id: 'teste_10x5',
      label: 'Teste 10x5',
      icon: 'assignment',
      title: 'Crie um teste com 10 perguntas, cada pergunta com 5 alternativas'
    }].map(b => /*#__PURE__*/React.createElement("button", {
      key: b.id,
      type: "button",
      title: b.title,
      disabled: !supportAiReady || supportLoadingId === b.id,
      onClick: () => {
        if (typeof onGenerateSupportMaterial === 'function') onGenerateSupportMaterial(b.id, activePlanView);
      },
      className: "flex-1 px-3.5 py-2 rounded-none bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer min-h-[44px] border-r border-white/20 last:border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: 'material-symbols-outlined text-[16px] text-white' + (supportLoadingId === b.id ? ' animate-spin' : '')
    }, supportLoadingId === b.id ? 'progress_activity' : b.icon), /*#__PURE__*/React.createElement("span", null, supportLoadingId === b.id ? 'Gerando...' : b.label)))), !supportAiReady && supportAiMessage && /*#__PURE__*/React.createElement("p", {
      className: "mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2",
      role: "status"
    }, supportAiMessage)), /*#__PURE__*/React.createElement("div", {
      className: "mt-8 pt-6 border-t-2 border-slate-300 page-break-inside-avoid"
    }, /*#__PURE__*/React.createElement("div", {
      className: "grid grid-cols-2 gap-8 text-center text-xs"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      className: "border-b border-slate-400 pb-1 mb-1"
    }), /*#__PURE__*/React.createElement("span", {
      className: "font-bold text-slate-700 block"
    }, "Assinatura do(a) Professor(a)"), /*#__PURE__*/React.createElement("span", {
      className: "text-xs text-slate-500"
    }, "Docente Respons\xE1vel")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      className: "border-b border-slate-400 pb-1 mb-1"
    }), /*#__PURE__*/React.createElement("span", {
      className: "font-bold text-slate-700 block"
    }, "Coordena\xE7\xE3o Pedag\xF3gica"), /*#__PURE__*/React.createElement("span", {
      className: "text-xs text-slate-500"
    }, "Visto / Homologa\xE7\xE3o")))), /*#__PURE__*/React.createElement("div", {
      className: "mt-6 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-1"
    }, /*#__PURE__*/React.createElement("span", null, "DocenteIA \u2022 Plataforma Nacional de Planejamento Curricular Integrado \xE0 BNCC"), /*#__PURE__*/React.createElement("span", null, "Documento Pedag\xF3gico V\xE1lido para Registro de Classe")));
  })())));
};
