const { useMemo, useCallback, useRef, useEffect, useState } = React;

function FilterSection({
  title,
  children,
  sectionKey,
  isCollapsed,
  onToggle,
  totalCount = 0,
  icon = null,
  className = '',
}) {
  const headerId = useMemo(() => `filter-section-header-${sectionKey}`, [sectionKey]);
  const panelId = useMemo(() => `filter-section-panel-${sectionKey}`, [sectionKey]);
  const panelRef = useRef(null);
  const [panelHeight, setPanelHeight] = useState(0);

  const handleToggle = useCallback(() => {
    onToggle?.(sectionKey);
  }, [onToggle, sectionKey]);

  const handleKeyDown = useCallback((e) => {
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

  const headerClasses = `
    flex items-center justify-between gap-2
    px-2 py-2.5
    rounded-lg
    cursor-pointer
    select-none
    transition-colors duration-150
    hover:bg-muted
    focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
    ${className}
  `;

  return (
    <section className="border-b border-border last:border-0">
      <button
        id={headerId}
        type="button"
        aria-expanded={!isCollapsed}
        aria-controls={panelId}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className={headerClasses}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {icon && (
            <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-muted-foreground flex-shrink-0">
              {icon}
            </span>
          )}
          <span className="font-label-sm text-label-sm text-foreground uppercase tracking-wider truncate flex-1">
            {title}
          </span>
          {totalCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-medium bg-muted text-muted-foreground flex-shrink-0">
              {totalCount}
            </span>
          )}
        </div>
        <span
          aria-hidden="true"
          className={`material-symbols-outlined text-[18px] text-muted-foreground flex-shrink-0 transition-transform duration-200 ease-out ${!isCollapsed ? 'rotate-90' : ''}`}
        >
          chevron_right
        </span>
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={headerId}
        ref={panelRef}
        className="overflow-hidden transition-[max-height] duration-200 ease-out"
        style={{
          maxHeight: isCollapsed ? 0 : panelHeight || 'auto',
          opacity: isCollapsed ? 0 : 1,
        }}
        hidden={isCollapsed}
        data-testid="filter-section-panel"
      >
        <div className="px-2 pb-3 pt-1 space-y-1.5" style={{ willChange: 'max-height, opacity' }}>
          {children}
        </div>
      </div>
    </section>
  );
}

if (typeof window !== 'undefined') {
  window.FilterSection = FilterSection;
}

export default FilterSection;