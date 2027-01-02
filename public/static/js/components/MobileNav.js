"use strict";

// ── BOTTOM NAVIGATION BAR MOBILE — estilo Twitter/X (3 abas) ──
window.MobileNav = function MobileNav({
  currentView,
  setCurrentView,
  savedPlans,
  authPapel
}) {
  const tab = active => `flex flex-col items-center justify-center w-20 h-full min-w-[64px] transition-colors ${active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`;
  return /*#__PURE__*/React.createElement("nav", {
    "aria-label": "Navega\xE7\xE3o principal",
    className: "mobile-nav-app fixed bottom-0 left-0 w-full bg-background border-t border-border pb-[env(safe-area-inset-bottom)] z-50 md:hidden print:hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex justify-around items-center h-16 px-4 relative"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('explorer'),
    "aria-current": currentView === 'explorer' ? 'page' : undefined,
    className: tab(currentView === 'explorer')
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[24px]",
    style: {
      fontVariationSettings: currentView === 'explorer' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "data-icon": "globe"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-semibold mt-0.5"
  }, "Explorador")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('temas_atualidades'),
    "aria-current": currentView === 'temas_atualidades' ? 'page' : undefined,
    className: tab(currentView === 'temas_atualidades')
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[24px]",
    style: {
      fontVariationSettings: currentView === 'temas_atualidades' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "data-icon": "newspaper"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-semibold mt-0.5"
  }, "Atualidades")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('second_brain'),
    "aria-current": currentView === 'second_brain' ? 'page' : undefined,
    className: tab(currentView === 'second_brain')
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[24px]",
    style: {
      fontVariationSettings: currentView === 'second_brain' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "data-icon": "head-circuit"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-semibold mt-0.5"
  }, "Caderno")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('saved_plans'),
    "aria-current": currentView === 'saved_plans' ? 'page' : undefined,
    className: `${tab(currentView === 'saved_plans')} relative`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[24px]",
    style: {
      fontVariationSettings: currentView === 'saved_plans' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "data-icon": "file-text"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-semibold mt-0.5"
  }, "Planos"), savedPlans && savedPlans.length > 0 && /*#__PURE__*/React.createElement("span", {
    className: "absolute top-1 right-3 bg-primary text-primary-foreground text-[10px] font-bold px-1.5 py-0.5 rounded-full flex items-center justify-center min-w-[16px] min-h-[16px]"
  }, savedPlans.length)), String(authPapel || '').toLowerCase() === 'administrador' && /*#__PURE__*/React.createElement("button", {
    onClick: () => setCurrentView('painel_piloto'),
    "aria-current": currentView === 'painel_piloto' ? 'page' : undefined,
    className: tab(currentView === 'painel_piloto')
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[24px]",
    style: {
      fontVariationSettings: currentView === 'painel_piloto' ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400"
    },
    "data-icon": "chart-bar"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-semibold mt-0.5"
  }, "Piloto"))));
};
