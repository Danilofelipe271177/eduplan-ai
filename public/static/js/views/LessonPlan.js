"use strict";

// ═══════════════════════════════════════════════════════════════════════════
// MATERIAIS DE APOIO AO PROFESSOR — catálogo visual das 5 categorias.
//
// As categorias (rótulo, ícone, paleta semântica accent/soft/line, descrição
// e filtros da biblioteca) e os helpers do material salvo moram em
// `js/constants/support-categories.js` (script clássico: window.SUPPORT_*),
// porque o modal do material (SupportMaterialModal.jsx) precisa da MESMA
// paleta — o material carrega a cor da categoria nos dois lugares.
//
// Os ids NÃO mudam: são os mesmos de SUPPORT_PRESETS (app.jsx) — o material
// gerado é salvo no plano por `tipo`, então o badge da biblioteca e o botão
// "Gerar com IA" precisam falar a mesma língua do preset.
// ═══════════════════════════════════════════════════════════════════════════
const SUP_CATEGORIAS = window.SUPPORT_CATEGORIAS || [];

// Resumo curto do material salvo — usado no card da biblioteca.
const supResumoMaterial = material => window.suporteResumoMaterial && window.suporteResumoMaterial(material) || '';

// Descrição curta do material salvo (visão geral/objetivo/instruções).
const supDescricaoMaterial = material => window.suporteDescricaoMaterial && window.suporteDescricaoMaterial(material) || '';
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
  onOpenOrGenerateSupport,
  onCopySupportMaterial,
  onDownloadSupportDocx,
  onOpenSupportDocs,
  supportLoadingId,
  supportAiReady,
  supportAiMessage,
  onCompartilharProfessores,
  authUsuario
}) {
  // Filtro da biblioteca de materiais (antes do early return: hooks sempre).
  const [filtroSuporte, setFiltroSuporte] = React.useState('todos');
  if (!activePlanView) return null;
  // Compartilhamento: nível de acesso neste plano (sem metadado = dono).
  const nivelAcesso = activePlanView._compartilhamento && activePlanView._compartilhamento.nivel || 'dono';
  const ehDonoPlano = nivelAcesso === 'dono';
  const podeEditarPlano = ehDonoPlano || nivelAcesso === 'editar';
  const podeComentarPlano = podeEditarPlano || nivelAcesso === 'comentar';
  const rotuloNivelAcesso = {
    visualizar: 'Pode visualizar',
    comentar: 'Pode comentar',
    editar: 'Pode editar'
  }[nivelAcesso] || '';
  // Materiais de apoio já gerados e salvos neste plano (por tipo).
  const materiais = Array.isArray(activePlanView.materiais_de_apoio_professor) ? activePlanView.materiais_de_apoio_professor : [];
  // Derivados da nova "Copiloto IA": categoria de cada material, contagem do
  // kit e a lista já filtrada (Todos / Impressão / Avaliações).
  const supCategoriaDe = tipo => window.suporteCategoriaDe && window.suporteCategoriaDe(tipo) || window.SUPPORT_CATEGORIA_PADRAO || {
    id: '',
    rotulo: 'Material de apoio',
    icone: 'auto_awesome',
    accent: '#0866ff',
    soft: '#e7f0ff',
    line: '#bcd6ff',
    descricao: '',
    rodape: '',
    prompt: '',
    filtros: []
  };
  const supGerados = materiais.length;
  const supVisiveis = materiais.filter(m => {
    if (filtroSuporte === 'todos') return true;
    return supCategoriaDe(m.tipo).filtros.indexOf(filtroSuporte) !== -1;
  });
  const supNanoBaixando = /baixando|download/i.test(supportAiMessage || '');
  const poolSkills = Array.isArray(allLocalSkills) && allLocalSkills.length > 0 ? allLocalSkills : window._bncc_skills_cache || [];
  // Eixo visual (Task 6): planos salvos guardam so {codigo, descricao}, entao o slug
  // do eixo e resolvido por codigo no pool. Pool vazio (primeiro paint/offline) ou
  // codigo fora do pool deixa a habilidade sem cor — nunca lanca. O guard mantem a
  // view de pé se eixo-theme.js nao carregou (ex.: suite Jest que renderiza sem ele).
  const mapaEixo = window.EixoTheme && typeof window.EixoTheme.mapa === 'function' ? window.EixoTheme.mapa(poolSkills) : new Map();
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
  }, /*#__PURE__*/React.createElement(window.PlanPageHeader, {
    title: activePlanView.tema || 'Plano de Aula',
    subtitle: `${componentePlano} • ${activePlanView.serie || 'Série'} • ${activePlanView.duracao || '100 min'}`,
    badge: "BNCC",
    badgeSealIcon: "verified",
    badgeClassName: "plan-pill--bncc",
    onBack: () => setCurrentView('saved_plans'),
    actions: /*#__PURE__*/React.createElement(window.PlanActions, null, /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => exportStudentWorksheetDocx(activePlanView),
      className: "plan-btn plan-btn--primary",
      "aria-label": "Ficha Aluno",
      title: "Baixar Caderno de Atividades para os Estudantes (.docx)"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "clipboard-text"
    }), /*#__PURE__*/React.createElement("span", null, "Ficha Aluno")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => exportTeacherGuideDocx(activePlanView),
      className: "plan-btn plan-btn--tonal",
      "aria-label": "Roteiro Prof.",
      title: "Baixar Roteiro Docente com Cronograma e Gabarito (.docx)"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "book-open"
    }), /*#__PURE__*/React.createElement("span", null, "Roteiro Prof.")), /*#__PURE__*/React.createElement("span", {
      className: "plan-actions__divider",
      "aria-hidden": "true"
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => window.DocenteImpressao && window.DocenteImpressao.abrirPrevia(activePlanView, {
        professor: authUsuario && authUsuario.nome,
        pool: allLocalSkills
      }),
      className: "plan-btn plan-btn--ghost",
      "data-plan-action": "imprimir-paginado",
      "aria-label": "Imprimir",
      title: "Pr\xE9via paginada A4 para imprimir ou salvar em PDF"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "printer"
    }), /*#__PURE__*/React.createElement("span", null, "Imprimir")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: exportPlanToA4PDF,
      className: "plan-btn plan-btn--ghost",
      "aria-label": "PDF",
      title: "Baixar PDF A4"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "file-text"
    }), /*#__PURE__*/React.createElement("span", null, "PDF")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => window.openPlanInGoogleDocs(activePlanView, allLocalSkills),
      className: "plan-btn plan-btn--ghost",
      "data-plan-action": "google-docs",
      "aria-label": "Google Docs",
      title: "Abrir plano completo no Google Docs"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "google-logo"
    }), /*#__PURE__*/React.createElement("span", null, "Google Docs")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => exportPlanToDocx(activePlanView, allLocalSkills),
      className: "plan-btn plan-btn--ghost",
      "data-plan-action": "download-docx",
      "aria-label": "Baixar DOCX",
      title: "Baixar arquivo .docx"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "download"
    }), /*#__PURE__*/React.createElement("span", null, "DOCX")), ehDonoPlano && authUsuario && onCompartilharProfessores && /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => onCompartilharProfessores(activePlanView),
      className: "plan-btn plan-btn--ghost",
      "aria-label": "Compartilhar com professores",
      title: "Compartilhar com professores (visualizar, comentar ou editar)"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "users"
    }), /*#__PURE__*/React.createElement("span", null, "Compartilhar")), podeEditarPlano && /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => handleOpenEditPlan(activePlanView),
      className: "plan-btn plan-btn--ghost plan-btn--icon",
      "aria-label": "Editar",
      title: "Editar Plano"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon text-[16px]",
      "data-icon": "pencil"
    })))
  }), !ehDonoPlano && /*#__PURE__*/React.createElement("div", {
    role: "status",
    className: "mx-2 sm:mx-6 lg:mx-8 mt-3 rounded-2xl border border-border bg-primary/5 px-4 py-2.5 text-sm text-foreground flex flex-wrap items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px] text-primary",
    "data-icon": "users"
  }), /*#__PURE__*/React.createElement("span", null, "Plano compartilhado por", ' ', /*#__PURE__*/React.createElement("strong", null, activePlanView._compartilhamento.donoNome || activePlanView._compartilhamento.donoEmail || 'outro professor'), ' • Seu acesso: ', /*#__PURE__*/React.createElement("strong", null, rotuloNivelAcesso), nivelAcesso === 'visualizar' && ' (somente leitura)')), /*#__PURE__*/React.createElement("div", {
    className: "p-2 sm:p-6 lg:p-8 flex-1 flex justify-center bg-muted w-full min-w-0 max-w-full overflow-x-hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "max-w-[820px] w-full rounded-xl sm:rounded-2xl overflow-hidden border border-border bg-white min-w-0"
  }, (() => {
    const plan = normalizePlanData(activePlanView, allLocalSkills);
    const serieComp = typeof window.resolveSerieComponente === 'function' ? window.resolveSerieComponente(plan, poolSkills) : plan.serie_componente || `${plan.serie}: ${plan.disciplina}`;
    const auditoria = typeof window.linhaAuditoriaHabilidades === 'function' ? window.linhaAuditoriaHabilidades(plan, poolSkills) : '';
    // Numeracao dinamica de secoes (mesma logica de google-docs.js:
    // so as secoes efetivamente emitidas recebem numero, sem buracos
    // quando secao intermediaria esta vazia).
    let secoesEmitidas = 0;
    const proximoNumeroSecao = () => {
      secoesEmitidas += 1;
      return secoesEmitidas;
    };
    return /*#__PURE__*/React.createElement("article", {
      id: "a4-plan-sheet",
      className: "pdf-page",
      style: {
        backgroundColor: '#ffffff',
        color: '#0f1419',
        fontFamily: "'Open Sans', sans-serif"
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "pdf-header"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pdf-selo",
      "aria-hidden": "true"
    }, /*#__PURE__*/React.createElement("span", {
      className: "app-icon",
      "data-icon": "seal-check",
      style: {
        color: '#ffffff'
      }
    })), /*#__PURE__*/React.createElement("div", {
      className: "pdf-header-body"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-badge"
    }, serieComp), /*#__PURE__*/React.createElement("h1", {
      className: "pdf-text-xl"
    }, plan.tema), /*#__PURE__*/React.createElement("div", {
      className: "pdf-meta"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-chip accent"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "timer",
      style: {
        marginRight: 2
      }
    }), plan.duracao), /*#__PURE__*/React.createElement("span", {
      className: "pdf-chip accent"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "brain",
      style: {
        marginRight: 2
      }
    }), plan.metodologia), /*#__PURE__*/React.createElement("span", {
      className: "pdf-chip accent"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "calendar",
      style: {
        marginRight: 2
      }
    }), _formatPlanDate(plan)), /*#__PURE__*/React.createElement("span", {
      className: "pdf-chip accent"
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: 'monospace',
        fontSize: '7.5pt',
        marginRight: 2
      }
    }, "Motor:"), plan.ai_engine)), auditoria && /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        color: 'var(--pdf-neutral)',
        marginTop: '2mm'
      }
    }, auditoria))), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-numero"
    }, proximoNumeroSecao()), ". Vis\xE3o Geral da Aula"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
    }, /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-base",
      style: {
        textAlign: 'justify',
        lineHeight: 1.6
      }
    }, plan.visao_geral))), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-numero"
    }, proximoNumeroSecao()), ". Habilidades da BNCC & Diretrizes do RN"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "space-y-2.5"
    }, (plan.habilidades || []).map((hab, i) => {
      const slug = mapaEixo.get(hab.codigo) || (window.EixoTheme ? window.EixoTheme.doCodigo(hab.codigo, poolSkills) : null);
      const eixo = slug ? window.EixoTheme.lista().find(e => e.slug === slug) : null;
      return /*#__PURE__*/React.createElement("div", {
        key: i,
        className: 'p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-start gap-2.5 ' + (slug ? 'eixo-bar eixo--' + slug : '')
      }, /*#__PURE__*/React.createElement("span", {
        className: "inline-block bg-foreground text-background font-mono font-bold text-xs px-2.5 py-1 rounded-md shrink-0 self-start"
      }, hab.codigo), eixo && /*#__PURE__*/React.createElement("span", {
        className: 'eixo-chip eixo--' + slug + ' self-start mt-1',
        title: 'Eixo: ' + eixo.nome
      }, eixo.curto), /*#__PURE__*/React.createElement("p", {
        className: "text-xs sm:text-sm text-slate-800 leading-relaxed text-justify flex-1"
      }, hab.descricao));
    })))), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-numero"
    }, proximoNumeroSecao()), ". Materiais Necess\xE1rios"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
    }, /*#__PURE__*/React.createElement("ul", {
      className: "space-y-1.5 text-xs sm:text-sm text-slate-800"
    }, (plan.materiais_necessarios || []).map((mat, i) => /*#__PURE__*/React.createElement("li", {
      key: i,
      className: "flex items-start gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-primary font-bold"
    }, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "leading-relaxed"
    }, mat)))))), (() => {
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
        className: "pdf-section"
      }, /*#__PURE__*/React.createElement("h2", {
        className: "pdf-section-title"
      }, /*#__PURE__*/React.createElement("span", {
        className: "pdf-numero"
      }, proximoNumeroSecao()), ". Recursos Digitais & Sugest\xF5es"), /*#__PURE__*/React.createElement("div", {
        className: "pdf-card"
      }, /*#__PURE__*/React.createElement("div", {
        className: "space-y-2.5"
      }, recursos.map((recurso, i) => /*#__PURE__*/React.createElement("div", {
        key: recurso.id || i,
        className: "p-3.5 bg-slate-50 rounded-xl border border-slate-200/90"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-start gap-2.5"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon text-primary text-[18px] shrink-0 mt-0.5",
        "data-icon": icone[recurso.tipo] || 'link'
      }), /*#__PURE__*/React.createElement("div", {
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
      }, "Fonte: ", recurso.fonte))))))));
    })(), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-numero"
    }, proximoNumeroSecao()), ". Prepara\xE7\xE3o Pr\xE9via"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
    }, /*#__PURE__*/React.createElement("ul", {
      className: "space-y-1.5 text-xs sm:text-sm text-slate-800"
    }, (plan.preparacao_necessaria || []).map((prep, i) => /*#__PURE__*/React.createElement("li", {
      key: i,
      className: "flex items-start gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-primary font-bold"
    }, "\u2022"), /*#__PURE__*/React.createElement("span", {
      className: "leading-relaxed"
    }, prep)))))), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-numero"
    }, proximoNumeroSecao()), ". Equ\xEDvocos Comuns & Estrat\xE9gias Pedag\xF3gicas"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
    }, /*#__PURE__*/React.createElement("div", {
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
    }, "Estrat\xE9gias:"), " ", eq.estrategias)))))), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-numero"
    }, proximoNumeroSecao()), ". Sequ\xEAncia Did\xE1tica (Atividades)"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
    }, /*#__PURE__*/React.createElement("table", {
      className: "pdf-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
      style: {
        width: '26mm'
      }
    }, "Tempo"), /*#__PURE__*/React.createElement("th", null, "Atividade"))), /*#__PURE__*/React.createElement("tbody", null, (plan.atividades || []).map((ativ, i) => /*#__PURE__*/React.createElement("tr", {
      key: i,
      className: "pdf-activity-row"
    }, /*#__PURE__*/React.createElement("td", {
      className: "pdf-activity-time"
    }, ativ.tempo || (i === 0 ? 'Início' : '—')), /*#__PURE__*/React.createElement("td", {
      className: "pdf-activity-body"
    }, /*#__PURE__*/React.createElement("div", {
      className: "space-y-1.5"
    }, /*#__PURE__*/React.createElement("h3", {
      className: "pdf-text-base",
      style: {
        fontWeight: 800,
        color: 'var(--pdf-primary-dark)',
        margin: 0
      }
    }, ativ.titulo), ativ.visao_geral && /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        margin: 0,
        lineHeight: 1.5
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontWeight: 700,
        color: 'var(--pdf-text-secondary)'
      }
    }, "Vis\xE3o Geral:"), " ", ativ.visao_geral), ativ.descricao && /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        margin: 0,
        lineHeight: 1.5
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontWeight: 700,
        color: 'var(--pdf-text-secondary)'
      }
    }, "Descri\xE7\xE3o:"), " ", ativ.descricao), ativ.equivoco_comum && /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        margin: 0,
        lineHeight: 1.5
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontWeight: 700,
        color: '#92400e'
      }
    }, "Interven\xE7\xE3o:"), " ", ativ.equivoco_comum), ativ.diferenciacao && /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        margin: 0,
        lineHeight: 1.5
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontWeight: 700,
        color: '#065f46'
      }
    }, "Diferencia\xE7\xE3o:"), " ", ativ.diferenciacao))))))))), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-numero"
    }, proximoNumeroSecao()), ". Avalia\xE7\xE3o da Aprendizagem & Ticket de Sa\xEDda"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "space-y-2.5"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        fontWeight: 700,
        color: 'var(--pdf-primary-dark)',
        margin: '0 0 1mm 0'
      }
    }, "Tarefa:"), /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        margin: 0,
        lineHeight: 1.6,
        background: 'var(--pdf-neutral-soft)',
        padding: '2mm',
        borderRadius: '4px',
        border: '1px solid var(--pdf-border-light)',
        textAlign: 'justify'
      }
    }, plan.avaliacao?.tarefa || 'Os alunos devem escrever uma breve síntese demonstrando a compreensão dos conceitos fundamentais.')), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        fontWeight: 700,
        color: 'var(--pdf-primary-dark)',
        margin: '0 0 1mm 0'
      }
    }, "Resposta Exemplar:"), /*#__PURE__*/React.createElement("p", {
      className: "pdf-text-sm",
      style: {
        margin: 0,
        lineHeight: 1.6,
        background: 'var(--pdf-neutral-soft)',
        padding: '2mm',
        borderRadius: '4px',
        border: '1px solid var(--pdf-border-light)',
        textAlign: 'justify'
      }
    }, plan.avaliacao?.resposta_exemplar || 'O aluno deve argumentar demonstrando domínio conceitual e relacionando causas e consequências com fundamentação crítica.'))))), /*#__PURE__*/React.createElement("section", {
      className: "mb-6 sup-shell",
      "aria-label": "Materiais de apoio ao professor"
    }, /*#__PURE__*/React.createElement("div", {
      className: "sup-banner"
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-glow sup-glow--a",
      "aria-hidden": "true"
    }), /*#__PURE__*/React.createElement("span", {
      className: "sup-glow sup-glow--b",
      "aria-hidden": "true"
    }), /*#__PURE__*/React.createElement("div", {
      className: "sup-banner-header"
    }, /*#__PURE__*/React.createElement("div", {
      className: "sup-pills"
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-pill sup-pill--ai"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "auto_awesome"
    }), "Copiloto Docente BNCC"), supportAiReady ? /*#__PURE__*/React.createElement("span", {
      className: "sup-pill sup-pill--nano"
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-dot sup-dot--live",
      "aria-hidden": "true"
    }), "Gemini Nano Local \u2022 100% Offline") : supNanoBaixando ? /*#__PURE__*/React.createElement("span", {
      className: "sup-pill sup-pill--nano-warn"
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-dot",
      "aria-hidden": "true"
    }), "Baixando o modelo", /*#__PURE__*/React.createElement("span", {
      className: "sup-progress",
      "aria-hidden": "true"
    })) : /*#__PURE__*/React.createElement("span", {
      className: "sup-pill sup-pill--nano-off"
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-dot",
      "aria-hidden": "true"
    }), "Gemini Nano indispon\xEDvel")), /*#__PURE__*/React.createElement("div", {
      className: "sup-counter"
    }, /*#__PURE__*/React.createElement("span", null, "Kit complementar"), /*#__PURE__*/React.createElement("strong", null, supGerados, " / ", SUP_CATEGORIAS.length, " ", supGerados === SUP_CATEGORIAS.length ? 'Prontos' : 'Gerados'))), /*#__PURE__*/React.createElement("div", {
      className: "sup-banner-body"
    }, /*#__PURE__*/React.createElement("h2", null, "Materiais de Apoio ao Professor"), /*#__PURE__*/React.createElement("p", null, "Complementos pedag\xF3gicos alinhados \xE0 BNCC, gerados em segundos pela IA que roda dentro do seu navegador \u2014 o plano n\xE3o sai do seu dispositivo."))), /*#__PURE__*/React.createElement("div", {
      className: "sup-zone"
    }, /*#__PURE__*/React.createElement("div", {
      className: "sup-zone-head"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", {
      className: "sup-zone-title"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "bolt"
    }), "Geradores r\xE1pidos de complementos"), /*#__PURE__*/React.createElement("p", {
      className: "sup-zone-sub"
    }, "Escolha uma categoria para gerar o complemento pedag\xF3gico a partir deste plano."))), /*#__PURE__*/React.createElement("div", {
      className: "sup-grid"
    }, SUP_CATEGORIAS.map(c => {
      const material = materiais.find(m => m.tipo === c.id);
      const gerando = supportLoadingId === c.id;
      const bloqueado = gerando || !supportAiReady && !material;
      return /*#__PURE__*/React.createElement("button", {
        key: c.id,
        type: "button",
        title: c.prompt,
        disabled: bloqueado,
        onClick: () => {
          if (typeof onOpenOrGenerateSupport === 'function') onOpenOrGenerateSupport(c.id, activePlanView);
        },
        className: 'sup-card' + (material ? ' sup-card--done' : ''),
        style: {
          '--sup-accent': c.accent,
          '--sup-soft': c.soft,
          '--sup-line': c.line
        }
      }, /*#__PURE__*/React.createElement("span", {
        className: "sup-card-top"
      }, /*#__PURE__*/React.createElement("span", {
        className: "sup-ico",
        "aria-hidden": "true"
      }, /*#__PURE__*/React.createElement("span", {
        className: "app-icon",
        "data-icon": c.icone
      })), gerando ? /*#__PURE__*/React.createElement("span", {
        className: "sup-state sup-state--gerando"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon",
        "data-icon": "progress_activity"
      }), "Gerando") : material ? /*#__PURE__*/React.createElement("span", {
        className: "sup-state sup-state--pronto"
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon",
        "data-icon": "check_circle"
      }), "Pronto") : /*#__PURE__*/React.createElement("span", {
        className: "sup-state sup-state--gerar"
      }, "Gerar com IA")), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
        className: "sup-card-title",
        style: {
          display: 'block'
        }
      }, c.rotulo), /*#__PURE__*/React.createElement("span", {
        className: "sup-card-desc",
        style: {
          display: 'block'
        }
      }, c.descricao)), /*#__PURE__*/React.createElement("span", {
        className: "sup-card-foot"
      }, /*#__PURE__*/React.createElement("span", {
        className: "sup-accent"
      }, material ? 'Abrir material' : c.rodape), /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon",
        "data-icon": "chevron_right"
      })));
    })), !supportAiReady && supportAiMessage && /*#__PURE__*/React.createElement("p", {
      className: "sup-note",
      role: "status"
    }, supportAiMessage)), /*#__PURE__*/React.createElement("div", {
      className: "sup-zone"
    }, /*#__PURE__*/React.createElement("div", {
      className: "sup-zone-head"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", {
      className: "sup-zone-title"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "auto_stories"
    }), "Cole\xE7\xE3o de materiais do plano"), /*#__PURE__*/React.createElement("p", {
      className: "sup-zone-sub"
    }, supGerados === 0 ? 'Nenhum material gerado ainda.' : `${supGerados} ${supGerados === 1 ? 'material pronto' : 'materiais prontos'} para aplicação`)), supGerados > 0 && /*#__PURE__*/React.createElement("div", {
      className: "sup-chips",
      role: "tablist",
      "aria-label": "Filtrar materiais de apoio"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      role: "tab",
      "aria-selected": filtroSuporte === 'todos',
      className: 'sup-chip' + (filtroSuporte === 'todos' ? ' sup-chip--active' : ''),
      onClick: () => setFiltroSuporte('todos')
    }, "Todos (", supGerados, ")"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      role: "tab",
      "aria-selected": filtroSuporte === 'impressao',
      className: 'sup-chip' + (filtroSuporte === 'impressao' ? ' sup-chip--active' : ''),
      onClick: () => setFiltroSuporte('impressao')
    }, "Impress\xE3o"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      role: "tab",
      "aria-selected": filtroSuporte === 'avaliacoes',
      className: 'sup-chip' + (filtroSuporte === 'avaliacoes' ? ' sup-chip--active' : ''),
      onClick: () => setFiltroSuporte('avaliacoes')
    }, "Avalia\xE7\xF5es"))), supVisiveis.length === 0 ? /*#__PURE__*/React.createElement("div", {
      className: "sup-empty"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "auto_awesome"
    }), /*#__PURE__*/React.createElement("h4", null, "Nenhum material gerado para este plano"), /*#__PURE__*/React.createElement("p", null, "Escolha um dos complementos acima para gerar em segundos com a IA local do navegador.")) : /*#__PURE__*/React.createElement("div", {
      className: "sup-list"
    }, supVisiveis.map(m => {
      const cat = supCategoriaDe(m.tipo);
      const titulo = m.titulo || 'Material sem título';
      const descricao = supDescricaoMaterial(m);
      const matchDesc = descricao ? descricao.match(/^([^:]+:)\s*(.+)$/) : null;
      return /*#__PURE__*/React.createElement("article", {
        key: m.id || m.tipo,
        className: "sup-mat",
        style: {
          '--sup-accent': cat.accent,
          '--sup-soft': cat.soft,
          '--sup-line': cat.line
        }
      }, /*#__PURE__*/React.createElement("div", {
        className: "sup-mat-head"
      }, /*#__PURE__*/React.createElement("span", {
        className: "sup-mat-ico",
        "aria-hidden": "true"
      }, /*#__PURE__*/React.createElement("span", {
        className: "app-icon",
        "data-icon": cat.icone
      })), /*#__PURE__*/React.createElement("div", {
        className: "sup-mat-meta"
      }, /*#__PURE__*/React.createElement("span", {
        className: "sup-mat-cat"
      }, cat.rotulo), /*#__PURE__*/React.createElement("span", {
        className: "sup-mat-info"
      }, /*#__PURE__*/React.createElement("span", {
        className: "sup-dot",
        "aria-hidden": "true"
      }), supResumoMaterial(m)))), /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "sup-mat-title",
        title: titulo,
        onClick: () => {
          if (typeof onOpenOrGenerateSupport === 'function') onOpenOrGenerateSupport(m.tipo || 'dever_casa', activePlanView);
        }
      }, titulo), descricao && /*#__PURE__*/React.createElement("p", {
        className: "sup-mat-desc"
      }, matchDesc ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("strong", {
        className: "sup-mat-desc-lead"
      }, matchDesc[1]), " ", matchDesc[2]) : descricao), /*#__PURE__*/React.createElement("div", {
        className: "sup-actions"
      }, /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "sup-btn sup-btn--primary",
        "aria-label": `Abrir e editar ${titulo}`,
        title: "Abrir e editar",
        onClick: () => {
          if (typeof onOpenOrGenerateSupport === 'function') onOpenOrGenerateSupport(m.tipo || 'dever_casa', activePlanView);
        }
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon",
        "data-icon": "edit_note"
      }), "Abrir"), /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "sup-btn",
        title: "Copiar texto",
        "aria-label": `Copiar texto de ${titulo}`,
        onClick: () => {
          if (typeof onCopySupportMaterial === 'function') onCopySupportMaterial(m.dados || m);
        }
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon",
        "data-icon": "content_copy"
      }), "Copiar"), /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "sup-btn",
        title: "Abrir no Google Docs",
        "aria-label": "Abrir no Google Docs",
        onClick: () => {
          if (typeof onOpenSupportDocs === 'function') onOpenSupportDocs(m.dados || m);
        }
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon",
        "data-icon": "file-text"
      }), "Docs"), /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "sup-btn",
        title: "Baixar .DOCX",
        "aria-label": `Baixar .DOCX de ${titulo}`,
        onClick: () => {
          if (typeof onDownloadSupportDocx === 'function') onDownloadSupportDocx(m.dados || m, m.tipo);
        }
      }, /*#__PURE__*/React.createElement("span", {
        "aria-hidden": "true",
        className: "app-icon",
        "data-icon": "download"
      }), "DOCX")));
    }))), supGerados > 0 && /*#__PURE__*/React.createElement("div", {
      className: "sup-zone"
    }, /*#__PURE__*/React.createElement("div", {
      className: "sup-tip"
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-tip-ico",
      "aria-hidden": "true"
    }, /*#__PURE__*/React.createElement("span", {
      className: "app-icon",
      "data-icon": "psychology"
    })), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Dica pedag\xF3gica do Copiloto:"), " os materiais deste kit sa\xEDram do pr\xF3prio plano de aula \u2014 o gabarito, as rubricas e as orienta\xE7\xF5es ao estudante j\xE1 v\xEAm prontos. Copie o texto ou baixe o .DOCX sem abrir o material.")))), /*#__PURE__*/React.createElement("section", {
      className: "pdf-section"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "pdf-section-title"
    }, "Assinaturas & Valida\xE7\xE3o Institucional"), /*#__PURE__*/React.createElement("div", {
      className: "pdf-card"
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
    }, "Visto / Homologa\xE7\xE3o"))))), /*#__PURE__*/React.createElement("footer", {
      className: "pdf-footer"
    }, /*#__PURE__*/React.createElement("span", {
      className: "pdf-text-muted"
    }, "DocenteIA \xB7 Plataforma Nacional de Planejamento Curricular Integrado \xE0 BNCC"), /*#__PURE__*/React.createElement("span", {
      className: "pdf-pagina"
    }, "Pagina ", /*#__PURE__*/React.createElement("span", {
      id: "pdf-pagina-atual"
    }, "1"), " de ", /*#__PURE__*/React.createElement("span", {
      id: "pdf-pagina-total"
    }, "1"))));
  })())), authUsuario && window.ComentariosPlano && /*#__PURE__*/React.createElement("div", {
    className: "px-2 sm:px-6 lg:px-8"
  }, /*#__PURE__*/React.createElement(window.ComentariosPlano, {
    plan: activePlanView,
    podeComentar: podeComentarPlano,
    usuarioId: authUsuario.id
  })));
};
