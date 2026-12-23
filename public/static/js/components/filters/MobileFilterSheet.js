"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
const {
  useRef,
  useEffect,
  useState,
  useCallback
} = React;
function FocusTrap({
  children,
  isActive,
  onDeactivate
}) {
  const containerRef = useRef(null);
  const previousActiveElement = useRef(null);
  useEffect(() => {
    if (!isActive || !containerRef.current) return;
    previousActiveElement.current = document.activeElement;
    const focusableElements = containerRef.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    firstElement?.focus();
    const handleKeyDown = e => {
      if (e.key !== 'Tab') return;
      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };
    containerRef.current.addEventListener('keydown', handleKeyDown);
    return () => {
      if (containerRef.current) {
        containerRef.current.removeEventListener('keydown', handleKeyDown);
      }
      previousActiveElement.current?.focus?.();
    };
  }, [isActive]);
  useEffect(() => {
    if (!isActive) {
      onDeactivate?.();
    }
  }, [isActive, onDeactivate]);
  return /*#__PURE__*/React.createElement("div", {
    ref: containerRef
  }, children);
}
function MobileFilterSheet({
  isOpen,
  onClose,
  activeFilterCount = 0,
  disciplines = [],
  classes = [],
  activeFilters = {},
  onFilterChange,
  collapsedSections = new Set(),
  onToggleSection,
  presets = [],
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  getSubjectColors,
  savedPlans = [],
  classesList = [],
  isFiltering = false,
  onClearAll,
  children = null
}) {
  const sheetRef = useRef(null);
  const dragStartRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const handleTouchStart = useCallback(e => {
    dragStartRef.current = e.touches[0].clientY;
    setIsDragging(true);
  }, []);
  const handleTouchMove = useCallback(e => {
    if (!isDragging || dragStartRef.current === null) return;
    const currentY = e.touches[0].clientY;
    const offset = currentY - dragStartRef.current;
    if (offset > 0) {
      setDragOffset(offset);
    }
  }, [isDragging]);
  const handleTouchEnd = useCallback(() => {
    if (dragOffset > 100) {
      onClose();
    }
    setIsDragging(false);
    setDragOffset(0);
    dragStartRef.current = null;
  }, [dragOffset, onClose]);
  useEffect(() => {
    if (!isOpen) return undefined;
    // Escape em nível de documento: em touch (mobile) o clique nao move o
    // foco para o botao, entao o activeElement fica no <body> e um onKeyDown
    // preso ao elemento da sheet nunca disparava (E2E 5: savePresetViaUI
    // fecha a sheet com Escape). Ignora enquanto houver um dialog aninhado
    // aberto por cima (PresetModal trata o proprio Escape).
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
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);
  if (!isOpen) return null;
  const translateY = isDragging ? `translateY(${dragOffset}px)` : 'translateY(0)';
  const sheetStyle = {
    height: '86dvh',
    maxHeight: '86dvh',
    transform: translateY,
    transition: isDragging ? 'none' : 'transform 200ms ease-out',
    willChange: 'transform'
  };
  return /*#__PURE__*/React.createElement("div", {
    id: "saved-plans-filter-sheet",
    className: "fixed inset-0 z-50 lg:hidden",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Filtros de planos de aula"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fixed inset-0 bg-black/50 backdrop-blur-md transition-opacity",
    onClick: onClose,
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement(FocusTrap, {
    isActive: isOpen,
    onDeactivate: onClose
  }, /*#__PURE__*/React.createElement("div", {
    ref: sheetRef,
    className: "fixed bottom-0 left-0 right-0 mx-auto w-full sm:max-w-[560px] bg-surface/95 backdrop-blur-md border-t border-border rounded-t-2xl shadow-2xl flex flex-col",
    style: sheetStyle,
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between px-4 py-3 border-b border-border flex-shrink-0"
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
  }, activeFilterCount)), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    className: "min-h-[48px] min-w-[48px] p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer flex items-center justify-center",
    "aria-label": "Fechar filtros"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[24px]"
  }, "close"))), /*#__PURE__*/React.createElement("div", {
    className: "absolute top-4 left-1/2 -translate-x-1/2 w-10 h-1.5 bg-border rounded-full pointer-events-none",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 overflow-y-auto p-4 pb-20 -mt-2",
    style: {
      minHeight: 0
    }
  }, /*#__PURE__*/React.createElement(FilterSidebar, {
    variant: "panel",
    disciplines: disciplines,
    classes: classes,
    activeFilters: activeFilters,
    onFilterChange: onFilterChange,
    collapsedSections: collapsedSections,
    onToggleSection: onToggleSection,
    presets: presets,
    onSavePreset: onSavePreset,
    onLoadPreset: onLoadPreset,
    onDeletePreset: onDeletePreset,
    getSubjectColors: getSubjectColors,
    savedPlans: savedPlans,
    classesList: classesList,
    isFiltering: isFiltering,
    onClearAll: onClearAll
  }), children))));
}
if (typeof window !== 'undefined') {
  window.MobileFilterSheet = MobileFilterSheet;
}
var _default = exports.default = MobileFilterSheet;
