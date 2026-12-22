"use strict";

// Menu de contexto do Grafo — posicionado por coordenadas (botão direito), role=menu.
// Renderizado via portal em document.body: escapa do containing block criado por
// backdrop-filter/transform dos ancestrais do modal, então left/top = clientX/Y valem.
window.GraphContextMenu = function GraphContextMenu({
  x,
  y,
  title,
  items,
  onClose
}) {
  const menuRef = React.useRef(null);
  const [pos, setPos] = React.useState({
    left: x,
    top: y
  });
  React.useEffect(() => {
    setPos({
      left: x,
      top: y
    });
    const el = menuRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      setPos({
        left: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)),
        top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8))
      });
      const first = el.querySelector('[role="menuitem"]:not([disabled])');
      if (first) {
        try {
          first.focus();
        } catch (_) {}
      }
    }
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const onPointer = e => {
      if (el && !el.contains(e.target)) onClose();
    };
    const onResize = () => onClose();
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('resize', onResize);
    };
  }, [x, y]);
  const onItemKey = (e, item) => {
    const buttons = [...menuRef.current.querySelectorAll('[role="menuitem"]:not([disabled])')];
    const i = buttons.indexOf(e.currentTarget);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      (buttons[i + 1] || buttons[0]).focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (buttons[i - 1] || buttons[buttons.length - 1]).focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClose();
      item.onSelect();
    }
  };
  const onMenuKeyDown = e => {
    if (e.key !== 'Tab' || !menuRef.current) return;
    const buttons = [...menuRef.current.querySelectorAll('[role="menuitem"]:not([disabled])')];
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (!first) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  const menu = /*#__PURE__*/React.createElement("div", {
    ref: menuRef,
    role: "menu",
    "aria-label": title || 'Menu do grafo',
    "data-graph-menu": "1",
    className: "no-print fixed z-[110] min-w-[220px] max-w-[280px] bg-slate-900 border border-white/10 rounded-2xl p-1.5 shadow-2xl",
    style: {
      left: pos.left,
      top: pos.top
    },
    onContextMenu: e => {
      e.preventDefault();
      e.stopPropagation();
    },
    onKeyDown: onMenuKeyDown
  }, title && /*#__PURE__*/React.createElement("p", {
    className: "px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate"
  }, title), (items || []).map((it, idx) => it.separator ? /*#__PURE__*/React.createElement("div", {
    key: idx,
    role: "separator",
    className: "my-1 border-t border-white/10"
  }) : /*#__PURE__*/React.createElement("button", {
    key: idx,
    role: "menuitem",
    disabled: !!it.disabled,
    onClick: () => {
      onClose();
      it.onSelect();
    },
    onKeyDown: e => onItemKey(e, it),
    className: "w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-left text-xs font-semibold text-slate-200 hover:bg-slate-800 focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `app-icon text-[18px] ${it.danger ? 'text-red-400' : 'text-[#38bdf8]'}`,
    "data-icon": it.icon
  }), /*#__PURE__*/React.createElement("span", null, it.label))));
  // Portal: fixed relativo ao viewport, fora do backdrop-filter do modal
  try {
    if (window.ReactDOM && window.ReactDOM.createPortal && typeof document !== 'undefined' && document.body) {
      return window.ReactDOM.createPortal(menu, document.body);
    }
  } catch (_) {/* fallback: render inline */}
  return menu;
};
