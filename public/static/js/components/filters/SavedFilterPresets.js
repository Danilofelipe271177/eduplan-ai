"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
var cache;
function _interopRequireWildcard(e, t) { if (!t && e && e.__esModule) return e; var r, c, a = Object.defineProperty, n = { __proto__: null, default: e }; if (Object(e) !== e) return n; if (cache || "function" != typeof WeakMap || (cache = new WeakMap()), cache) { if (cache.has(e)) return cache.get(e); cache.set(e, n); } for (c in e) "default" !== c && {}.hasOwnProperty.call(e, c) && ((r = a && Object.getOwnPropertyDescriptor(e, c)) && (r.get || r.set) ? a(n, c, r) : n[c] = e[c]); return n; }
const {
  useState,
  useEffect,
  useCallback,
  useRef,
  Suspense,
  lazy
} = React;
const PresetModal = typeof window !== 'undefined' && window.PresetModal ? window.PresetModal : lazy(() => Promise.resolve().then(() => _interopRequireWildcard(require('./PresetModal'))).then(m => ({
  default: m.default || m.PresetModal
})));
function SavedFilterPresets({
  presets = [],
  currentFilters,
  onSavePreset,
  onRenamePreset,
  onLoadPreset,
  onDeletePreset,
  getNextShortcut
}) {
  const [showModal, setShowModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [presetToRename, setPresetToRename] = useState(null);
  const [suggestedShortcut, setSuggestedShortcut] = useState(() => getNextShortcut?.() || null);
  useEffect(() => {
    setSuggestedShortcut(getNextShortcut?.() || null);
  }, [presets, getNextShortcut]);
  const handleSaveClick = useCallback(() => {
    setShowModal(true);
  }, []);
  const handleModalSave = useCallback((name, shortcut) => {
    onSavePreset?.(name, currentFilters, shortcut);
    setShowModal(false);
  }, [onSavePreset, currentFilters]);
  const handleModalClose = useCallback(() => {
    setShowModal(false);
  }, []);
  const handleLoadPreset = useCallback(preset => {
    onLoadPreset?.(preset);
  }, [onLoadPreset]);
  const handleDeletePreset = useCallback(id => {
    if (window.confirm('Tem certeza que deseja excluir esta predefinição?')) {
      onDeletePreset?.(id);
    }
  }, [onDeletePreset]);
  const handleRenameClick = useCallback(preset => {
    setPresetToRename(preset);
    setShowRenameModal(true);
  }, []);
  const handleRenameModalSave = useCallback((name, shortcut) => {
    if (presetToRename) {
      // Task 2: renomear altera a MESMA predefinição (antes chamava
      // onSavePreset e criava uma duplicata com os filtros antigos).
      onRenamePreset?.(presetToRename.id, name, shortcut);
    }
    setShowRenameModal(false);
    setPresetToRename(null);
  }, [onRenamePreset, presetToRename]);
  const handleRenameModalClose = useCallback(() => {
    setShowRenameModal(false);
    setPresetToRename(null);
  }, []);
  if (presets.length === 0 && !showModal) {
    return /*#__PURE__*/React.createElement("div", {
      className: "space-y-2",
      role: "group",
      "aria-label": "Predefini\xE7\xF5es salvas"
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: handleSaveClick,
      className: "w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-blue-700 bg-primary/10 border border-primary/20 hover:bg-primary/15 transition-colors cursor-pointer min-h-[44px] md:min-h-[48px]",
      "aria-label": "Salvar filtros atuais como predefini\xE7\xE3o"
    }, /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      className: "material-symbols-outlined text-[16px]"
    }, "bookmark_add"), /*#__PURE__*/React.createElement("span", null, "Salvar filtro atual")), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-muted-foreground text-center py-2"
    }, "Nenhuma predefini\xE7\xE3o salva ainda"));
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "space-y-2",
    role: "group",
    "aria-label": "Predefini\xE7\xF5es salvas"
  }, presets.map(preset => /*#__PURE__*/React.createElement("div", {
    key: preset.id,
    className: "flex items-center justify-between gap-2 p-2 rounded-lg bg-muted/50 border border-border hover:bg-muted transition-colors"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-w-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-body-sm text-body-sm font-medium text-foreground truncate"
  }, preset.name), preset.shortcut && /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center justify-center w-6 h-5 rounded text-xs font-bold bg-primary/10 text-blue-700 border border-primary/20",
    "aria-label": `Atalho: Alt+${preset.shortcut}`,
    title: `Atalho: Alt+${preset.shortcut}`
  }, preset.shortcut)), /*#__PURE__*/React.createElement("div", {
    className: "text-xs text-muted-foreground mt-0.5"
  }, new Date(preset.createdAt).toLocaleDateString('pt-BR'))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1 flex-shrink-0"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => handleLoadPreset(preset),
    className: "p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center",
    "aria-label": `Carregar predefinição ${preset.name}`,
    title: "Carregar"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "download")), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleRenameClick(preset),
    className: "p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center",
    "aria-label": `Renomear predefinição ${preset.name}`,
    title: "Renomear"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "edit")), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleDeletePreset(preset.id),
    className: "p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors min-h-[44px] md:min-h-[48px] min-w-[44px] md:min-w-[48px] flex items-center justify-center",
    "aria-label": `Excluir predefinição ${preset.name}`,
    title: "Excluir"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "delete"))))), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: handleSaveClick,
    disabled: showRenameModal,
    className: "w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-blue-700 bg-primary/10 border border-primary/20 hover:bg-primary/15 transition-colors cursor-pointer min-h-[44px] md:min-h-[48px] disabled:opacity-50 disabled:cursor-not-allowed",
    "aria-label": "Salvar filtros atuais como predefini\xE7\xE3o"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px]"
  }, "bookmark_add"), /*#__PURE__*/React.createElement("span", null, "Salvar filtro atual")), /*#__PURE__*/React.createElement(Suspense, {
    fallback: null
  }, /*#__PURE__*/React.createElement(PresetModal, {
    isOpen: showModal,
    onClose: handleModalClose,
    onSave: handleModalSave,
    suggestedShortcut: suggestedShortcut,
    defaultName: `Filtro salvo em ${new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit'
    })}`,
    presets: presets
  })), /*#__PURE__*/React.createElement(Suspense, {
    fallback: null
  }, /*#__PURE__*/React.createElement(PresetModal, {
    isOpen: showRenameModal,
    onClose: handleRenameModalClose,
    onSave: handleRenameModalSave,
    suggestedShortcut: presetToRename?.shortcut || null,
    defaultName: presetToRename?.name || '',
    presets: presets,
    editingPreset: presetToRename
  })));
}
if (typeof window !== 'undefined') {
  window.SavedFilterPresets = SavedFilterPresets;
}
var _default = exports.default = SavedFilterPresets;
