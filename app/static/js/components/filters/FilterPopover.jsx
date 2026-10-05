const { useRef, useEffect } = React;

const FOCUSABLE_SELECTOR = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function FilterPopover({
  id,
  isOpen,
  onClose,
  children = null,
  ...sidebarProps
}) {
  const wrapperRef = useRef(null);
  const { isFiltering = false, activeFilters = {} } = sidebarProps;

  useEffect(() => {
    if (!isOpen) return undefined;
    // mousedown/touchstart em documento: mesmo padrao do useClickOutside da
    // UnifiedSearchBar. O painel nao e modal, entao clicar fora fecha.
    const listener = (event) => {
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
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const nested = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]')).some(
        d => d.getAttribute('aria-label') !== 'Filtros de planos de aula'
      );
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

  return (
    <div
      id={id}
      ref={wrapperRef}
      role="dialog"
      aria-label="Filtros de planos de aula"
      className="absolute z-50 left-0 right-0 top-full mt-2 w-full sm:max-w-[480px] max-h-[70vh] overflow-y-auto bg-popover border border-border rounded-xl shadow-lg p-4"
    >
      <div className="flex items-center justify-between p-4 border-b border-border flex-shrink-0">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">filter_list</span>
          <span className="font-label-lg text-label-lg text-foreground font-semibold">Filtros</span>
          {isFiltering && (
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
              {Object.values(activeFilters).filter(v => Array.isArray(v) ? v.length > 0 : v).length}
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="min-h-[48px] min-w-[48px] p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer flex items-center justify-center"
          aria-label="Fechar filtros"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[24px]">close</span>
        </button>
      </div>

      <FilterSidebar
        variant="panel"
        {...sidebarProps}
      />
      {children}
    </div>
  );
}

if (typeof window !== 'undefined') {
  window.FilterPopover = FilterPopover;
}

export default FilterPopover;
