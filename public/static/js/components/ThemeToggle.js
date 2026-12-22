"use strict";

// Theme toggle — redesenho UI/UX alinhado ao design system EduPlan BNCC
// (vide _design/stitch/toggle-modo-claro-escuro/DESIGN.md)
//
// Problemas corrigidos em relação à versão anterior:
//   1. Forma unificada: track pílula (raio 999px) em ambos os modos.
//   2. Cor sistémica: teal do design system em ambos os modos (sem menta fora da paleta).
//   3. Affordance de toggle: track + thumb móvel; ícone ativo no thumb, ícone inativo no track.
//   4. Estados de interação: hover, focus-visible (anel 2px), active (translateY -1px).
//   5. Tipografia: Plus Jakarta Sans 16px semibold, tracking-tight.
//   6. Acessibilidade: alvo de toque 44x44px, aria-label, aria-checked, prefers-reduced-motion.
//   7. Sem transform/filter em ancestral que prenda position: fixed (ver AGENTS.md).
//   8. Cores controladas exclusivamente por CSS vars (:root/.dark) — sem estilo inline,
//      evitando problemas de re-render do React com window.ThemeToggle.

window.ThemeToggle = function ThemeToggle({
  isDarkMode,
  onToggle,
  showLabel = true
}) {
  const labelText = isDarkMode ? 'Modo Escuro' : 'Modo Claro';
  const ariaLabel = isDarkMode ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro';
  const sunIcon = /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.5",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "5"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "12",
    y1: "1",
    x2: "12",
    y2: "3"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "12",
    y1: "21",
    x2: "12",
    y2: "23"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "4.22",
    y1: "4.22",
    x2: "5.64",
    y2: "5.64"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "18.36",
    y1: "18.36",
    x2: "19.78",
    y2: "19.78"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "1",
    y1: "12",
    x2: "3",
    y2: "12"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "21",
    y1: "12",
    x2: "23",
    y2: "12"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "4.22",
    y1: "19.78",
    x2: "5.64",
    y2: "18.36"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "18.36",
    y1: "5.64",
    x2: "19.78",
    y2: "4.22"
  }));
  const moonIcon = /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.5",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
  }));
  return /*#__PURE__*/React.createElement("div", {
    className: `tt-root ${isDarkMode ? 'tt-active' : ''}`,
    role: "none"
  }, showLabel && /*#__PURE__*/React.createElement("span", {
    className: "tt-label"
  }, labelText), /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "switch",
    "aria-checked": isDarkMode,
    "aria-label": ariaLabel,
    onClick: onToggle,
    className: "tt-control",
    title: ariaLabel
  }, /*#__PURE__*/React.createElement("div", {
    className: "tt-track"
  }), /*#__PURE__*/React.createElement("div", {
    className: "tt-thumb"
  }, isDarkMode ? moonIcon : sunIcon), /*#__PURE__*/React.createElement("svg", {
    className: "tt-icon-inactive",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true"
  }, isDarkMode ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "5"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "12",
    y1: "1",
    x2: "12",
    y2: "3"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "12",
    y1: "21",
    x2: "12",
    y2: "23"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "4.22",
    y1: "4.22",
    x2: "5.64",
    y2: "5.64"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "18.36",
    y1: "18.36",
    x2: "19.78",
    y2: "19.78"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "1",
    y1: "12",
    x2: "3",
    y2: "12"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "21",
    y1: "12",
    x2: "23",
    y2: "12"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "4.22",
    y1: "19.78",
    x2: "5.64",
    y2: "18.36"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "18.36",
    y1: "5.64",
    x2: "19.78",
    y2: "4.22"
  })) : /*#__PURE__*/React.createElement("path", {
    d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
  }))));
};

