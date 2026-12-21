"use strict";

// Icon — wrapper único Material Symbols (Fase 1 Quick Win)
// Uso: <window.Icon name="explore" size={18} fill={0} className="text-slate-500" />
window.Icon = function Icon({
  name,
  size = 18,
  fill = 0,
  weight = 400,
  className = "",
  style = {}
}) {
  const fillClass = fill === 1 ? "material-symbols-fill" : "material-symbols-outlined";
  return /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: `${fillClass} ${className}`,
    style: {
      fontSize: typeof size === "number" ? `${size}px` : size,
      fontVariationSettings: `'FILL' ${fill}, 'wght' ${weight}, 'GRAD' 0, 'opsz' 24`,
      lineHeight: 1,
      userSelect: "none",
      ...style
    }
  }, name);
};
