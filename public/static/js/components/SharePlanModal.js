"use strict";

// ============================================================
// MODAL: COMPARTILHAMENTO — Twitter/X
// ============================================================
window.SharePlanModal = function SharePlanModal({
  sharePlanModal,
  setSharePlanModal,
  showNotification
}) {
  if (!sharePlanModal) return null;
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => setSharePlanModal(null),
    size: "lg",
    labelledBy: "share-plan-title"
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-6 pt-6 pb-4 border-b border-border flex justify-between items-center"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    "data-icon": "share-network"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    id: "share-plan-title",
    className: "font-extrabold text-lg text-foreground leading-tight"
  }, "Compartilhar Plano de Aula"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Envie para colegas ou compartilhe nas redes"))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setSharePlanModal(null),
    className: "text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "p-6 space-y-5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-4 bg-muted/50 rounded-2xl border border-border"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-bold uppercase tracking-wider text-primary"
  }, sharePlanModal.disciplina, " \u2022 ", sharePlanModal.serie), /*#__PURE__*/React.createElement("h4", {
    className: "font-bold text-sm text-foreground mt-0.5 mb-1"
  }, sharePlanModal.tema), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Dura\xE7\xE3o: ", sharePlanModal.duracao, " \u2022 ", sharePlanModal.habilidades?.length || 0, " habilidade(s) BNCC")), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      const text = `📚 *Plano de Aula - DocenteIA*\n\n*Tema:* ${sharePlanModal.tema}\n*Disciplina:* ${sharePlanModal.disciplina}\n*Série:* ${sharePlanModal.serie}\n*Duração:* ${sharePlanModal.duracao}\n\nGerado com IA e alinhado à BNCC no DocenteIA!`;
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    },
    className: "w-full py-3 px-4 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "chat-circle"
  }), /*#__PURE__*/React.createElement("span", null, "Enviar no WhatsApp")), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      const text = `PLANO DE AULA: ${sharePlanModal.tema}\nDisciplina: ${sharePlanModal.disciplina}\nSérie/Ano: ${sharePlanModal.serie}\nDuração: ${sharePlanModal.duracao}\n\nOBJETIVOS:\n${(sharePlanModal.objetivos || []).map(o => '• ' + o).join('\n')}\n\nETAPAS:\n${(sharePlanModal.etapas || []).map(e => e.titulo + ':\n' + e.descricao).join('\n\n')}\n\nDocenteIA - Plataforma Pedagógica BNCC`;
      navigator.clipboard.writeText(text);
      showNotification('Texto completo do plano copiado para a área de transferência!');
      setSharePlanModal(null);
    },
    className: "w-full py-3 px-4 rounded-full border border-border bg-card hover:bg-muted text-foreground font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "copy"
  }), /*#__PURE__*/React.createElement("span", null, "Copiar Texto Completo"))), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      navigator.clipboard.writeText(window.location.href);
      showNotification('Link da aplicação copiado com sucesso!');
      setSharePlanModal(null);
    },
    className: "w-full py-2.5 px-4 rounded-full border border-border hover:bg-muted text-foreground font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "link"
  }), /*#__PURE__*/React.createElement("span", null, "Copiar Link do DocenteIA"))));
};
