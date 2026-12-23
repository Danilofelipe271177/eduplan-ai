"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const {
  useRef,
  useEffect
} = React;
const FOCUSABLE_SELECTOR = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
function FilterPopover({
  id,
  isOpen,
  onClose,
  activeFilterCount = 0,
  children = null,
  ...sidebarProps
}) {
  const wrapperRef = useRef(null);
  const {
    isFiltering = false,
    onClearAll
  } = sidebarProps;
  useEffect(() => {
    if (!isOpen) return undefined;
    // mousedown/touchstart em documento: mesmo padrao do useClickOutside da
    // UnifiedSearchBar. O painel nao e modal, entao clicar fora fecha.
    const listener = event => {
      // Ignora o gatilho do painel (data-filter-trigger): o mousedown "fora"
      // fecharia o popover e o click seguinte do gatilho o reabriria.
      const target = event.target;
      if (target && typeof target.closest === 'function' && target.closest('[data-filter-trigger]')) return;
      if (!wrapperRef.current || wrapperRef.current.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('mousedown', listener);
    document.addEventListener('touchstart', listener);
    return () => {
      document.removeEventListener('mousedown', listener);
      document.removeEventListener('touchstart', listener);
    };
  }, [isOpen, onClose]);
  useEffect(() => {
    if (!isOpen) return undefined;
    // Escape em nivel de documento, ignorando enquanto houver dialog aninhado
    // com aria-modal (PresetModal trata do proprio Escape) — mesmo padrao de
    // MobileFilterSheet.jsx:110-120. Este painel nao tem aria-modal, entao o
    // proprio popover nunca e contado como aninhado.
    const onKey = e => {
      if (e.key !== 'Escape') return;
      const nested = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]')).some(d => d.getAttribute('aria-label') !== 'Filtros de planos de aula');
      if (nested) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);
  useEffect(() => {
    if (!isOpen) return undefined;
    // Nao e modal: sem FocusTrap. Guarda o foco anterior, foca o primeiro
    // controle do painel na abertura e devolve o foco ao fechar.
    const previouslyFocused = document.activeElement;
    const firstFocusable = wrapperRef.current?.querySelector(FOCUSABLE_SELECTOR);
    firstFocusable?.focus();
    return () => {
      previouslyFocused?.focus?.();
    };
  }, [isOpen]);
  if (!isOpen) return null;
  return /*#__PURE__*/React.createElement("div", {
    id: id,
    ref: wrapperRef,
    role: "dialog",
    "aria-label": "Filtros de planos de aula",
    className: "absolute z-50 right-0 top-full mt-2 w-[min(400px,calc(100vw-2rem))] max-h-[min(70vh,560px)] overflow-y-auto overscroll-contain bg-popover border border-border rounded-2xl shadow-xl p-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between px-0.5 pb-3 mb-1 border-b border-border flex-shrink-0"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[20px] text-blue-700"
  }, "filter_list"), /*#__PURE__*/React.createElement("span", {
    className: "font-label-lg text-label-lg text-foreground font-semibold"
  }, "Filtros"), isFiltering && /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-primary text-primary-foreground text-xs font-bold",
    "aria-label": `${activeFilterCount} filtros ativos`
  }, activeFilterCount)), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1"
  }, isFiltering && onClearAll && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClearAll,
    className: "min-h-[36px] px-2.5 rounded-full text-xs font-bold text-blue-700 hover:bg-primary/10 transition-colors cursor-pointer"
  }, "Limpar tudo"), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    className: "min-h-[36px] min-w-[36px] p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer flex items-center justify-center",
    "aria-label": "Fechar filtros"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[24px]"
  }, "close")))), /*#__PURE__*/React.createElement(FilterSidebar, _extends({
    variant: "panel"
  }, sidebarProps)), children);
}
if (typeof window !== 'undefined') {
  window.FilterPopover = FilterPopover;
}
var _default = exports.default = FilterPopover;
