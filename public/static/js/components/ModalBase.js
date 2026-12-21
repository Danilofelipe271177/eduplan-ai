"use strict";

// ============================================================
// MODAL BASE — estilo Twitter/X
// Backdrop + Escape + scroll-lock + foco inicial + role=dialog.
// ============================================================
window.ModalBase = function ModalBase({
  onClose,
  labelledBy,
  describedBy,
  size = 'md',
  panelClassName = '',
  children
}) {
  const panelRef = React.useRef(null);
  const prevActiveRef = React.useRef(null);
  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl'
  };
  React.useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    prevActiveRef.current = document.activeElement;
    if (panelRef.current) panelRef.current.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      // Restaura o foco para o elemento que abriu o modal: sem isso o foco
      // caía no <body> e o Escape deixava de chegar ao dialog pai (ex.: fechar
      // o MobileFilterSheet apos salvar uma predefinicao).
      const prev = prevActiveRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus();
      }
    };
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: "fixed inset-0 z-[100] flex items-center justify-center p-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "absolute inset-0 bg-black/40",
    onClick: onClose,
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    ref: panelRef,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    tabIndex: -1,
    className: `relative bg-card w-full ${sizes[size] || sizes.md} rounded-2xl shadow-card overflow-hidden border border-border animate-slide-up max-h-[90vh] overflow-y-auto focus:outline-none ${panelClassName}`
  }, children));
};
