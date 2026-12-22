"use strict";

// ============================================================
// COMPONENTE: Logo Brand Oficial EduPlan AI — estilo Twitter/X
// ============================================================
window.EduPlanLogo = function EduPlanLogo({
  size = 'md',
  // 'sm' | 'md' | 'lg'
  variant = 'full',
  // 'full' | 'icon-only' | 'compact'
  subtitle = null,
  // Subtítulo opcional (ex: "Área do Professor")
  onClick = null,
  // Ação de clique / navegação
  className = ''
}) {
  const sizeConfig = {
    sm: {
      box: 'h-8 w-auto',
      mainIcon: 'text-[17px]',
      title: 'text-base',
      badge: 'text-[10px] px-1 py-0.5',
      gap: 'gap-2'
    },
    md: {
      box: 'h-[50px] w-auto',
      mainIcon: 'text-[22px]',
      title: 'text-xl',
      badge: 'text-xs px-1.5 py-0.5',
      gap: 'gap-2.5'
    },
    lg: {
      box: 'h-12 w-auto',
      mainIcon: 'text-[26px]',
      title: 'text-2xl',
      badge: 'text-sm px-2 py-0.5',
      gap: 'gap-3'
    }
  };
  const cfg = sizeConfig[size] || sizeConfig.md;
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    className: `inline-flex items-center ${cfg.gap} select-none group ${onClick ? 'cursor-pointer' : ''} ${className}`
  }, /*#__PURE__*/React.createElement("div", {
    className: "relative flex-shrink-0"
  }, /*#__PURE__*/React.createElement("img", {
    src: "static/app-logo.png",
    alt: "EduPlan AI",
    className: `${cfg.box} object-contain transition-transform duration-150 group-hover:scale-105`
  })), variant !== 'icon-only' && /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col leading-none"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: `${cfg.title} font-extrabold tracking-tight text-foreground transition-colors group-hover:text-primary`
  }, "EduPlan"), /*#__PURE__*/React.createElement("span", {
    className: `font-bold ${cfg.badge} bg-primary text-primary-foreground rounded-md uppercase tracking-wider`
  }, "AI")), subtitle && /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-medium text-muted-foreground mt-1"
  }, subtitle)));
};
