"use strict";

// Icon — wrapper único Phosphor (migração 2026-11), API compatível com a antiga.
// Uso: <window.Icon name="explore" size={18} fill={0} className="text-slate-500" />
//
// `name` aceita o nome legado do Material Symbols (traduzido via IconNameMap,
// carregado antes deste arquivo nos entries) ou direto o nome kebab-case do
// Lucide. O span fica SEM filhos: o glyph <i class="ph ph-NOME"> é injetado
// pelo icon-bridge.js, que troca apenas o conteúdo — o nó continua sendo do
// React (sem removeChild). O peso `weight` permanece aceito e ignorado (não
// há strokeWidth em ícone de fonte).
window.Icon = function Icon({
  name,
  size = 18,
  fill = 0,
  weight = 400,
  className = "",
  style = {}
}) {
  const map = typeof window !== "undefined" && window.IconNameMap || {};
  const lucideName = map[name] || name;
  const classes = ["app-icon"];
  if (fill === 1) classes.push("app-icon-fill");
  if (className) classes.push(className);
  return /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: classes.join(" "),
    "data-icon": lucideName,
    style: {
      fontSize: typeof size === "number" ? `${size}px` : size,
      lineHeight: 1,
      userSelect: "none",
      ...style
    }
  });
};
