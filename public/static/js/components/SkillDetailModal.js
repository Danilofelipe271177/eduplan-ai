"use strict";

// ============================================================
// MODAL DE DETALHES DA HABILIDADE — compacto azul (prévia aprovada
// por Danilo em 2026-12-26, UI/UX Pro Max): cabeçalho fixo, texto
// oficial como herói sem caixa, metadados em faixa de 3 colunas,
// objetivos numerados, comentários recolhíveis, âmbar só no Mapa
// de Foco. Foco preso/Escape/retorno vêm do ModalBase.
// ============================================================
window.SkillDetailModal = function SkillDetailModal({
  isModalOpen,
  activeSkillModal,
  setIsModalOpen,
  showNotification,
  toggleBasket,
  basket,
  formatGradeLabel,
  cleanAndFormatSkillText
}) {
  const [skillSummary, setSkillSummary] = React.useState('');
  const [isSummarizing, setIsSummarizing] = React.useState(false);
  const [summarizerSupported, setSummarizerSupported] = React.useState(null);
  const [commentsOpen, setCommentsOpen] = React.useState(() => typeof window === 'undefined' || window.innerWidth >= 640);
  const [matrizEdm, setMatrizEdm] = React.useState(null);
  const activeSkillCode = activeSkillModal ? activeSkillModal.codigo : null;

  // Lugar na matriz EDM (MEC/SEB, dez/2026): camada de leitura sobre
  // 109 habilidades, carregada sob demanda. Fora das 109 (EI, faixa,
  // RN, demais componentes) nada é exibido — sem selo e sem buraco.
  React.useEffect(() => {
    let cancelled = false;
    setMatrizEdm(null);
    if (!activeSkillCode || typeof window.loadMatrizEdm !== 'function') {
      return () => {
        cancelled = true;
      };
    }
    window.loadMatrizEdm().then(dados => {
      if (!cancelled && dados && typeof window.matrizEdmDaHabilidade === 'function') {
        setMatrizEdm(window.matrizEdmDaHabilidade(activeSkillCode, dados));
      }
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeSkillCode]);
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
  React.useEffect(() => {
    setSkillSummary('');
    setIsSummarizing(false);
    setCommentsOpen(typeof window === 'undefined' || window.innerWidth >= 640);
  }, [activeSkillCode]);
  const handleSummarizeSkill = async () => {
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.summarizeText !== 'function' || isSummarizing || !activeSkillModal) return;
    setIsSummarizing(true);
    try {
      const texto = String(activeSkillModal.habilidade || '');
      const resumo = await ai.summarizeText(texto, {
        type: 'tldr',
        length: 'medium',
        sharedContext: 'Texto oficial da BNCC'
      });
      if (resumo) {
        setSkillSummary(resumo);
        if (typeof showNotification === 'function') showNotification('Resumo gerado com sucesso.');
      } else if (typeof showNotification === 'function') {
        showNotification('Resumo indisponível neste navegador');
      }
    } catch (err) {
      if (typeof showNotification === 'function') showNotification('Resumo indisponível neste navegador');
    } finally {
      setIsSummarizing(false);
    }
  };
  if (!isModalOpen || !activeSkillModal) return null;
  const isRN = activeSkillModal.tag === 'Diretrizes do RN';
  const isComputacao = activeSkillModal.tag === 'BNCC Computação' || activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO');
  const fonte = activeSkillModal.mapa_foco?.fonte;
  const objetivosTitulo = isRN ? '(Diretrizes Curriculares RN)' : isComputacao ? '(BNCC Computação)' : fonte === 'reuna' ? '(Mapa de Foco Reúna)' : fonte === 'eduplan_complementar' ? '(Conteúdo complementar DocenteIA — padrão Mapa de Foco)' : '(BNCC / MEC)';
  const comentariosTitulo = isRN ? '(SEEC/RN)' : fonte === 'reuna' ? '(Mapa de Foco Reúna)' : fonte === 'eduplan_complementar' ? '(Conteúdo complementar DocenteIA — padrão Mapa de Foco)' : '(BNCC / MEC)';
  const objetivos = String(activeSkillModal.mapa_foco?.objetivos_aprendizagem || '').split('\n').map(linha => linha.replace(/^\s*[•\-–]\s*/, '').trim()).filter(Boolean);
  const naCesta = basket.includes(activeSkillModal.codigo);
  const metadados = [{
    rotulo: 'Unidade Temática',
    valor: activeSkillModal.unidade_tematica || (isRN ? 'Mundo Digital & Cultura Digital' : 'Tema Transversal')
  }, {
    rotulo: 'Objeto de Conhecimento',
    valor: activeSkillModal.objeto_conhecimento || (isRN ? 'Diretrizes Curriculares do Ensino de Computação' : 'Conteúdo Curricular')
  }];
  if (activeSkillModal.eixo) metadados.push({
    rotulo: 'Eixo do conhecimento',
    valor: activeSkillModal.eixo
  });
  if (activeSkillModal.campo_experiencia) {
    metadados.push({
      rotulo: 'Campo de Experiência',
      valor: activeSkillModal.campo_experiencia
    });
  }
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => setIsModalOpen(false),
    size: "2xl",
    labelledBy: "skill-detail-title"
  }, /*#__PURE__*/React.createElement("div", {
    className: "skill-modal"
  }, /*#__PURE__*/React.createElement("header", {
    className: "skill-modal__header"
  }, /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__head-main"
  }, /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__code"
  }, activeSkillModal.codigo), /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__head-text"
  }, /*#__PURE__*/React.createElement("h2", {
    id: "skill-detail-title",
    className: "skill-modal__title"
  }, activeSkillModal.componente || activeSkillModal.area || (isRN ? 'Computação (Diretrizes RN)' : 'Geral')), /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__subtitle"
  }, isRN ? 'Ensino Fundamental • Diretrizes (RN)' : [activeSkillModal.etapa, formatGradeLabel(activeSkillModal)].filter(Boolean).join(' • ') || 'Educação Básica'))), /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__badges"
  }, isRN || activeSkillModal.codigo?.startsWith('RN-COMP') || activeSkillModal.codigo?.endsWith('RN') ? /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__badge skill-modal__badge--rn"
  }, "Diretrizes RN") : isComputacao ? /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__badge"
  }, "BNCC Computa\xE7\xE3o") : /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__badge skill-modal__badge--bncc"
  }, "BNCC"), fonte === 'reuna' && /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__badge skill-modal__badge--foco"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "target"
  }), "Mapa de Foco")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsModalOpen(false),
    "aria-label": "Fechar detalhes da habilidade",
    className: "skill-modal__close"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__body"
  }, /*#__PURE__*/React.createElement("section", {
    "aria-label": "Texto oficial da habilidade"
  }, /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__section-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__eyebrow"
  }, "Texto Oficial da Habilidade"), summarizerSupported === true && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleSummarizeSkill,
    disabled: isSummarizing,
    className: "skill-modal__summarize"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `app-icon ${isSummarizing ? 'animate-spin' : ''}`,
    "data-icon": "magic-wand"
  }), /*#__PURE__*/React.createElement("span", null, isSummarizing ? 'Resumindo...' : skillSummary ? 'Atualizar resumo' : 'Resumir com IA'))), /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__official"
  }, cleanAndFormatSkillText(activeSkillModal.habilidade).map((paragraph, idx) => /*#__PURE__*/React.createElement("p", {
    key: idx
  }, paragraph))), skillSummary && /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__summary"
  }, /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__section-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__eyebrow"
  }, "Resumo"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setSkillSummary(''),
    "aria-label": "Ocultar resumo",
    className: "skill-modal__summary-close"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("p", null, skillSummary))), /*#__PURE__*/React.createElement("dl", {
    className: "skill-modal__meta"
  }, metadados.map(item => /*#__PURE__*/React.createElement("div", {
    key: item.rotulo,
    className: "skill-modal__meta-item"
  }, /*#__PURE__*/React.createElement("dt", null, item.rotulo), /*#__PURE__*/React.createElement("dd", null, item.valor)))), matrizEdm && /*#__PURE__*/React.createElement("section", {
    "aria-label": "Lugar na matriz de compet\xEAncias digitais e midi\xE1ticas",
    className: "skill-modal__matriz"
  }, /*#__PURE__*/React.createElement("h3", null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "target"
  }), /*#__PURE__*/React.createElement("span", null, "Na Matriz de Compet\xEAncias Digitais e Midi\xE1ticas")), /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__matriz-fonte"
  }, "Matriz de Refer\xEAncia para Avalia\xE7\xE3o de Compet\xEAncias Digitais e Midi\xE1ticas \u2014 MEC/SEB, dez/2026 (Anexo VII do GT, Portaria SEB/MEC n\xBA 56/2026): recorte avaliativo sobre 109 das 141 habilidades de Computa\xE7\xE3o, n\xE3o curr\xEDculo. Eixo cognitivo \xE9 a opera\xE7\xE3o predominante, n\xE3o n\xEDvel."), /*#__PURE__*/React.createElement("ul", {
    className: "skill-modal__matriz-celulas"
  }, matrizEdm.celulas.map((celula, idx) => /*#__PURE__*/React.createElement("li", {
    key: idx
  }, /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__matriz-linha"
  }, /*#__PURE__*/React.createElement("strong", null, celula.objeto), /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__matriz-chip"
  }, celula.eixo_cognitivo), celula.eixo_conhecimento && /*#__PURE__*/React.createElement("span", {
    className: "skill-modal__matriz-eixo"
  }, celula.eixo_conhecimento)), /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__matriz-enunciado"
  }, celula.enunciado), celula.tipo !== 'habilidade' && /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__note"
  }, celula.tipo === 'complemento' ? 'Complemento da matriz (não é habilidade BNCC)' : 'Desdobramento na matriz', celula.referencia_normativa ? ` — referência: ${celula.referencia_normativa}` : '')))), matrizEdm.descritores.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__matriz-descritores"
  }, /*#__PURE__*/React.createElement("h4", null, "Descritores de avalia\xE7\xE3o ligados"), matrizEdm.descritores.map(descritor => /*#__PURE__*/React.createElement("details", {
    key: descritor.codigo || descritor.descritor,
    className: "skill-modal__matriz-descritor"
  }, /*#__PURE__*/React.createElement("summary", null, /*#__PURE__*/React.createElement("strong", null, descritor.codigo || 'Descritor sem código na fonte'), descritor.eixo_cognitivo && /*#__PURE__*/React.createElement("span", null, descritor.eixo_cognitivo), descritor.complexidade && /*#__PURE__*/React.createElement("span", null, "complexidade do descritor: ", descritor.complexidade)), /*#__PURE__*/React.createElement("p", null, descritor.descritor), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "O que se observa:"), " ", descritor.evidencia_esperada), /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__note"
  }, "Contexto: ", descritor.contexto), descritor.tipo !== 'habilidade' && descritor.referencia_normativa && /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__note"
  }, "Refer\xEAncia normativa: ", descritor.referencia_normativa))))), /*#__PURE__*/React.createElement("section", {
    "aria-label": "Objetivos de aprendizagem",
    className: "skill-modal__objectives"
  }, /*#__PURE__*/React.createElement("h3", null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "target"
  }), /*#__PURE__*/React.createElement("span", null, "Objetivos de Aprendizagem ", objetivosTitulo)), objetivos.length > 1 ? /*#__PURE__*/React.createElement("ol", null, objetivos.map((objetivo, idx) => /*#__PURE__*/React.createElement("li", {
    key: idx
  }, objetivo))) : /*#__PURE__*/React.createElement("p", null, objetivos[0] || ''), fonte === 'eduplan_complementar' && /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__note"
  }, "Texto complementar gerado no padr\xE3o Mapa de Foco; o texto oficial da habilidade acima \xE9 da BNCC/MEC.")), /*#__PURE__*/React.createElement("section", {
    "aria-label": "Coment\xE1rios pedag\xF3gicos oficiais",
    className: "skill-modal__comments"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "skill-modal__comments-toggle",
    "aria-expanded": commentsOpen,
    onClick: () => setCommentsOpen(aberto => !aberto)
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "lightbulb"
  }), /*#__PURE__*/React.createElement("span", null, "Coment\xE1rios Pedag\xF3gicos Oficiais ", comentariosTitulo), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "skill-modal__chevron"
  }, commentsOpen ? '▾' : '▸')), commentsOpen && /*#__PURE__*/React.createElement("div", {
    className: "skill-modal__comments-body"
  }, /*#__PURE__*/React.createElement("p", null, activeSkillModal.mapa_foco?.comentarios || ''), fonte === 'eduplan_complementar' && /*#__PURE__*/React.createElement("p", {
    className: "skill-modal__note"
  }, "Texto complementar gerado no padr\xE3o Mapa de Foco; o texto oficial da habilidade acima \xE9 da BNCC/MEC.")))), /*#__PURE__*/React.createElement("footer", {
    className: "skill-modal__footer"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      navigator.clipboard.writeText(activeSkillModal.codigo);
      showNotification(`Código ${activeSkillModal.codigo} copiado!`);
    },
    className: "skill-modal__btn skill-modal__btn--ghost"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "copy"
  }), /*#__PURE__*/React.createElement("span", null, "Copiar C\xF3digo")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      toggleBasket(activeSkillModal.codigo);
      setIsModalOpen(false);
    },
    className: `skill-modal__btn ${naCesta ? 'skill-modal__btn--ghost' : 'skill-modal__btn--primary'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": naCesta ? 'check' : 'add'
  }), /*#__PURE__*/React.createElement("span", null, naCesta ? 'Incluído no Plano' : 'Incluir no Plano de Aula')))));
};
