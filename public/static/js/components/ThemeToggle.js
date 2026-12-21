"use strict";

// Theme toggle — switch compacto estilo Twitter/X
window.ThemeToggle = function ThemeToggle({
  isDarkMode,
  onToggle,
  showLabel = true
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between w-full px-3 py-2 text-foreground rounded-full text-sm hover:bg-muted transition-colors select-none"
  }, showLabel && /*#__PURE__*/React.createElement("span", {
    className: "flex items-center gap-2 font-medium"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px] text-muted-foreground"
  }, isDarkMode ? 'dark_mode' : 'light_mode'), /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-semibold"
  }, isDarkMode ? 'Modo Escuro' : 'Modo Claro')), /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "switch",
    "aria-checked": isDarkMode,
    onClick: onToggle,
    className: `relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${isDarkMode ? 'bg-primary' : 'bg-border'}`,
    title: isDarkMode ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'
  }, /*#__PURE__*/React.createElement("span", {
    className: `pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 mt-0.5 ${isDarkMode ? 'translate-x-5' : 'translate-x-0.5'}`
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `material-symbols-outlined text-[12px] flex items-center justify-center h-full ${isDarkMode ? 'text-[#1c9cf0]' : 'text-muted-foreground'}`
  }, isDarkMode ? 'bedtime' : 'wb_sunny'))));
};
