"use strict";

// ═══════════════════════════════════════════════════════════════════
// MODAL DE MATERIAL DE APOIO — janela de 768px (48rem), redesign v2.
//
// Aberto pela "Coleção de materiais do plano" (ZONA 2) e pelos
// "Geradores rápidos" (ZONA 1) da tela de Plano de Aula — é o mesmo
// modal nos dois lugares, então é o mesmo padrão.
//
// v2 (mockups Stitch 517d6ca8 / 75390e0a, spec em
// _design/stitch/materiais-modal/v2/): cabeçalho com identidade da
// categoria (ícone + contagem + chip BNCC), rail de metadados compacto
// sem rolagem própria, UM único scrollport (o corpo), barra de ações
// com o Docs como primária e o download .docx como faixa secundária
// abaixo da pilha — agora com o hook data-sup-action="docx" que o e2e
// mede. Alternativas em 2 colunas com a última ocupando a linha
// inteira, resposta correta marcada e "Comentário que ensina" em faixa
// azul de alta legibilidade.
//
// Script CLÁSSICO (text/babel): depende de window.ModalBase e de
// window.suporteCategoriaDe (js/constants/support-categories.js).
// ═══════════════════════════════════════════════════════════════════
window.SupportMaterialModal = function SupportMaterialModal({
  isOpen,
  supportMaterial,
  supportPreset,
  plan,
  onClose,
  onCopy,
  onRegenerate,
  onOpenDocs,
  onDownloadDocx,
  loading,
  loadingLabel
}) {
  if (!isOpen || !supportMaterial) return null;

  // "Gerar novamente" em andamento: só esse botão muda (disabled + aria-busy
  // + ícone girando). Copiar, Baixar DOCX e Fechar continuam funcionando.
  var gerando = !!loading;
  var cat = window.suporteCategoriaDe && supportPreset && supportPreset.id ? window.suporteCategoriaDe(supportPreset.id) : window.SUPPORT_CATEGORIA_PADRAO || {
    id: '',
    rotulo: 'Material de apoio',
    icone: 'auto_awesome',
    accent: '#0866ff',
    soft: '#e7f0ff',
    line: '#bcd6ff'
  };

  // A entrada salva no plano traz `titulo` e `gerado_em`; o payload que
  // chega no modal (`supportMaterial`) traz o conteúdo gerado.
  var entrada = plan && Array.isArray(plan.materiais_de_apoio_professor) ? plan.materiais_de_apoio_professor.find(function (m) {
    return m && m.tipo === (supportPreset && supportPreset.id);
  }) : null;
  var tituloMaterial = supportMaterial.title || entrada && entrada.titulo || plan && plan.tema || 'Material de apoio';
  var resumo = window.suporteResumoMaterial && window.suporteResumoMaterial(supportMaterial) || '';
  var habilidade = plan && Array.isArray(plan.habilidades) && plan.habilidades[0] || null;
  var codigoBncc = habilidade ? habilidade.codigo || '' : '';
  function dataBr(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var dia = ('0' + d.getDate()).slice(-2);
    var mes = ('0' + (d.getMonth() + 1)).slice(-2);
    return dia + '/' + mes + '/' + d.getFullYear();
  }

  // Ficha compacta: 4 linhas no máximo (contrato do rail sem rolagem —
  // v2/01-ux-audit.md §3). Disciplina e ano viram uma linha; data e motor
  // viram a linha de procedência.
  var geradoEm = dataBr(entrada && entrada.gerado_em);
  var procedencia = [geradoEm, supportMaterial.ai_engine].filter(Boolean).join(' · ');
  var ficha = [{
    rotulo: 'Plano',
    valor: plan && plan.tema || ''
  }, {
    rotulo: 'Disciplina · Ano',
    valor: [plan && plan.disciplina || '', plan && plan.serie || ''].filter(Boolean).join(' · ')
  }].filter(function (linha) {
    return linha.valor;
  });

  // ── Marcação da resposta correta ────────────────────────────────
  // Conservadora: só marca quando a chave bate com a alternativa por
  // texto normalizado, pelo início do texto ("11/15" casa com
  // "11/15 do reservatório") ou por letra isolada ("b"/"b)"). Não
  // marca por posição (a ordem da chave não é garantia).
  function normalizaTexto(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
  }
  var chavePorNumero = {};
  if (Array.isArray(supportMaterial.answer_key)) {
    supportMaterial.answer_key.forEach(function (g, gi) {
      var num = g && (g.number != null ? g.number : gi + 1) || gi + 1;
      chavePorNumero[String(num)] = g;
    });
  }
  function indiceCorreto(q, qi) {
    var g = chavePorNumero[String(qi + 1)];
    var resposta = g && typeof g.answer === 'string' ? g.answer : null;
    if (!resposta || !Array.isArray(q.options)) return -1;
    var alvo = normalizaTexto(resposta);
    if (alvo.length < 1) return -1;
    var letra = alvo.match(/^([a-e])\)?\.?$/);
    if (letra) return letra[1].charCodeAt(0) - 97;
    for (var oi = 0; oi < q.options.length; oi++) {
      var opt = normalizaTexto(q.options[oi]).replace(/^[a-e]\)\s*/i, '');
      if (opt === alvo || opt.indexOf(alvo) === 0) return oi;
    }
    return -1;
  }

  // ── Ações (hierarquia v2: Docs primária; Copiar/Gerar utilitárias;
  // Fechar como link; download .docx vira faixa fora da pilha) ─────
  var acoes = [{
    chave: 'docs',
    rotulo: 'Abrir no Docs',
    icone: 'file-text',
    variante: 'primaria',
    onClick: function () {
      if (onOpenDocs) onOpenDocs(supportMaterial);
    }
  }, {
    chave: 'copiar',
    rotulo: 'Copiar',
    icone: 'copy',
    variante: 'ghost',
    onClick: function () {
      if (onCopy) onCopy(supportMaterial);
    }
  }, {
    chave: 'gerar-novamente',
    rotulo: gerando ? loadingLabel || 'Gerando…' : 'Gerar novamente',
    icone: 'arrows-clockwise',
    variante: 'atencao',
    carregando: gerando,
    onClick: function () {
      if (gerando) return;
      if (onRegenerate) onRegenerate();
    }
  }, {
    chave: 'fechar',
    rotulo: 'Fechar',
    icone: 'x',
    variante: 'link',
    onClick: function () {
      if (onClose) onClose();
    }
  }];
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: onClose,
    size: "material",
    labelledBy: "support-material-title",
    panelClassName: "sup-modal-panel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sup-modal",
    style: {
      '--sup-accent': cat.accent,
      '--sup-soft': cat.soft,
      '--sup-line': cat.line
    }
  }, /*#__PURE__*/React.createElement("header", {
    className: "sup-modal-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-head-ico",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("span", {
    className: "app-icon",
    "data-icon": cat.icone
  })), /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-head-main"
  }, /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-eyebrow"
  }, "Material de apoio ao professor"), /*#__PURE__*/React.createElement("h3", {
    id: "support-material-title",
    className: "sup-modal-title"
  }, tituloMaterial), /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-sub"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-cat-label"
  }, cat.rotulo), resumo ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-sep",
    "aria-hidden": "true"
  }, "\u2022"), /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-count"
  }, resumo)) : null, codigoBncc ? /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-chip sup-modal-chip--mono"
  }, codigoBncc) : null)), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    "aria-label": "Fechar modal",
    className: "sup-modal-close min-h-[44px] min-w-[44px]"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-rule",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-main"
  }, /*#__PURE__*/React.createElement("aside", {
    className: "sup-modal-rail",
    "aria-label": "Ficha do material"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-card"
  }, /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-cat-eyebrow"
  }, "Categoria"), /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-cat-label"
  }, cat.rotulo), ficha.length > 0 || codigoBncc || procedencia ? /*#__PURE__*/React.createElement("dl", {
    className: "sup-modal-meta"
  }, ficha.map(function (linha) {
    return /*#__PURE__*/React.createElement("div", {
      className: "sup-modal-meta-row sup-modal-meta-row--secundaria",
      key: linha.rotulo
    }, /*#__PURE__*/React.createElement("dt", null, linha.rotulo), /*#__PURE__*/React.createElement("dd", null, linha.valor));
  }), procedencia ? /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-meta-row"
  }, /*#__PURE__*/React.createElement("dt", null, "Gerado em"), /*#__PURE__*/React.createElement("dd", null, procedencia)) : null, codigoBncc ? /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-meta-row"
  }, /*#__PURE__*/React.createElement("dt", null, "BNCC"), /*#__PURE__*/React.createElement("dd", null, /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-chip sup-modal-chip--mono"
  }, codigoBncc))) : null) : null)), /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-body"
  }, supportMaterial.overview && /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "sup-modal-label"
  }, "Contexto"), /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-text whitespace-pre-line"
  }, supportMaterial.overview)), supportMaterial.instructions && /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "sup-modal-label"
  }, "Orienta\xE7\xF5es ao estudante"), /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-text whitespace-pre-line"
  }, supportMaterial.instructions)), Array.isArray(supportMaterial.questions) && supportMaterial.questions.length > 0 ? /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "sup-modal-label"
  }, "Quest\xF5es"), /*#__PURE__*/React.createElement("ol", {
    className: "sup-modal-questions"
  }, supportMaterial.questions.map((q, qi) => {
    var correta = indiceCorreto(q, qi);
    var impares = Array.isArray(q.options) && q.options.length % 2 === 1;
    return /*#__PURE__*/React.createElement("li", {
      key: qi,
      className: "sup-modal-q"
    }, /*#__PURE__*/React.createElement("div", {
      className: "sup-modal-q-head"
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-modal-chip sup-modal-chip--mono"
    }, "Quest\xE3o ", String(qi + 1).padStart(2, '0'))), /*#__PURE__*/React.createElement("p", {
      className: "sup-modal-q-statement"
    }, q.statement), /*#__PURE__*/React.createElement("ul", {
      className: "sup-modal-opts"
    }, (q.options || []).map((opt, oi) => /*#__PURE__*/React.createElement("li", {
      key: oi,
      className: 'sup-modal-opt' + (impares && oi === q.options.length - 1 ? ' sup-modal-opt--span' : '') + (oi === correta ? ' sup-modal-opt--correta' : '')
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup-modal-opt-letter"
    }, String.fromCharCode(65 + oi)), /*#__PURE__*/React.createElement("span", {
      className: "sup-modal-opt-text"
    }, String(opt).replace(/^[A-E]\)\s*|^Alternativa [A-E]\s*[—–-]\s*/i, ''), oi === correta ? /*#__PURE__*/React.createElement("span", {
      className: "sup-modal-opt-tag"
    }, "Correta") : null)))), q.explanation && /*#__PURE__*/React.createElement("aside", {
      className: "sup-modal-comentario"
    }, /*#__PURE__*/React.createElement("p", {
      className: "sup-modal-comentario-head"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "app-icon",
      "data-icon": "school"
    }), /*#__PURE__*/React.createElement("span", {
      className: "sup-modal-comentario-label"
    }, "Coment\xE1rio que ensina")), /*#__PURE__*/React.createElement("p", {
      className: "sup-modal-comentario-texto"
    }, q.explanation)));
  }))) : null, supportMaterial.objective && /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "sup-modal-label"
  }, "Objetivo"), /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-text"
  }, supportMaterial.objective)), Array.isArray(supportMaterial.timeline) && supportMaterial.timeline.length > 0 && /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "sup-modal-label"
  }, "Roteiro"), /*#__PURE__*/React.createElement("ol", {
    className: "sup-modal-timeline"
  }, supportMaterial.timeline.map((t, ti) => /*#__PURE__*/React.createElement("li", {
    key: ti,
    className: "sup-modal-tl"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-tl-time"
  }, t.time || `Momento ${ti + 1}`), /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-tl-body"
  }, /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Professor:"), " ", t.teacher_action), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Estudante:"), " ", t.student_activity)))))), supportMaterial.formative_eval && /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "sup-modal-label"
  }, "Avalia\xE7\xE3o formativa"), /*#__PURE__*/React.createElement("p", {
    className: "sup-modal-text sup-modal-text--destaque"
  }, supportMaterial.formative_eval)), Array.isArray(supportMaterial.answer_key) && supportMaterial.answer_key.length > 0 ? /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "sup-modal-label"
  }, "Gabarito"), /*#__PURE__*/React.createElement("ul", {
    className: "sup-modal-key"
  }, supportMaterial.answer_key.map((g, gi) => /*#__PURE__*/React.createElement("li", {
    key: gi
  }, /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-key-num"
  }, g.number || gi + 1, "."), ' ', /*#__PURE__*/React.createElement("strong", null, typeof g.answer === 'string' ? g.answer.slice(0, 160) : JSON.stringify(g.answer)), g.comment ? /*#__PURE__*/React.createElement("span", {
    className: "sup-modal-key-comment"
  }, " \u2014 ", String(g.comment).slice(0, 200)) : null)))) : null, !supportMaterial.questions && !supportMaterial.timeline && !supportMaterial.overview && /*#__PURE__*/React.createElement("section", {
    className: "sup-modal-block"
  }, /*#__PURE__*/React.createElement("details", {
    className: "sup-modal-fallback"
  }, /*#__PURE__*/React.createElement("summary", null, "Conte\xFAdo adicional (formato bruto)"), /*#__PURE__*/React.createElement("pre", {
    className: "sup-modal-raw"
  }, JSON.stringify(supportMaterial, null, 2).slice(0, 6000))))), /*#__PURE__*/React.createElement("div", {
    className: "sup-modal-actions"
  }, acoes.map(function (acao) {
    return /*#__PURE__*/React.createElement("button", {
      key: acao.chave,
      type: "button",
      "data-sup-action": acao.chave,
      onClick: acao.onClick,
      disabled: acao.carregando ? true : undefined,
      "aria-busy": acao.carregando ? 'true' : undefined,
      className: 'sup-modal-btn sup-modal-btn--' + acao.variante + (acao.carregando ? ' sup-modal-btn--carregando' : '') + ' min-h-[44px]'
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: 'app-icon' + (acao.carregando ? ' animate-spin' : ''),
      "data-icon": acao.icone
    }), /*#__PURE__*/React.createElement("span", null, acao.rotulo));
  })), /*#__PURE__*/React.createElement("a", {
    href: "#",
    role: "link",
    "data-sup-action": "docx",
    onClick: e => {
      e.preventDefault();
      if (onDownloadDocx) onDownloadDocx();
    },
    className: "sup-modal-alt min-h-[44px]"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "download"
  }), /*#__PURE__*/React.createElement("span", null, "Baixar .docx")))));
};
