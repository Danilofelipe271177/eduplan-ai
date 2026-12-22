"use strict";

// ============================================================
// PAGE HERO — cabeçalho de seção estilo Twitter/X
// Superfície plana, sem gradiente; borda inferior sutil.
// ============================================================
window.PageHero = function PageHero({
  badgeIcon,
  badge,
  title,
  titleId,
  subtitle,
  actions,
  extra,
  breadcrumb
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "w-full min-w-0 pb-4 mb-5 border-b border-border"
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
    title: title,
    titleId: titleId,
    subtitle: subtitle,
    actions: actions
  }), extra && /*#__PURE__*/React.createElement("div", {
    className: "mt-4 sm:mt-5"
  }, extra));
};
