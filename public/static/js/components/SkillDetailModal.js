"use strict";

// ============================================================
// MODAL DE DETALHES DA HABILIDADE — Twitter/X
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
  const activeSkillCode = activeSkillModal ? activeSkillModal.codigo : null;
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
        if (typeof showNotification === 'function') showNotification('Resumo on-device gerado com sucesso.');
      } else if (typeof showNotification === 'function') {
        showNotification('Resumo on-device indisponível neste navegador');
      }
    } catch (err) {
      if (typeof showNotification === 'function') showNotification('Resumo on-device indisponível neste navegador');
    } finally {
      setIsSummarizing(false);
    }
  };
  if (!isModalOpen || !activeSkillModal) return null;
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => setIsModalOpen(false),
    size: "2xl",
    labelledBy: "skill-detail-title"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-6 sm:p-8 space-y-5"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setIsModalOpen(false),
    className: "absolute top-5 right-5 p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined"
  }, "close")), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center space-x-3 pb-3 border-b border-border flex-wrap gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "bg-accent text-primary font-mono text-sm font-bold px-3 py-1 rounded-full"
  }, activeSkillModal.codigo), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5"
  }, activeSkillModal.tag === 'Diretrizes do RN' || activeSkillModal.codigo?.startsWith('RN-COMP') || activeSkillModal.codigo?.endsWith('RN') ? /*#__PURE__*/React.createElement("span", {
    className: "bg-accent text-primary text-xs font-bold px-2.5 py-0.5 rounded-full border border-primary/30"
  }, "Diretrizes RN") : activeSkillModal.tag === 'BNCC Computação' || activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO') ? /*#__PURE__*/React.createElement("span", {
    className: "bg-[#1c9cf0]/10 text-[#1c9cf0] text-xs font-bold px-2.5 py-0.5 rounded-full border border-[#1c9cf0]/30"
  }, "BNCC Computa\xE7\xE3o") : /*#__PURE__*/React.createElement("span", {
    className: "bg-[#00b87a]/10 text-[#00b87a] text-xs font-bold px-2.5 py-0.5 rounded-full border border-[#00b87a]/30"
  }, "BNCC"), activeSkillModal.mapa_foco?.fonte === 'reuna' && /*#__PURE__*/React.createElement("span", {
    className: "bg-[#f7b928]/15 text-[#b8860b] dark:text-[#f7b928] text-xs font-bold px-2.5 py-0.5 rounded-full border border-[#f7b928]/40 inline-flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "target"), "Mapa de Foco")), /*#__PURE__*/React.createElement("div", {
    className: "w-full sm:w-auto"
  }, /*#__PURE__*/React.createElement("h2", {
    id: "skill-detail-title",
    className: "text-sm font-bold text-foreground"
  }, activeSkillModal.componente || activeSkillModal.area || (activeSkillModal.tag === 'Diretrizes do RN' ? 'Computação (Diretrizes RN)' : 'Geral')), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, activeSkillModal.tag === 'Diretrizes do RN' ? 'Ensino Fundamental • Diretrizes (RN)' : [activeSkillModal.etapa, formatGradeLabel(activeSkillModal)].filter(Boolean).join(' • ') || 'Educação Básica'))), /*#__PURE__*/React.createElement("div", {
    className: "bg-muted/50 p-4 rounded-2xl border border-border space-y-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold uppercase tracking-wider text-primary"
  }, "Texto Oficial da Habilidade"), summarizerSupported === true && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleSummarizeSkill,
    disabled: isSummarizing,
    className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-background text-[11px] font-bold text-primary hover:bg-accent transition cursor-pointer disabled:opacity-50"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `material-symbols-outlined text-[14px] ${isSummarizing ? 'animate-spin' : ''}`
  }, "auto_awesome"), /*#__PURE__*/React.createElement("span", null, isSummarizing ? 'Resumindo...' : skillSummary ? 'Atualizar resumo' : 'Resumir com IA'))), /*#__PURE__*/React.createElement("div", {
    className: "text-foreground text-sm max-h-60 overflow-y-auto pr-2 space-y-3"
  }, cleanAndFormatSkillText(activeSkillModal.habilidade).map((paragraph, idx) => /*#__PURE__*/React.createElement("p", {
    key: idx,
    className: "text-justify indent-8 leading-relaxed font-normal"
  }, paragraph))), skillSummary && /*#__PURE__*/React.createElement("div", {
    className: "bg-background/70 border border-border rounded-xl p-3 space-y-1.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-bold uppercase tracking-wider text-primary"
  }, "Resumo on-device"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setSkillSummary(''),
    title: "Ocultar resumo",
    className: "p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "close"))), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-foreground leading-relaxed whitespace-pre-line text-justify"
  }, skillSummary))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-3 bg-[#00b87a]/10 rounded-2xl border border-[#00b87a]/25"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[#00b87a] font-bold block mb-0.5"
  }, "Unidade Tem\xE1tica:"), /*#__PURE__*/React.createElement("span", {
    className: "text-foreground font-medium"
  }, activeSkillModal.unidade_tematica || (activeSkillModal.tag === 'Diretrizes do RN' ? 'Mundo Digital & Cultura Digital' : 'Tema Transversal'))), /*#__PURE__*/React.createElement("div", {
    className: "p-3 bg-[#f7b928]/10 rounded-2xl border border-[#f7b928]/30"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[#b8860b] dark:text-[#f7b928] font-bold block mb-0.5"
  }, "Objeto de Conhecimento:"), /*#__PURE__*/React.createElement("span", {
    className: "text-foreground font-medium"
  }, activeSkillModal.objeto_conhecimento || (activeSkillModal.tag === 'Diretrizes do RN' ? 'Diretrizes Curriculares do Ensino de Computação' : 'Conteúdo Curricular'))), activeSkillModal.eixo && /*#__PURE__*/React.createElement("div", {
    className: "p-3 bg-[#1c9cf0]/10 rounded-2xl border border-[#1c9cf0]/25 sm:col-span-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[#1c9cf0] font-bold block mb-0.5"
  }, "Eixo de Computa\xE7\xE3o:"), /*#__PURE__*/React.createElement("span", {
    className: "text-foreground font-medium"
  }, activeSkillModal.eixo)), activeSkillModal.campo_experiencia && /*#__PURE__*/React.createElement("div", {
    className: "p-3 bg-accent rounded-2xl border border-border sm:col-span-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-primary font-bold block mb-0.5"
  }, "Campo de Experi\xEAncia:"), /*#__PURE__*/React.createElement("span", {
    className: "text-foreground font-medium"
  }, activeSkillModal.campo_experiencia))), /*#__PURE__*/React.createElement("div", {
    className: "bg-[#f7b928]/10 p-4 rounded-2xl border border-[#f7b928]/30 space-y-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold uppercase tracking-wider text-[#b8860b] dark:text-[#f7b928] flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "target"), /*#__PURE__*/React.createElement("span", null, "Objetivos de Aprendizagem ", activeSkillModal.tag === 'Diretrizes do RN' ? '(Diretrizes Curriculares RN)' : activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO') ? '(BNCC Computação)' : activeSkillModal.mapa_foco?.fonte === 'reuna' ? '(Mapa de Foco Reúna)' : activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' ? '(Conteúdo complementar EduPlan — padrão Mapa de Foco)' : activeSkillModal.mapa_foco?.fonte === 'nao_informada' ? '(fonte do comentário não informada)' : '(BNCC / MEC)')), /*#__PURE__*/React.createElement("div", {
    className: "text-foreground text-xs space-y-1.5 whitespace-pre-line leading-relaxed"
  }, activeSkillModal.mapa_foco?.objetivos_aprendizagem || ''), activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' && /*#__PURE__*/React.createElement("p", {
    className: "text-[10px] text-muted-foreground italic"
  }, "Texto complementar gerado no padr\xE3o Mapa de Foco; o texto oficial da habilidade acima \xE9 da BNCC/MEC.")), /*#__PURE__*/React.createElement("div", {
    className: "bg-muted/50 p-4 rounded-2xl border border-border space-y-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "lightbulb"), /*#__PURE__*/React.createElement("span", null, "Coment\xE1rios Pedag\xF3gicos Oficiais ", activeSkillModal.tag === 'Diretrizes do RN' ? '(SEEC/RN)' : activeSkillModal.mapa_foco?.fonte === 'reuna' ? '(Mapa de Foco Reúna)' : activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' ? '(Conteúdo complementar EduPlan — padrão Mapa de Foco)' : activeSkillModal.mapa_foco?.fonte === 'nao_informada' ? '(fonte do comentário não informada)' : '(BNCC / MEC)')), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-xs text-justify leading-relaxed"
  }, activeSkillModal.mapa_foco?.comentarios || ''), activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' && /*#__PURE__*/React.createElement("p", {
    className: "text-[10px] text-muted-foreground italic"
  }, "Texto complementar gerado no padr\xE3o Mapa de Foco; o texto oficial da habilidade acima \xE9 da BNCC/MEC.")), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between pt-3 border-t border-border"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      navigator.clipboard.writeText(activeSkillModal.codigo);
      showNotification(`Código ${activeSkillModal.codigo} copiado!`);
    },
    className: "px-4 py-2 border border-border rounded-full text-xs font-bold text-foreground hover:bg-muted flex items-center gap-1.5 transition"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "content_copy"), /*#__PURE__*/React.createElement("span", null, "Copiar C\xF3digo")), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      toggleBasket(activeSkillModal.codigo);
      setIsModalOpen(false);
    },
    className: `px-5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition ${basket.includes(activeSkillModal.codigo) ? 'bg-muted text-foreground border border-border' : 'bg-primary text-primary-foreground hover:brightness-95'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, basket.includes(activeSkillModal.codigo) ? 'check' : 'add'), /*#__PURE__*/React.createElement("span", null, basket.includes(activeSkillModal.codigo) ? 'Incluído no Plano' : 'Incluir no Plano de Aula')))));
};