// CSS injetado uma vez por sessão (fora do componente para evitar re-injeção em cada mount)
const styleId = 'theme-toggle-style';
if (typeof document !== 'undefined' && !document.getElementById(styleId)) {
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    .tt-root {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      width: 100%;
      font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
      cursor: pointer;
      outline: none;
    }
    .tt-label {
      font-size: 16px;
      font-weight: 600;
      color: var(--tt-ink, #134E4A);
      letter-spacing: -0.02em;
      flex-shrink: 0;
      transition: color 150ms ease-out;
    }
    /* Hover do rótulo desliza para o teal primário */
    .tt-root:hover .tt-label {
      color: var(--tt-primary, #0F766E);
    }
    .tt-control {
      position: relative;
      width: 64px;
      height: 28px;
      /* Anula a regra global de acessibilidade button{min-height:2.75rem}
         (styles.css), que esticava o track para 44px e desalinhava o thumb.
         O alvo de toque de 44px continua garantido pelo ::after abaixo. */
      min-height: 0;
      min-width: 0;
      padding: 0;
      flex-shrink: 0;
      border-radius: 999px;
      background: transparent;
    }
    /* Alvo de toque 44px: área de clique expandida (64x44) sem mudar o visual (64x28) */
    .tt-control::after {
      content: '';
      position: absolute;
      inset: -8px 0;
    }
    /* Foco de teclado: anel 2px teal com offset 2px, na pílula (não na raiz) */
    .tt-control:focus-visible {
      outline: none;
      box-shadow: 0 0 0 2px var(--tt-canvas, #FFFFFF), 0 0 0 4px var(--tt-primary, #0F766E);
    }
    .tt-track {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      background-color: var(--tt-track-bg, #E8F1F4);
      border: 1px solid var(--tt-track-border, #C5D2D0);
      border-radius: 999px;
      transition: background-color 150ms ease-out, border-color 150ms ease-out;
      box-sizing: border-box;
    }
    .tt-thumb {
      position: absolute;
      top: 50%;
      left: 2px;
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--tt-surface, #FFFFFF);
      border-radius: 999px;
      box-shadow: var(--tt-thumb-shadow, 0 2px 6px rgba(19, 78, 74, 0.10));
      transform: translateY(-50%);
      transition: transform 150ms ease-out, box-shadow 150ms ease-out;
      pointer-events: none;
    }
    .tt-thumb svg {
      width: 16px;
      height: 16px;
      color: var(--tt-primary, #0F766E);
    }
    /* Estado ativo (modo escuro) — thumb se move para a direita */
    .tt-active .tt-thumb {
      transform: translate(36px, -50%);
      box-shadow: var(--tt-thumb-shadow-active, 0 4px 8px rgba(19, 78, 74, 0.20));
    }
    /* Ícone inativo (fora do thumb): 14px muted, meio transparente, no lado oposto ao thumb.
       Sem transição de right/left — a troca de lado acontece entre ícones diferentes. */
    .tt-icon-inactive {
      position: absolute;
      top: 50%;
      right: 7px;
      transform: translateY(-50%);
      width: 14px;
      height: 14px;
      color: var(--tt-muted, #475569);
      opacity: 0.5;
      pointer-events: none;
      transition: opacity 150ms ease-out;
    }
    .tt-active .tt-icon-inactive {
      right: auto;
      left: 7px;
    }
    /* Hover */
    .tt-control:hover .tt-thumb {
      box-shadow: var(--tt-thumb-shadow-hover, 0 4px 10px rgba(19, 78, 74, 0.10));
    }
    /* Active (press) */
    .tt-control:active .tt-thumb {
      transform: translateY(calc(-50% - 1px));
    }
    .tt-active.tt-control:active .tt-thumb {
      transform: translate(36px, calc(-50% - 1px));
    }
    /* prefers-reduced-motion */
    @media (prefers-reduced-motion: reduce) {
      .tt-track,
      .tt-thumb,
      .tt-icon-inactive,
      .tt-label {
        transition: none !important;
      }
    }
  `;
  document.head.appendChild(style);

  // Tokens CSS por tema (:root = claro, .dark = escuro)
  const rootStyleId = 'theme-toggle-tokens';
  if (typeof document !== 'undefined' && !document.getElementById(rootStyleId)) {
    const rootStyle = document.createElement('style');
    rootStyle.id = rootStyleId;
    rootStyle.textContent = `
      :root {
        --tt-canvas: #FFFFFF;
        --tt-surface: #FFFFFF;
        --tt-ink: #134E4A;
        --tt-muted: #475569;
        --tt-primary: #0F766E;
        --tt-soft: #064E3B;
        --tt-hairline: #C5D2D0;
        --tt-wash: #E8F1F4;
        --tt-shadow: rgba(19, 78, 74, 0.10);
        --tt-track-bg: #E8F1F4;
        --tt-track-border: #C5D2D0;
        --tt-thumb-shadow: 0 2px 6px rgba(19, 78, 74, 0.10);
        --tt-thumb-shadow-active: 0 4px 8px rgba(19, 78, 74, 0.20);
        --tt-thumb-shadow-hover: 0 4px 10px rgba(19, 78, 74, 0.10);
      }
      .dark {
        --tt-canvas: #0B1614;
        --tt-surface: #12211E;
        --tt-ink: #D9EEEA;
        --tt-muted: #9DB8B3;
        --tt-primary: #5EEAD4;
        --tt-soft: #064E3B;
        --tt-hairline: #2A3F3B;
        --tt-wash: #162623;
        --tt-shadow: rgba(19, 78, 74, 0.20);
        --tt-track-bg: #064E3B;
        --tt-track-border: #2A3F3B;
        --tt-thumb-shadow: 0 4px 8px rgba(19, 78, 74, 0.20);
        --tt-thumb-shadow-active: 0 6px 12px rgba(19, 78, 74, 0.30);
        --tt-thumb-shadow-hover: 0 6px 12px rgba(19, 78, 74, 0.25);
      }
    `;
    document.head.appendChild(rootStyle);
  }
}
