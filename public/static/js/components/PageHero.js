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
    className: "material-symbols-outlined text-[14px]"
  }, "chevron_right"), crumb.current ? /*#__PURE__*/React.createElement("span", {
    className: "text-foreground font-semibold truncate"
  }, crumb.label) : crumb.accent ? /*#__PURE__*/React.createElement("span", {
    className: "text-primary font-medium truncate"
  }, crumb.label) : crumb.href ? /*#__PURE__*/React.createElement("a", {
    href: crumb.href,
    className: "hover:text-primary transition-colors truncate"
  }, crumb.label) : /*#__PURE__*/React.createElement("span", {
    className: "truncate"
  }, crumb.label)))), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "max-w-2xl space-y-2 min-w-0"
  }, badge && /*#__PURE__*/React.createElement("div", {
    className: "inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-accent text-accent-foreground rounded-full text-xs font-semibold"
  }, badgeIcon && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[14px]"
  }, badgeIcon), /*#__PURE__*/React.createElement("span", null, badge)), /*#__PURE__*/React.createElement("h2", {
    id: titleId,
    className: "font-extrabold text-xl sm:text-2xl md:text-3xl tracking-tight text-foreground leading-tight"
  }, title), subtitle && /*#__PURE__*/React.createElement("p", {
    className: "text-muted-foreground text-xs sm:text-sm leading-relaxed"
  }, subtitle)), actions && /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto"
  }, actions)), extra && /*#__PURE__*/React.createElement("div", {
    className: "mt-4 sm:mt-5"
  }, extra));
};
