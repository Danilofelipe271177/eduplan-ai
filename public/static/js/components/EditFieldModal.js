"use strict";

// ============================================================
// MODAL: EDITOR EXPANDIDO DE CAMPO — Twitter/X
// ============================================================
window.EditFieldModal = function EditFieldModal({
  editFieldModal,
  setEditFieldModal,
  aiRefineModal,
  setAiRefineModal,
  aiRefineInstruction,
  setAiRefineInstruction,
  isAiRefining,
  handleAiRefineField,
  handleSaveFieldModal
}) {
  if (!editFieldModal) return null;
  const inputClass = 'w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring';
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => {
      setEditFieldModal(null);
      setAiRefineModal(false);
      setAiRefineInstruction('');
    },
    size: "2xl",
    labelledBy: "edit-field-title",
    panelClassName: "flex flex-col"
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-5 py-4 border-b border-border flex justify-between items-center"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[20px]"
  }, "edit_note")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    id: "edit-field-title",
    className: "font-extrabold text-base text-foreground leading-tight"
  }, "Editar Campo"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, editFieldModal.fieldLabel))), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setEditFieldModal(null);
      setAiRefineModal(false);
      setAiRefineInstruction('');
    },
    className: "text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined"
  }, "close"))), /*#__PURE__*/React.createElement("div", {
    className: "p-5 flex-1 overflow-y-auto space-y-4"
  }, editFieldModal.fieldType === 'input' ? /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: editFieldModal.fieldValue || '',
    onChange: e => setEditFieldModal(prev => ({
      ...prev,
      fieldValue: e.target.value
    })),
    className: inputClass,
    autoFocus: true
  }) : /*#__PURE__*/React.createElement("textarea", {
    rows: 8,
    value: editFieldModal.fieldValue || '',
    onChange: e => setEditFieldModal(prev => ({
      ...prev,
      fieldValue: e.target.value
    })),
    className: inputClass + ' resize-none',
    autoFocus: true
  }), aiRefineModal && /*#__PURE__*/React.createElement("div", {
    className: "bg-accent/60 rounded-2xl border border-border p-4 space-y-3 animate-slide-up"
  }, /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold text-primary"
  }, "O que voc\xEA gostaria de mudar?"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: aiRefineInstruction,
    onChange: e => setAiRefineInstruction(e.target.value),
    onKeyDown: e => {
      if (e.key === 'Enter') handleAiRefineField();
    },
    placeholder: "Ex: Mais voltado para atividades pr\xE1ticas e maker...",
    className: "flex-1 bg-background border border-border rounded-full px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground",
    autoFocus: true,
    disabled: isAiRefining
  }), /*#__PURE__*/React.createElement("button", {
    onClick: handleAiRefineField,
    disabled: isAiRefining || !aiRefineInstruction.trim(),
    className: "px-4 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
  }, isAiRefining ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] animate-spin"
  }, "progress_activity"), /*#__PURE__*/React.createElement("span", null, "Refinando...")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "send"), /*#__PURE__*/React.createElement("span", null, "Aplicar")))), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-2"
  }, ['Mais prático e mão na massa', 'Mais inclusivo (DUA)', 'Simplificar linguagem'].map(sug => /*#__PURE__*/React.createElement("button", {
    key: sug,
    type: "button",
    onClick: () => {
      setAiRefineInstruction(sug);
      handleAiRefineField(sug);
    },
    disabled: isAiRefining,
    className: "px-3 py-1.5 rounded-full bg-background border border-border text-xs font-medium text-primary hover:bg-muted transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, "auto_awesome"), /*#__PURE__*/React.createElement("span", null, sug)))), isAiRefining && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 text-xs text-primary"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] animate-spin"
  }, "auto_awesome"), /*#__PURE__*/React.createElement("span", null, "A IA est\xE1 refinando o texto com base na sua instru\xE7\xE3o...")))), /*#__PURE__*/React.createElement("div", {
    className: "px-5 py-4 border-t border-border flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setAiRefineModal(true);
      setAiRefineInstruction('');
    },
    className: `px-4 py-2.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${aiRefineModal ? 'bg-accent text-primary border-primary/40' : 'bg-background text-primary border-border hover:bg-muted'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "auto_fix_high"), "Assim mas..."), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setEditFieldModal(null);
      setAiRefineModal(false);
      setAiRefineInstruction('');
    },
    className: "px-5 py-2.5 rounded-full border border-border text-foreground text-sm font-bold hover:bg-muted transition cursor-pointer"
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: handleSaveFieldModal,
    className: "px-5 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground text-sm font-bold transition flex items-center gap-1.5 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "check"), "Salvar"))));
};
