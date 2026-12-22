"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
const {
  useMemo,
  useCallback,
  useRef,
  useEffect,
  useState
} = React;
function FilterSection({
  title,
  children,
  sectionKey,
  isCollapsed,
  onToggle,
  totalCount = 0,
  icon = null,
  className = ''
}) {
  const headerId = useMemo(() => `filter-section-header-${sectionKey}`, [sectionKey]);
  const panelId = useMemo(() => `filter-section-panel-${sectionKey}`, [sectionKey]);
  const panelRef = useRef(null);
  const innerRef = useRef(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const handleToggle = useCallback(() => {
    onToggle?.(sectionKey);
  }, [onToggle, sectionKey]);
  const handleKeyDown = useCallback(e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle();
    }
  }, [handleToggle]);
  useEffect(() => {
    if (panelRef.current) {
      if (!isCollapsed) {
        const height = panelRef.current.scrollHeight;
        setPanelHeight(height);
      } else {
        setPanelHeight(0);
      }
    }
  }, [isCollapsed, children]);
  useEffect(() => {
    if (!isCollapsed && panelRef.current) {
      const height = panelRef.current.scrollHeight;
      setPanelHeight(height);
    }
  }, [children]);

  // Re-medição reativa (bug pré-existente): a medida única do mount roda
  // antes do stylesheet do Tailwind CDN aplicar — o diálogo ainda tem ~1000px
  // e os chips cabem numa linha só, então o maxHeight fixa num valor pequeno
  // (ex.: 34px) até a próxima re-renderização. Observa o conteúdo interno:
  // quando largura (grid/popover), dados ou fontes assíncronas mudam a altura
  // real, o observer reaplica. No collapse o callback não faz nada (o efeito
  // acima zera); o conteúdo não é clipado pelo maxHeight do painel, então o
  // scrollHeight do interno reflete sempre a altura cheia.
  useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      if (!isCollapsed) setPanelHeight(el.scrollHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isCollapsed]);
  const headerClasses = `
    flex items-center justify-between gap-2
    px-1.5 py-2
    rounded-lg
    cursor-pointer
    select-none
    transition-colors duration-150
    hover:bg-muted
    focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
    ${className}
  `;
  return /*#__PURE__*/React.createElement("section", {
    className: "rounded-2xl border border-border bg-[var(--surface-container-low,#f0f4f9)]/60 p-2.5 min-w-0"
  }, /*#__PURE__*/React.createElement("button", {
    id: headerId,
    type: "button",
    "aria-expanded": !isCollapsed,
    "aria-controls": panelId,
    onClick: handleToggle,
    onKeyDown: handleKeyDown,
    className: headerClasses
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 min-w-0 flex-1"
  }, icon && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px] text-blue-700 flex-shrink-0"
  }, icon), /*#__PURE__*/React.createElement("span", {
    className: "font-label-sm text-label-sm text-foreground uppercase tracking-wider truncate flex-1"
  }, title), totalCount > 0 && /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-medium bg-muted text-muted-foreground flex-shrink-0"
  }, totalCount)), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `material-symbols-outlined text-[18px] text-muted-foreground flex-shrink-0 transition-transform duration-200 ease-out ${!isCollapsed ? 'rotate-90' : ''}`
  }, "chevron_right")), /*#__PURE__*/React.createElement("div", {
    id: panelId,
    role: "region",
    "aria-labelledby": headerId,
    ref: panelRef,
    className: "overflow-hidden transition-[max-height] duration-200 ease-out",
    style: {
      maxHeight: isCollapsed ? 0 : panelHeight || 'auto',
      opacity: isCollapsed ? 0 : 1
    },
    hidden: isCollapsed,
    "data-testid": "filter-section-panel"
  }, /*#__PURE__*/React.createElement("div", {
    ref: innerRef,
    className: "px-1.5 pb-2 pt-0.5 space-y-1",
    style: {
      willChange: 'max-height, opacity'
    }
  }, children)));
}
if (typeof window !== 'undefined') {
  window.FilterSection = FilterSection;
}
var _default = exports.default = FilterSection;
