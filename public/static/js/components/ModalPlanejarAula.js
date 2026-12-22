"use strict";

// ═══════════════════════════════════════════════════════════════════
// MODAL PLANEJAR AULA — Modal de planejamento rápido a partir do grafo
//
// Abre sobre o SecondBrain (Caderno Pedagógico) quando o usuário clica
// em "Planejar Aula com este Foco" no menu de contexto de um nó BNCC.
//
// Largura: 768px (48rem) — classe .modal-w-planejar-aula em styles.css
// Design: _design/stitch/planejamento/modal-planejar-aula/DESIGN-MODAL-PLANEJAR-AULA.md
// (mockups gerados no Stitch MCP, design system "EduPlan AI").
//
// Script CLÁSSICO (text/babel): depende de window.ModalBase
// ═══════════════════════════════════════════════════════════════════
window.ModalPlanejarAula = function ModalPlanejarAula({
  isOpen,
  data,
  onClose,
  onGenerate
}) {
  const [formData, setFormData] = React.useState({
    titulo: '',
    turma: '',
    duracao: '100',
    metodologia: 'ativa',
    observacoes: ''
  });
  const obsRef = React.useRef(null);

  // Sincroniza dados vindos do nó do grafo
  React.useEffect(() => {
    if (data) {
      setFormData(prev => ({
        ...prev,
        titulo: data.skillTitle || '',
        turma: data.turmaLabel || '',
        metodologia: ['ativa', 'problematizadora', 'maker', 'gamificada', 'inclusiva_personalizada'].includes(data.metodologia) ? data.metodologia : prev.metodologia,
        observacoes: `Foco: ${data.skillTitle || data.skillCode || ''}.`
      }));
    }
  }, [data]);
  const handleChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };
  const handleObservacoesChange = e => {
    const value = e.target.value;
    if (value.length <= 300) {
      setFormData(prev => ({
        ...prev,
        observacoes: value
      }));
    }
  };
  const handleGenerate = () => {
    if (onGenerate) {
      onGenerate({
        ...formData,
        skillCode: data?.skillCode,
        skillTitle: data?.skillTitle,
        serie: data?.serie,
        disciplina: data?.disciplina,
        classroomDescription: data?.classroomDescription,
        relatedSkills: data?.relatedSkills,
        duracaoMinutos: formData.duracao
      });
    }
    onClose();
  };
  const handleKeyDown = e => {
    if (e.key === 'Escape') {
      onClose();
    }
  };
  if (!isOpen) return null;

  // eslint-disable-next-line react/jsx-no-useless-fragment
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: onClose,
    labelledBy: "modal-planejar-aula-title",
    describedBy: "modal-planejar-aula-desc",
    size: "planejar-aula",
    panelClassName: "max-h-[942px]",
    onKeyDown: handleKeyDown
  }, /*#__PURE__*/React.createElement("header", {
    className: "px-7 pt-6 pb-5 border-b border-hairline bg-pure-surface shrink-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-start justify-between"
  }, /*#__PURE__*/React.createElement("div", {
    className: "space-y-1"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-micro-label text-micro-label uppercase text-slate-muted font-bold tracking-wider"
  }, "PLANEJAMENTO R\xC1PIDO ", /*#__PURE__*/React.createElement("span", {
    className: "text-hairline mx-1"
  }, "//")), /*#__PURE__*/React.createElement("span", {
    className: "font-micro-label text-micro-label uppercase text-teal-primary font-bold tracking-wider"
  }, "N\xD3 DO GRAFO ", data?.skillCode || '')), /*#__PURE__*/React.createElement("h1", {
    id: "modal-planejar-aula-title",
    className: "font-screen-title text-[22px] leading-7 font-bold text-deep-teal-ink"
  }, "Planejar Aula a partir desta Conex\xE3o"), /*#__PURE__*/React.createElement("p", {
    id: "modal-planejar-aula-desc",
    className: "font-body-md text-body-md text-slate-muted pt-1"
  }, "Vincule ", data?.skillCode ? /*#__PURE__*/React.createElement(React.Fragment, null, "a habilidade ", /*#__PURE__*/React.createElement("strong", {
    className: "text-deep-teal-ink font-semibold"
  }, data.skillCode)) : 'este foco', " ao seu caderno e configure os par\xE2metros essenciais para gera\xE7\xE3o da sequ\xEAncia did\xE1tica.")), /*#__PURE__*/React.createElement("button", {
    "aria-label": "Fechar Modal",
    className: "p-2 -mr-1 -mt-1 rounded-xl text-slate-muted hover:text-deep-teal-ink hover:bg-teal-soft-wash transition-colors duration-150",
    type: "button",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("svg", {
    className: "w-5 h-5",
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    strokeWidth: "2",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("line", {
    x1: "18",
    x2: "6",
    y1: "6",
    y2: "18"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "6",
    x2: "18",
    y1: "6",
    y2: "18"
  }))))), /*#__PURE__*/React.createElement("div", {
    className: "px-7 py-6 overflow-y-auto space-y-6 flex-1 divide-y divide-hairline"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pb-6"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bg-canvas-teal border border-hairline rounded-xl p-4 space-y-3.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap items-center justify-between gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "px-2.5 py-1 bg-teal-soft-wash text-teal-primary font-micro-label text-micro-label font-bold rounded-md border border-teal-primary/20"
  }, data?.skillCode || 'Foco do grafo'), /*#__PURE__*/React.createElement("span", {
    className: "font-body-md text-body-md font-semibold text-deep-teal-ink"
  }, data?.disciplina || '', " \u2022 ", data?.serie || '')), /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pure-surface border border-hairline text-deep-teal-ink font-micro-label text-micro-label"
  }, /*#__PURE__*/React.createElement("svg", {
    className: "w-3.5 h-3.5 text-teal-primary",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M13 10V3L4 14h7v7l9-11h-7z",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })), "Conceito Estruturante")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "font-micro-label text-micro-label text-slate-muted uppercase font-semibold mb-1"
  }, "Objeto de Conhecimento"), /*#__PURE__*/React.createElement("p", {
    className: "font-body-md text-body-md text-deep-teal-ink bg-pure-surface/80 p-2.5 rounded-lg border border-hairline/80 leading-relaxed"
  }, data?.skillDesc || data?.skillTitle || '')), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "font-micro-label text-micro-label text-slate-muted uppercase font-semibold mb-2"
  }, "Habilidades que entram no plano"), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-2"
  }, (data?.relatedSkills || []).map(code => /*#__PURE__*/React.createElement("span", {
    key: code,
    className: "inline-flex items-center gap-1.5 px-2.5 py-1 bg-pure-surface rounded-lg border border-hairline text-body-sm text-slate-muted font-medium"
  }, /*#__PURE__*/React.createElement("strong", {
    className: "font-micro-label text-deep-teal-ink font-semibold"
  }, code))), (!data?.relatedSkills || data.relatedSkills.length === 0) && /*#__PURE__*/React.createElement("span", {
    className: "text-body-sm text-slate-muted"
  }, "Sem habilidades conectadas nesta turma."))))), /*#__PURE__*/React.createElement("form", {
    className: "pt-6 space-y-5",
    onSubmit: e => {
      e.preventDefault();
      handleGenerate();
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block font-body-md text-body-md font-semibold text-deep-teal-ink mb-1.5",
    htmlFor: "titulo-aula"
  }, "T\xEDtulo Provis\xF3rio da Aula"), /*#__PURE__*/React.createElement("input", {
    className: "w-full h-10 px-3.5 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent transition-all shadow-sm",
    id: "titulo-aula",
    type: "text",
    value: formData.titulo,
    onChange: e => handleChange('titulo', e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 md:grid-cols-2 gap-4"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block font-body-md text-body-md font-semibold text-deep-teal-ink mb-1.5",
    htmlFor: "turma-destino"
  }, "Turma de Destino"), /*#__PURE__*/React.createElement("div", {
    className: "relative"
  }, /*#__PURE__*/React.createElement("select", {
    className: "w-full h-10 pl-3.5 pr-10 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent appearance-none transition-all shadow-sm",
    id: "turma-destino",
    value: formData.turma,
    onChange: e => handleChange('turma', e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: formData.turma
  }, formData.turma || 'Turma do grafo')), /*#__PURE__*/React.createElement("div", {
    className: "pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-muted"
  }, /*#__PURE__*/React.createElement("svg", {
    className: "w-4 h-4",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M19 9l-7 7-7-7",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block font-body-md text-body-md font-semibold text-deep-teal-ink mb-1.5",
    htmlFor: "duracao-aula"
  }, "Dura\xE7\xE3o Estimada"), /*#__PURE__*/React.createElement("div", {
    className: "relative"
  }, /*#__PURE__*/React.createElement("select", {
    className: "w-full h-10 pl-3.5 pr-10 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent appearance-none transition-all shadow-sm",
    id: "duracao-aula",
    value: formData.duracao,
    onChange: e => handleChange('duracao', e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "100"
  }, "2 Aulas \u2014 100 minutos"), /*#__PURE__*/React.createElement("option", {
    value: "50"
  }, "1 Aula \u2014 50 minutos"), /*#__PURE__*/React.createElement("option", {
    value: "150"
  }, "3 Aulas \u2014 150 minutos (Semana)")), /*#__PURE__*/React.createElement("div", {
    className: "pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-muted"
  }, /*#__PURE__*/React.createElement("svg", {
    className: "w-4 h-4",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M19 9l-7 7-7-7",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    className: "block font-body-md text-body-md font-semibold text-deep-teal-ink mb-2"
  }, "Metodologia Ativa Priorit\xE1ria"), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-3 gap-3"
  }, /*#__PURE__*/React.createElement("label", {
    className: `relative flex flex-col p-3 rounded-xl cursor-pointer transition-all ${formData.metodologia === 'ativa' ? 'border-2 border-teal-primary bg-teal-soft-wash/40' : 'border border-hairline bg-pure-surface hover:bg-canvas-teal'}`
  }, /*#__PURE__*/React.createElement("input", {
    type: "radio",
    name: "metodologia",
    value: "ativa",
    checked: formData.metodologia === 'ativa',
    onChange: () => handleChange('metodologia', 'ativa'),
    className: "sr-only"
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-1"
  }, /*#__PURE__*/React.createElement("span", {
    className: `font-body-md text-body-md font-semibold ${formData.metodologia === 'ativa' ? 'text-teal-primary' : 'text-deep-teal-ink'}`
  }, "Sala Invertida"), /*#__PURE__*/React.createElement("div", {
    className: `w-4 h-4 rounded-full flex items-center justify-center ${formData.metodologia === 'ativa' ? 'bg-teal-primary text-pure-surface' : 'border border-hairline'}`
  }, formData.metodologia === 'ativa' && /*#__PURE__*/React.createElement("svg", {
    className: "w-2.5 h-2.5",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "3",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M5 13l4 4L19 7",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })))), /*#__PURE__*/React.createElement("span", {
    className: "font-body-sm text-body-sm text-slate-muted leading-tight"
  }, "Sala invertida, rota\xE7\xE3o e pares.")), /*#__PURE__*/React.createElement("label", {
    className: `relative flex flex-col p-3 rounded-xl cursor-pointer transition-all ${formData.metodologia === 'problematizadora' ? 'border-2 border-teal-primary bg-teal-soft-wash/40' : 'border border-hairline bg-pure-surface hover:bg-canvas-teal'}`
  }, /*#__PURE__*/React.createElement("input", {
    type: "radio",
    name: "metodologia",
    value: "problematizadora",
    checked: formData.metodologia === 'problematizadora',
    onChange: () => handleChange('metodologia', 'problematizadora'),
    className: "sr-only"
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-1"
  }, /*#__PURE__*/React.createElement("span", {
    className: `font-body-md text-body-md font-semibold ${formData.metodologia === 'problematizadora' ? 'text-teal-primary' : 'text-deep-teal-ink'}`
  }, "PBL / Problemas"), /*#__PURE__*/React.createElement("div", {
    className: `w-4 h-4 rounded-full flex items-center justify-center ${formData.metodologia === 'problematizadora' ? 'bg-teal-primary text-pure-surface' : 'border border-hairline'}`
  }, formData.metodologia === 'problematizadora' && /*#__PURE__*/React.createElement("svg", {
    className: "w-2.5 h-2.5",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "3",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M5 13l4 4L19 7",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })))), /*#__PURE__*/React.createElement("span", {
    className: "font-body-sm text-body-sm text-slate-muted leading-tight"
  }, "Cen\xE1rios reais e estudos de caso.")), /*#__PURE__*/React.createElement("label", {
    className: `relative flex flex-col p-3 rounded-xl cursor-pointer transition-all ${formData.metodologia === 'maker' ? 'border-2 border-teal-primary bg-teal-soft-wash/40' : 'border border-hairline bg-pure-surface hover:bg-canvas-teal'}`
  }, /*#__PURE__*/React.createElement("input", {
    type: "radio",
    name: "metodologia",
    value: "maker",
    checked: formData.metodologia === 'maker',
    onChange: () => handleChange('metodologia', 'maker'),
    className: "sr-only"
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-1"
  }, /*#__PURE__*/React.createElement("span", {
    className: `font-body-md text-body-md font-semibold ${formData.metodologia === 'maker' ? 'text-teal-primary' : 'text-deep-teal-ink'}`
  }, "Cultura Maker"), /*#__PURE__*/React.createElement("div", {
    className: `w-4 h-4 rounded-full flex items-center justify-center ${formData.metodologia === 'maker' ? 'bg-teal-primary text-pure-surface' : 'border border-hairline'}`
  }, formData.metodologia === 'maker' && /*#__PURE__*/React.createElement("svg", {
    className: "w-2.5 h-2.5",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "3",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M5 13l4 4L19 7",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })))), /*#__PURE__*/React.createElement("span", {
    className: "font-body-sm text-body-sm text-slate-muted leading-tight"
  }, "Constru\xE7\xE3o tang\xEDvel e prototipagem.")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-1.5"
  }, /*#__PURE__*/React.createElement("label", {
    className: "font-body-md text-body-md font-semibold text-deep-teal-ink",
    htmlFor: "observacoes"
  }, "Observa\xE7\xF5es & Foco Espec\xEDfico"), /*#__PURE__*/React.createElement("span", {
    className: "font-micro-label text-micro-label text-slate-muted"
  }, formData.observacoes.length, " / 300")), /*#__PURE__*/React.createElement("textarea", {
    ref: obsRef,
    className: "w-full p-3 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink placeholder-slate-muted/60 focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent transition-all shadow-sm",
    id: "observacoes",
    placeholder: "Ex: \xEAnfase, recursos dispon\xEDveis, adapta\xE7\xF5es para a turma...",
    rows: "3",
    value: formData.observacoes,
    onChange: handleObservacoesChange
  })), /*#__PURE__*/React.createElement("div", {
    className: "p-3.5 bg-canvas-teal rounded-xl border border-hairline flex items-start gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mt-0.5 text-teal-primary shrink-0"
  }, /*#__PURE__*/React.createElement("svg", {
    className: "w-5 h-5",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "space-y-0.5"
  }, /*#__PURE__*/React.createElement("p", {
    className: "font-body-md text-body-md font-semibold text-deep-teal-ink"
  }, "S\xEDntese Pedag\xF3gica Local"), /*#__PURE__*/React.createElement("p", {
    className: "font-body-sm text-body-sm text-slate-muted leading-relaxed"
  }, "Processada via Gemini Nano no dispositivo. Nenhum dado de aluno ou informa\xE7\xE3o confidencial sai do navegador."))))), /*#__PURE__*/React.createElement("footer", {
    className: "px-7 py-4 border-t border-hairline bg-pure-surface flex items-center justify-between shrink-0"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("a", {
    className: "inline-flex items-center gap-1.5 text-deep-teal-ink hover:text-teal-primary font-body-md text-body-md font-semibold transition-colors duration-150",
    href: "#",
    onClick: e => e.preventDefault()
  }, /*#__PURE__*/React.createElement("span", null, "Abrir no Editor Completo"), /*#__PURE__*/React.createElement("svg", {
    className: "w-4 h-4",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    className: "h-[42px] px-5 rounded-xl border border-hairline text-deep-teal-ink hover:bg-canvas-teal font-body-md text-body-md font-semibold transition-all duration-150",
    type: "button",
    onClick: onClose
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    className: "h-[42px] px-5 rounded-xl bg-teal-primary hover:bg-[#0B5C4E] active:translate-y-px text-pure-surface font-body-md text-body-md font-semibold shadow-whisper flex items-center gap-2 transition-all duration-150",
    type: "button",
    onClick: handleGenerate
  }, /*#__PURE__*/React.createElement("svg", {
    className: "w-4 h-4",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })), /*#__PURE__*/React.createElement("span", null, "Gerar Sequ\xEAncia Did\xE1tica")))));
};
