"use strict";

// ============================================================
// PAGE HERO — cabeçalho de seção estilo Twitter/X
// Superfície plana, sem gradiente. A linha divisória é a do
// PlanPageHeader interno (.plan-header border-bottom) — o wrapper
// não repete a borda, senão aparecem duas linhas (2026-12-30).
// ============================================================
window.PageHero = function PageHero({
  badgeIcon,
  badge,
  badgeNode,
  title,
  titleId,
  subtitle,
  actions,
  extra,
  breadcrumb
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "w-full min-w-0 pb-4 mb-5"
  }, breadcrumb && breadcrumb.length > 0 && /*#__PURE__*/React.createElement("nav", {
    "aria-label": "Breadcrumb",
    className: "flex flex-wrap items-center gap-2 text-xs text-outline mb-2"
  }, breadcrumb.map((crumb, idx) => /*#__PURE__*/React.createElement("span", {
    key: `${crumb.label}-${idx}`,
    className: "flex items-center gap-2 min-w-0"
  }, idx > 0 && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[14px]",
    "data-icon": "caret-right"
  }), crumb.current ? /*#__PURE__*/React.createElement("span", {
    className: "text-foreground font-semibold truncate"
  }, crumb.label) : crumb.accent ? /*#__PURE__*/React.createElement("span", {
    className: "text-primary font-medium truncate"
  }, crumb.label) : crumb.href ? /*#__PURE__*/React.createElement("a", {
    href: crumb.href,
    className: "hover:text-primary transition-colors truncate"
  }, crumb.label) : /*#__PURE__*/React.createElement("span", {
    className: "truncate"
  }, crumb.label)))), /*#__PURE__*/React.createElement(window.PlanPageHeader, {
    icon: badgeIcon,
    badge: badge,
    badgeNode: badgeNode,
    title: title,
    titleId: titleId,
    subtitle: subtitle,
    actions: actions
  }), extra && /*#__PURE__*/React.createElement("div", {
    className: "mt-4 sm:mt-5"
  }, extra));
};
