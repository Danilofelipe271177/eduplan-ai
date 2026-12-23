"use strict";

// ============================================================
// MODAL DE BACKUP & RESTAURAÇÃO (.JSON) — Twitter/X
// ============================================================
window.BackupModal = function BackupModal({
  isBackupModalOpen,
  setIsBackupModalOpen,
  savedPlans,
  isProcessingBackup,
  backupDragActive,
  setBackupDragActive,
  backupPreviewData,
  setBackupPreviewData,
  backupImportFile,
  setBackupImportFile,
  backupError,
  setBackupError,
  backupImportMode,
  setBackupImportMode,
  handleExportBackupJSON,
  handleFileSelection,
  handleImportBackupJSON
}) {
  if (!isBackupModalOpen) return null;
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => {
      if (!isProcessingBackup) {
        setIsBackupModalOpen(false);
        setBackupPreviewData(null);
        setBackupImportFile(null);
        setBackupError(null);
      }
    },
    size: "2xl",
    labelledBy: "backup-title",
    panelClassName: "flex flex-col"
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-6 py-4 border-b border-border flex justify-between items-center"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-11 h-11 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[24px]",
    "data-icon": "table"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    id: "backup-title",
    className: "font-extrabold text-lg sm:text-xl text-foreground leading-tight"
  }, "Central de Backup & Restaura\xE7\xE3o"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Exporte, importe e preserve todos os seus planos de aula BNCC"))), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setIsBackupModalOpen(false);
      setBackupPreviewData(null);
      setBackupImportFile(null);
      setBackupError(null);
    },
    disabled: isProcessingBackup,
    className: "text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "p-6 space-y-6 overflow-y-auto flex-1 custom-scrollbar text-xs"
  }, backupError && /*#__PURE__*/React.createElement("div", {
    className: "p-4 bg-destructive/10 border border-destructive/30 rounded-2xl flex items-start gap-3 text-destructive"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px] shrink-0 mt-0.5",
    "data-icon": "warning-circle"
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 text-xs"
  }, /*#__PURE__*/React.createElement("p", {
    className: "font-bold"
  }, "N\xE3o foi poss\xEDvel processar o arquivo"), /*#__PURE__*/React.createElement("p", {
    className: "mt-0.5 opacity-90"
  }, backupError))), /*#__PURE__*/React.createElement("div", {
    className: "p-5 rounded-2xl bg-card border border-border space-y-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-8 h-8 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "file-arrow-down"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h4", {
    className: "font-bold text-sm text-foreground"
  }, "Exportar Acervo Atual"), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-xs"
  }, "Gera um arquivo ", /*#__PURE__*/React.createElement("code", {
    className: "font-mono bg-muted px-1 py-0.5 rounded border border-border"
  }, ".json"), " contendo todos os seus planos catalogados"))), /*#__PURE__*/React.createElement("span", {
    className: "px-2.5 py-1 bg-accent text-primary rounded-full font-bold text-xs shrink-0"
  }, savedPlans.length, " ", savedPlans.length === 1 ? 'plano' : 'planos')), /*#__PURE__*/React.createElement("div", {
    className: "pt-2 flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("div", {
    className: "text-xs text-muted-foreground"
  }, "Esquema estruturado: ", /*#__PURE__*/React.createElement("strong", null, "v3.35 (JSON Oficial)")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleExportBackupJSON,
    className: "px-4 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-xs transition flex items-center gap-2 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "download"
  }), /*#__PURE__*/React.createElement("span", null, "Baixar Backup (.json)")))), /*#__PURE__*/React.createElement("div", {
    className: "space-y-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-8 h-8 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[18px]",
    "data-icon": "file-arrow-up"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h4", {
    className: "font-bold text-sm text-foreground"
  }, "Restaurar / Importar Planos"), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-xs"
  }, "Arraste ou selecione um backup exportado anteriormente"))), /*#__PURE__*/React.createElement("div", {
    onDragOver: e => {
      e.preventDefault();
      setBackupDragActive(true);
    },
    onDragLeave: e => {
      e.preventDefault();
      setBackupDragActive(false);
    },
    onDrop: e => {
      e.preventDefault();
      setBackupDragActive(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileSelection(e.dataTransfer.files[0]);
      }
    },
    onClick: () => document.getElementById('eduplan-backup-file-input').click(),
    className: `border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2.5 ${backupDragActive ? 'border-primary bg-accent/60 scale-[1.01]' : 'border-border hover:border-primary/50 bg-muted/30'}`
  }, /*#__PURE__*/React.createElement("input", {
    id: "eduplan-backup-file-input",
    type: "file",
    accept: ".json,application/json",
    className: "hidden",
    onChange: e => {
      if (e.target.files && e.target.files[0]) {
        handleFileSelection(e.target.files[0]);
      }
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "w-12 h-12 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[28px]",
    "data-icon": "cloud-arrow-up"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "font-bold text-foreground text-sm"
  }, backupImportFile ? backupImportFile.name : 'Arraste e solte o arquivo .json aqui'), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-xs mt-0.5"
  }, "ou clique para navegar no seu computador"))), backupPreviewData && /*#__PURE__*/React.createElement("div", {
    className: "rounded-2xl bg-muted/50 border border-border p-4 space-y-3.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between border-b border-border pb-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-extrabold uppercase tracking-wider text-[#00b87a] flex items-center gap-1"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[14px]",
    "data-icon": "check-circle"
  }), " Arquivo Verificado"), /*#__PURE__*/React.createElement("h5", {
    className: "font-bold text-sm text-foreground mt-0.5"
  }, backupPreviewData.total_plans, " ", backupPreviewData.total_plans === 1 ? 'plano encontrado' : 'planos encontrados')), /*#__PURE__*/React.createElement("div", {
    className: "text-right text-xs text-muted-foreground"
  }, /*#__PURE__*/React.createElement("div", null, "Origem: ", /*#__PURE__*/React.createElement("strong", null, backupPreviewData.app, " v", backupPreviewData.version)), /*#__PURE__*/React.createElement("div", null, "Data: ", backupPreviewData.export_date))), backupPreviewData.samplePlans && backupPreviewData.samplePlans.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "space-y-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-semibold text-muted-foreground"
  }, "Exemplos de planos no arquivo:"), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-2"
  }, backupPreviewData.samplePlans.map((sp, idx) => /*#__PURE__*/React.createElement("div", {
    key: idx,
    className: "p-2 bg-background rounded-xl border border-border text-xs"
  }, /*#__PURE__*/React.createElement("p", {
    className: "font-bold text-foreground truncate"
  }, sp.tema || 'Sem título'), /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-xs truncate"
  }, sp.disciplina, " \u2022 ", sp.serie))))), /*#__PURE__*/React.createElement("div", {
    className: "pt-2 border-t border-border space-y-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-bold text-muted-foreground text-xs"
  }, "Modo de Restaura\xE7\xE3o:"), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5"
  }, /*#__PURE__*/React.createElement("label", {
    className: `p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${backupImportMode === 'merge' ? 'border-primary bg-accent/60 text-foreground ring-1 ring-primary/40' : 'border-border bg-background text-muted-foreground'}`
  }, /*#__PURE__*/React.createElement("input", {
    type: "radio",
    name: "importMode",
    value: "merge",
    checked: backupImportMode === 'merge',
    onChange: () => setBackupImportMode('merge'),
    className: "mt-0.5 text-primary focus:ring-ring"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-bold text-xs text-foreground"
  }, "Mesclar (Recomendado)"), /*#__PURE__*/React.createElement("div", {
    className: "text-xs text-muted-foreground"
  }, "Adiciona os novos planos e atualiza existentes sem perder seu acervo atual."))), /*#__PURE__*/React.createElement("label", {
    className: `p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${backupImportMode === 'replace' ? 'border-[#f7b928] bg-[#f7b928]/10 text-foreground ring-1 ring-[#f7b928]/50' : 'border-border bg-background text-muted-foreground'}`
  }, /*#__PURE__*/React.createElement("input", {
    type: "radio",
    name: "importMode",
    value: "replace",
    checked: backupImportMode === 'replace',
    onChange: () => setBackupImportMode('replace'),
    className: "mt-0.5 text-[#f7b928] focus:ring-ring"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-bold text-xs text-foreground"
  }, "Substituir Tudo"), /*#__PURE__*/React.createElement("div", {
    className: "text-xs text-muted-foreground"
  }, "Substitui completamente todo o acervo atual pelos planos deste arquivo.")))))))), /*#__PURE__*/React.createElement("div", {
    className: "px-5 py-4 bg-muted/40 border-t border-border flex items-center justify-between gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      setIsBackupModalOpen(false);
      setBackupPreviewData(null);
      setBackupImportFile(null);
      setBackupError(null);
    },
    disabled: isProcessingBackup,
    className: "px-5 py-2.5 rounded-full border border-border text-xs font-bold text-foreground hover:bg-muted transition cursor-pointer"
  }, "Cancelar"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, backupPreviewData && /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: isProcessingBackup,
    onClick: () => handleImportBackupJSON(backupPreviewData.rawContent, backupImportMode),
    className: "px-6 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
  }, isProcessingBackup ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px] animate-spin",
    "data-icon": "circle-notch"
  }), /*#__PURE__*/React.createElement("span", null, "Importando Planos...")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "download"
  }), /*#__PURE__*/React.createElement("span", null, "Confirmar e Importar ", backupPreviewData.total_plans, " Planos"))))));
};
