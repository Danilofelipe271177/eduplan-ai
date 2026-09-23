// ============================================================
// DROPDOWN ACESSÍVEL (FASE 3 — Design System)
// Shell controlado: trigger por render-prop + listbox.
// - Escape fecha e devolve o foco ao trigger
// - Clique fora fecha
// - aria-haspopup / aria-expanded no trigger, role=listbox no menu
// Uso:
//   <window.Dropdown
//     open={open} onToggle={...} onClose={...}
//     menuLabel="..." menuClassName="..."
//     renderTrigger={({ ref, expanded, toggle }) => (<button ... />)}
//   >
//     <button role="option" aria-selected={...}>...</button>
//   </window.Dropdown>
// ============================================================
window.Dropdown = function Dropdown({
  open,
  onToggle,
  onClose,
  menuLabel,
  menuClassName,
  renderTrigger,
  children
}) {
  const rootRef = React.useRef(null);
  const triggerRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (onClose) onClose();
        if (triggerRef.current) triggerRef.current.focus();
      }
    };
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        if (onClose) onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      {renderTrigger
        ? renderTrigger({ ref: triggerRef, expanded: !!open, toggle: onToggle })
        : null}
      {open && (
        <div
          role="listbox"
          aria-label={menuLabel}
          className={menuClassName || 'absolute z-50 left-0 right-0 top-full mt-2 bg-popover border border-border rounded-2xl shadow-card p-2 max-h-[380px] overflow-y-auto'}
        >
          {children}
        </div>
      )}
    </div>
  );
};
