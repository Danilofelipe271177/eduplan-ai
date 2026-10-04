/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./app/static/js/**/*.{js,jsx,ts,tsx}",
    "./index.html"
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        /* EduPlan BNCC Core Palette */
        primary: {
          DEFAULT: '#004ac6',
          50: '#eff4ff',
          100: '#dbe1ff',
          200: '#b4c5ff',
          300: '#849fff',
          400: '#5378f8',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e3a8a',
          800: '#1e2d5f',
          900: '#17244c',
          container: '#2563eb',
          'on-container': '#eeefff',
        },
        secondary: {
          DEFAULT: '#6b38d4',
          50: '#f5f3ff',
          100: '#e9ddff',
          200: '#d0bcff',
          300: '#b49bfe',
          400: '#9678fa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          container: '#8455ef',
          'on-container': '#fffbff',
        },
        tertiary: {
          DEFAULT: '#006242',
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          container: '#007d55',
          'on-container': '#bdffdb',
        },
        /* Surface & Container Tokens (Material 3) */
        surface: '#f8f9ff',
        'surface-dim': '#cbdbf5',
        'surface-bright': '#f8f9ff',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#eff4ff',
        'surface-container': '#e5eeff',
        'surface-container-high': '#dce9ff',
        'surface-container-highest': '#d3e4fe',
        'surface-variant': '#d3e4fe',
        'on-surface': '#0b1c30',
        'on-surface-variant': '#434655',
        'on-background': '#0b1c30',
        outline: '#737686',
        'outline-variant': '#c3c6d7',
        background: '#f8f9ff',
        'surface-tint': '#0053db',

        /* Filter Modernization Color Tokens */
        search: {
          bg: 'var(--search-bg)',
          border: 'var(--search-border)',
          'border-focus': 'var(--search-border-focus)',
        },
        'filter-chip': {
          'selected-bg': 'var(--filter-chip-selected-bg)',
          'selected-text': 'var(--filter-chip-selected-text)',
          'hover-bg': 'var(--filter-chip-hover-bg)',
        },
        'active-filter-chip': {
          bg: 'var(--active-filter-chip-bg)',
          text: 'var(--active-filter-chip-text)',
        },

        /* Error & Destructive */
        error: '#ba1a1a',
        'error-container': '#ffdad6',
        'on-error': '#ffffff',
        'on-error-container': '#93000a',

        /* Inverse */
        'inverse-surface': '#213145',
        'inverse-on-surface': '#eaf1ff',
        'inverse-primary': '#b4c5ff',

        /* Fixed variants */
        'primary-fixed': '#dbe1ff',
        'primary-fixed-dim': '#b4c5ff',
        'on-primary-fixed': '#00174b',
        'on-primary-fixed-variant': '#003ea8',
        'secondary-fixed': '#e9ddff',
        'secondary-fixed-dim': '#d0bcff',
        'on-secondary-fixed': '#23005c',
        'on-secondary-fixed-variant': '#5516be',
        'tertiary-fixed': '#6ffbbe',
        'tertiary-fixed-dim': '#4edea3',
        'on-tertiary-fixed': '#002113',
        'on-tertiary-fixed-variant': '#005236',
      },
      fontFamily: {
        display: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        'filter-section': ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        'filter-chip': ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        preset: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'search-input': ['1rem', { lineHeight: '1.5rem', letterSpacing: '0' }],
        'filter-section-label': ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.02em', fontWeight: '600', textTransform: 'uppercase' }],
        'filter-chip-label': ['0.75rem', { lineHeight: '1rem', letterSpacing: '0', fontWeight: '500' }],
        'preset-name': ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0', fontWeight: '500' }],
      },
      borderRadius: {
        'filter-chip': '9999px',
        'search-input': '1.5rem',
        'sidebar': '1rem',
      },
      spacing: {
        'sidebar': '17.5rem',
        'sidebar-collapsed': '3.5rem',
        'search-height': '3.5rem',
        'filter-chip': '2rem',
        'filter-chip-sm': '1.75rem',
        'accordion-header': '2.5rem',
      },
      height: {
        'sidebar': '17.5rem',
        'sidebar-collapsed': '3.5rem',
        'search': '3.5rem',
        'filter-chip': '2rem',
        'filter-chip-sm': '1.75rem',
        'accordion-header': '2.5rem',
      },
      width: {
        'sidebar': '17.5rem',
        'sidebar-collapsed': '3.5rem',
      },
      boxShadow: {
        'sidebar': '0px 4px 6px -1px rgba(15, 23, 42, 0.07), 0px 2px 4px -2px rgba(15, 23, 42, 0.05)',
        'search-dropdown': '0px 10px 15px -3px rgba(15, 23, 42, 0.08), 0px 4px 6px -4px rgba(15, 23, 42, 0.04)',
        'preset-modal': '0px 20px 25px -5px rgba(15, 23, 42, 0.1), 0px 8px 10px -6px rgba(15, 23, 42, 0.06)',
      },
      animation: {
        'slide-in': 'slideIn 0.2s ease-out',
        'slide-out': 'slideOut 0.2s ease-in',
        'fade-in': 'fadeIn 0.15s ease-out',
        'fade-out': 'fadeOut 0.15s ease-in',
        'shimmer': 'shimmer 1.4s ease-in-out infinite',
      },
      keyframes: {
        slideIn: {
          '0%': { transform: 'translateX(-100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        slideOut: {
          '0%': { transform: 'translateX(0)', opacity: '1' },
          '100%': { transform: 'translateX(-100%)', opacity: '0' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeOut: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
    },
  },
  plugins: [],
}