/** @type {import('tailwindcss').Config} */
// TEMA MERGED: extend atual (filtros, sidebar, animações) + chaves do config
// inline do CDN era (fontSize label-*/body-*/display-*, fontFamily completo,
// boxShadow xs/card/pop) — migração Tailwind CDN -> compilado (v3).
// Regenerar: npx tailwindcss -c tailwind.config.js -i src/index.css -o app/static/css/tailwind.css --minify
module.exports = {
  "content": [
    "./public/index.html",
    "./app/static/index.html",
    "./index.html",
    "./src/**/*.{js,jsx}",
    "./app/static/*.jsx",
    "./app/static/js/**/*.{js,jsx}",
    "./public/static/js/**/*.{js,jsx}"
  ],
  "darkMode": "class",
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/container-queries'),
  ],
  "theme": {
    "extend": {
      "colors": {
        "background": "rgb(var(--rgb-background) / <alpha-value>)",
        "foreground": "rgb(var(--rgb-foreground) / <alpha-value>)",
        "card": {
          "DEFAULT": "rgb(var(--rgb-card) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-card-foreground) / <alpha-value>)"
        },
        "popover": {
          "DEFAULT": "rgb(var(--rgb-popover) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-popover-foreground) / <alpha-value>)"
        },
        "primary": {
          "DEFAULT": "rgb(var(--rgb-primary) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-primary-foreground) / <alpha-value>)",
          "container": "rgb(var(--rgb-primary-container) / <alpha-value>)",
          "fixed": "rgb(var(--rgb-primary-fixed) / <alpha-value>)",
          "fixed-dim": "rgb(var(--rgb-primary-fixed-dim) / <alpha-value>)"
        },
        "on-primary": "rgb(var(--rgb-on-primary) / <alpha-value>)",
        "on-primary-container": "rgb(var(--rgb-on-primary-container) / <alpha-value>)",
        "on-primary-fixed": "rgb(var(--rgb-on-primary-fixed) / <alpha-value>)",
        "on-primary-fixed-variant": "rgb(var(--rgb-on-primary-fixed-variant) / <alpha-value>)",
        "secondary": {
          "DEFAULT": "rgb(var(--rgb-secondary) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-secondary-foreground) / <alpha-value>)",
          "container": "rgb(var(--rgb-secondary-container) / <alpha-value>)",
          "fixed": "rgb(var(--rgb-secondary-fixed) / <alpha-value>)",
          "fixed-dim": "rgb(var(--rgb-secondary-fixed-dim) / <alpha-value>)"
        },
        "on-secondary": "rgb(var(--rgb-on-secondary) / <alpha-value>)",
        "on-secondary-container": "rgb(var(--rgb-on-secondary-container) / <alpha-value>)",
        "on-secondary-fixed": "rgb(var(--rgb-on-secondary-fixed) / <alpha-value>)",
        "on-secondary-fixed-variant": "rgb(var(--rgb-on-secondary-fixed-variant) / <alpha-value>)",
        "tertiary": {
          "DEFAULT": "rgb(var(--rgb-tertiary) / <alpha-value>)",
          "container": "rgb(var(--rgb-tertiary-container) / <alpha-value>)",
          "fixed": "rgb(var(--rgb-tertiary-fixed) / <alpha-value>)",
          "fixed-dim": "rgb(var(--rgb-tertiary-fixed-dim) / <alpha-value>)"
        },
        "on-tertiary": "rgb(var(--rgb-on-tertiary) / <alpha-value>)",
        "on-tertiary-container": "rgb(var(--rgb-on-tertiary-container) / <alpha-value>)",
        "on-tertiary-fixed": "rgb(var(--rgb-on-tertiary-fixed) / <alpha-value>)",
        "on-tertiary-fixed-variant": "rgb(var(--rgb-on-tertiary-fixed-variant) / <alpha-value>)",
        "muted": {
          "DEFAULT": "rgb(var(--rgb-muted) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-muted-foreground) / <alpha-value>)"
        },
        "accent": {
          "DEFAULT": "rgb(var(--rgb-accent) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-accent-foreground) / <alpha-value>)"
        },
        "destructive": {
          "DEFAULT": "rgb(var(--rgb-destructive) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-destructive-foreground) / <alpha-value>)"
        },
        "border": "rgb(var(--rgb-border) / <alpha-value>)",
        "input": "rgb(var(--rgb-input) / <alpha-value>)",
        "ring": "rgb(var(--rgb-ring) / <alpha-value>)",
        "chart": {
          "1": "rgb(var(--rgb-primary) / <alpha-value>)",
          "2": "rgb(var(--rgb-tertiary) / <alpha-value>)",
          "3": "rgb(var(--rgb-secondary) / <alpha-value>)",
          "4": "rgb(var(--rgb-primary-container) / <alpha-value>)",
          "5": "rgb(var(--rgb-error) / <alpha-value>)"
        },
        "sidebar": {
          "DEFAULT": "rgb(var(--rgb-sidebar) / <alpha-value>)",
          "foreground": "rgb(var(--rgb-foreground) / <alpha-value>)",
          "primary": "rgb(var(--rgb-primary) / <alpha-value>)",
          "accent": "rgb(var(--rgb-accent) / <alpha-value>)",
          "border": "rgb(var(--rgb-border) / <alpha-value>)",
          "ring": "rgb(var(--rgb-ring) / <alpha-value>)"
        },
        "surface": {
          "DEFAULT": "rgb(var(--rgb-surface) / <alpha-value>)",
          "variant": "rgb(var(--rgb-surface-variant) / <alpha-value>)",
          "dim": "rgb(var(--rgb-surface-dim) / <alpha-value>)",
          "bright": "rgb(var(--rgb-surface-bright) / <alpha-value>)",
          "tint": "rgb(var(--rgb-surface-tint) / <alpha-value>)",
          "container-lowest": "rgb(var(--rgb-surface-container-lowest) / <alpha-value>)",
          "container-low": "rgb(var(--rgb-surface-container-low) / <alpha-value>)",
          "container": "rgb(var(--rgb-surface-container) / <alpha-value>)",
          "container-high": "rgb(var(--rgb-surface-container-high) / <alpha-value>)",
          "container-highest": "rgb(var(--rgb-surface-container-highest) / <alpha-value>)"
        },
        "on-surface": "rgb(var(--rgb-on-surface) / <alpha-value>)",
        "on-surface-variant": "rgb(var(--rgb-on-surface-variant) / <alpha-value>)",
        "on-background": "rgb(var(--rgb-on-background) / <alpha-value>)",
        "outline": {
          "DEFAULT": "rgb(var(--rgb-outline) / <alpha-value>)",
          "variant": "rgb(var(--rgb-outline-variant) / <alpha-value>)"
        },
        "outline-variant": "rgb(var(--rgb-outline-variant) / <alpha-value>)",
        "inverse-surface": "rgb(var(--rgb-inverse-surface) / <alpha-value>)",
        "inverse-on-surface": "rgb(var(--rgb-inverse-on-surface) / <alpha-value>)",
        "inverse-primary": "rgb(var(--rgb-inverse-primary) / <alpha-value>)",
        "error": {
          "DEFAULT": "rgb(var(--rgb-error) / <alpha-value>)",
          "container": "rgb(var(--rgb-error-container) / <alpha-value>)"
        },
        "on-error": "rgb(var(--rgb-on-error) / <alpha-value>)",
        "on-error-container": "rgb(var(--rgb-on-error-container) / <alpha-value>)",
        "search": {
          "bg": "var(--search-bg)",
          "border": "var(--search-border)",
          "border-focus": "var(--search-border-focus)"
        },
        "filter-chip": {
          "selected-bg": "var(--filter-chip-selected-bg)",
          "selected-text": "var(--filter-chip-selected-text)",
          "hover-bg": "var(--filter-chip-hover-bg)"
        },
        "active-filter-chip": {
          "bg": "var(--active-filter-chip-bg)",
          "text": "var(--active-filter-chip-text)"
        },
        "card-foreground": "rgb(var(--rgb-card-foreground) / <alpha-value>)",
        "popover-foreground": "rgb(var(--rgb-popover-foreground) / <alpha-value>)",
        "primary-foreground": "rgb(var(--rgb-primary-foreground) / <alpha-value>)",
        "primary-container": "rgb(var(--rgb-primary-container) / <alpha-value>)",
        "primary-fixed": "rgb(var(--rgb-primary-fixed) / <alpha-value>)",
        "primary-fixed-dim": "rgb(var(--rgb-primary-fixed-dim) / <alpha-value>)",
        "secondary-foreground": "rgb(var(--rgb-secondary-foreground) / <alpha-value>)",
        "secondary-container": "rgb(var(--rgb-secondary-container) / <alpha-value>)",
        "secondary-fixed": "rgb(var(--rgb-secondary-fixed) / <alpha-value>)",
        "secondary-fixed-dim": "rgb(var(--rgb-secondary-fixed-dim) / <alpha-value>)",
        "tertiary-container": "rgb(var(--rgb-tertiary-container) / <alpha-value>)",
        "tertiary-fixed": "rgb(var(--rgb-tertiary-fixed) / <alpha-value>)",
        "tertiary-fixed-dim": "rgb(var(--rgb-tertiary-fixed-dim) / <alpha-value>)",
        "muted-foreground": "rgb(var(--rgb-muted-foreground) / <alpha-value>)",
        "accent-foreground": "rgb(var(--rgb-accent-foreground) / <alpha-value>)",
        "destructive-foreground": "rgb(var(--rgb-destructive-foreground) / <alpha-value>)",
        "chart-1": "rgb(var(--rgb-primary) / <alpha-value>)",
        "chart-2": "rgb(var(--rgb-tertiary) / <alpha-value>)",
        "chart-3": "rgb(var(--rgb-secondary) / <alpha-value>)",
        "chart-4": "rgb(var(--rgb-primary-container) / <alpha-value>)",
        "chart-5": "rgb(var(--rgb-error) / <alpha-value>)",
        "sidebar-foreground": "rgb(var(--rgb-foreground) / <alpha-value>)",
        "sidebar-primary": "rgb(var(--rgb-primary) / <alpha-value>)",
        "sidebar-accent": "rgb(var(--rgb-accent) / <alpha-value>)",
        "sidebar-border": "rgb(var(--rgb-border) / <alpha-value>)",
        "sidebar-ring": "rgb(var(--rgb-ring) / <alpha-value>)",
        "surface-variant": "rgb(var(--rgb-surface-variant) / <alpha-value>)",
        "surface-dim": "rgb(var(--rgb-surface-dim) / <alpha-value>)",
        "surface-bright": "rgb(var(--rgb-surface-bright) / <alpha-value>)",
        "surface-tint": "rgb(var(--rgb-surface-tint) / <alpha-value>)",
        "surface-container-lowest": "rgb(var(--rgb-surface-container-lowest) / <alpha-value>)",
        "surface-container-low": "rgb(var(--rgb-surface-container-low) / <alpha-value>)",
        "surface-container": "rgb(var(--rgb-surface-container) / <alpha-value>)",
        "surface-container-high": "rgb(var(--rgb-surface-container-high) / <alpha-value>)",
        "surface-container-highest": "rgb(var(--rgb-surface-container-highest) / <alpha-value>)",
        "error-container": "rgb(var(--rgb-error-container) / <alpha-value>)"
      },
      "fontFamily": {
        "display": [
          "Plus Jakarta Sans",
          "system-ui",
          "sans-serif"
        ],
        "body": [
          "Inter",
          "system-ui",
          "sans-serif"
        ],
        "mono": [
          "JetBrains Mono",
          "monospace"
        ],
        "filter-section": [
          "Plus Jakarta Sans",
          "system-ui",
          "sans-serif"
        ],
        "filter-chip": [
          "Plus Jakarta Sans",
          "system-ui",
          "sans-serif"
        ],
        "preset": [
          "Plus Jakarta Sans",
          "system-ui",
          "sans-serif"
        ],
        "sans": [
          "Plus Jakarta Sans",
          "system-ui",
          "sans-serif"
        ],
        "display-lg": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "display-mobile": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "headline-lg": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "headline-lg-mobile": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "headline-md": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "headline-sm": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "title-md": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "label-md": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "label-sm": [
          "Plus Jakarta Sans",
          "sans-serif"
        ],
        "body-lg": [
          "Inter",
          "sans-serif"
        ],
        "body-md": [
          "Inter",
          "sans-serif"
        ],
        "body-sm": [
          "Inter",
          "sans-serif"
        ],
        "code-bncc": [
          "Inter",
          "sans-serif"
        ]
      },
      "fontSize": {
        "search-input": [
          "1rem",
          {
            "lineHeight": "1.5rem",
            "letterSpacing": "0"
          }
        ],
        "filter-section-label": [
          "0.75rem",
          {
            "lineHeight": "1rem",
            "letterSpacing": "0.02em",
            "fontWeight": "600",
            "textTransform": "uppercase"
          }
        ],
        "filter-chip-label": [
          "0.75rem",
          {
            "lineHeight": "1rem",
            "letterSpacing": "0",
            "fontWeight": "500"
          }
        ],
        "preset-name": [
          "0.875rem",
          {
            "lineHeight": "1.25rem",
            "letterSpacing": "0",
            "fontWeight": "500"
          }
        ],
        "caption": [
          "11px",
          {
            "lineHeight": "16px",
            "fontWeight": "600"
          }
        ],
        "body": [
          "14px",
          {
            "lineHeight": "20px",
            "fontWeight": "400"
          }
        ],
        "head": [
          "24px",
          {
            "lineHeight": "32px",
            "fontWeight": "700"
          }
        ],
        "display-lg": [
          "46px",
          {
            "lineHeight": "52px",
            "fontWeight": "700"
          }
        ],
        "display": [
          "3rem",
          {
            "lineHeight": "3.5rem",
            "letterSpacing": "-0.03em",
            "fontWeight": "700"
          }
        ],
        "display-mobile": [
          "2rem",
          {
            "lineHeight": "2.5rem",
            "letterSpacing": "-0.02em",
            "fontWeight": "700"
          }
        ],
        "headline-lg": [
          "2rem",
          {
            "lineHeight": "2.5rem",
            "letterSpacing": "-0.025em",
            "fontWeight": "700"
          }
        ],
        "headline-lg-mobile": [
          "1.5rem",
          {
            "lineHeight": "2rem",
            "letterSpacing": "-0.02em",
            "fontWeight": "600"
          }
        ],
        "headline-md": [
          "1.5rem",
          {
            "lineHeight": "2rem",
            "letterSpacing": "-0.02em",
            "fontWeight": "600"
          }
        ],
        "headline-sm": [
          "1.25rem",
          {
            "lineHeight": "1.75rem",
            "letterSpacing": "-0.015em",
            "fontWeight": "600"
          }
        ],
        "title-md": [
          "1rem",
          {
            "lineHeight": "1.5rem",
            "letterSpacing": "-0.01em",
            "fontWeight": "600"
          }
        ],
        "body-lg": [
          "1.125rem",
          {
            "lineHeight": "1.75rem",
            "letterSpacing": "0",
            "fontWeight": "400"
          }
        ],
        "body-md": [
          "0.875rem",
          {
            "lineHeight": "1.375rem",
            "letterSpacing": "0",
            "fontWeight": "400"
          }
        ],
        "body-sm": [
          "0.75rem",
          {
            "lineHeight": "1.125rem",
            "letterSpacing": "0.01em",
            "fontWeight": "400"
          }
        ],
        "label-md": [
          "0.875rem",
          {
            "lineHeight": "1.25rem",
            "letterSpacing": "0.01em",
            "fontWeight": "600"
          }
        ],
        "label-sm": [
          "0.75rem",
          {
            "lineHeight": "1rem",
            "letterSpacing": "0.02em",
            "fontWeight": "600"
          }
        ],
        "code-bncc": [
          "0.75rem",
          {
            "lineHeight": "1rem",
            "letterSpacing": "0.05em",
            "fontWeight": "700"
          }
        ]
      },
      "borderRadius": {
        "DEFAULT": "0.25rem",
        "lg": "0.5rem",
        "xl": "0.75rem",
        "2xl": "1rem",
        "filter-chip": "9999px",
        "search-input": "1.5rem",
        "sidebar": "1rem",
        "full": "9999px"
      },
      "spacing": {
        "sidebar": "17.5rem",
        "sidebar-collapsed": "3.5rem",
        "search-height": "3.5rem",
        "filter-chip": "2rem",
        "filter-chip-sm": "1.75rem",
        "accordion-header": "2.5rem",
        "container-max": "1280px",
        "xl": "64px",
        "lg": "40px",
        "xs": "4px",
        "sm": "12px",
        "base": "8px",
        "gutter": "24px",
        "md": "24px",
        "space-xs": "0.25rem",
        "space-sm": "0.5rem",
        "space-md": "1rem",
        "space-lg": "1.5rem",
        "space-xl": "2rem"
      },
      "height": {
        "sidebar": "17.5rem",
        "sidebar-collapsed": "3.5rem",
        "search": "3.5rem",
        "filter-chip": "2rem",
        "filter-chip-sm": "1.75rem",
        "accordion-header": "2.5rem"
      },
      "width": {
        "sidebar": "17.5rem",
        "sidebar-collapsed": "3.5rem"
      },
      "boxShadow": {
        "sidebar": "0px 4px 6px -1px rgba(15, 23, 42, 0.07), 0px 2px 4px -2px rgba(15, 23, 42, 0.05)",
        "search-dropdown": "0px 10px 15px -3px rgba(15, 23, 42, 0.08), 0px 4px 6px -4px rgba(15, 23, 42, 0.04)",
        "preset-modal": "0px 20px 25px -5px rgba(15, 23, 42, 0.1), 0px 8px 10px -6px rgba(15, 23, 42, 0.06)",
        "xs": "0 1px 2px rgba(11, 28, 48, 0.05)",
        "card": "0 1px 2px rgba(11, 28, 48, 0.05)",
        "pop": "0 4px 16px rgba(11, 28, 48, 0.12)"
      },
      "animation": {
        "slide-in": "slideIn 0.2s ease-out",
        "slide-out": "slideOut 0.2s ease-in",
        "fade-in": "fadeIn 0.15s ease-out",
        "fade-out": "fadeOut 0.15s ease-in",
        "shimmer": "shimmer 1.4s ease-in-out infinite"
      },
      "keyframes": {
        "slideIn": {
          "0%": {
            "transform": "translateX(-100%)",
            "opacity": "0"
          },
          "100%": {
            "transform": "translateX(0)",
            "opacity": "1"
          }
        },
        "slideOut": {
          "0%": {
            "transform": "translateX(0)",
            "opacity": "1"
          },
          "100%": {
            "transform": "translateX(-100%)",
            "opacity": "0"
          }
        },
        "fadeIn": {
          "0%": {
            "opacity": "0"
          },
          "100%": {
            "opacity": "1"
          }
        },
        "fadeOut": {
          "0%": {
            "opacity": "1"
          },
          "100%": {
            "opacity": "0"
          }
        },
        "shimmer": {
          "0%": {
            "transform": "translateX(-100%)"
          },
          "100%": {
            "transform": "translateX(100%)"
          }
        }
      }
    }
  }
};
