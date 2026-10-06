/**
 * Task 2 — tokens quebrados + cores destrutivas.
 *
 * - cria --primary-container / --on-primary-container / --surface-container-low
 *   em :root e .dark (hex, com contraste AA ≥ 4.5:1 verificado no teste);
 * - nenhuma cópia editada usa mais #f4245e / #e0245e (hoje é --destructive).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const publicCss = read('public/static/styles.css');
const appCss = read('app/static/styles.css');

function firstDarkBlock(css) {
  const start = css.indexOf('.dark {');
  if (start === -1) return '';
  const end = css.indexOf('\n}', start);
  return css.slice(start, end === -1 ? css.length : end);
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function channel(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const ROOT_TOKENS = {
  '--primary-container': '#ccfbf1',
  '--on-primary-container': '#0b3b33',
  '--surface-container-low': '#ebf6f4',
};

const DARK_TOKENS = {
  '--primary-container': '#134e4a',
  '--on-primary-container': '#d9eeea',
  '--surface-container-low': '#0e1e18',
};

describe('styles.css — aliases hex dos tokens usados como var(--…) (Task 2)', () => {
  test('cópias public/ e app/ permanecem byte-idênticas', () => {
    expect(publicCss).toBe(appCss);
  });

  test(':root define os 3 aliases', () => {
    const rootBlock = publicCss.slice(0, publicCss.indexOf('.dark'));
    Object.entries(ROOT_TOKENS).forEach(([token, value]) => {
      expect(rootBlock).toContain(`${token}: ${value};`);
    });
  });

  test('.dark define os 3 aliases', () => {
    const darkBlock = firstDarkBlock(publicCss);
    Object.entries(DARK_TOKENS).forEach(([token, value]) => {
      expect(darkBlock).toContain(`${token}: ${value};`);
    });
  });

  test('contraste AA (≥ 4.5:1) light: texto sobre container', () => {
    expect(contrast(ROOT_TOKENS['--on-primary-container'], ROOT_TOKENS['--primary-container'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#134e4a', ROOT_TOKENS['--surface-container-low'])).toBeGreaterThanOrEqual(4.5);
  });

  test('contraste AA (≥ 4.5:1) dark: texto sobre container', () => {
    expect(contrast(DARK_TOKENS['--on-primary-container'], DARK_TOKENS['--primary-container'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(DARK_TOKENS['--on-primary-container'], DARK_TOKENS['--surface-container-low'])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('cores destrutivas — #f4245e/#e0245e fora, token --destructive (Task 2)', () => {
  const files = [
    'SavedPlans.jsx',
    'app/static/js/views/SavedPlans.jsx',
    'public/static/js/views/SavedPlans.jsx',
    'app/static/js/components/filters/FilterSidebar.jsx',
    'app/static/js/components/filters/SavedFilterPresets.jsx',
  ];

  test('nenhuma cópia editada usa mais os hexes destrutivos legados', () => {
    files.forEach((file) => {
      const src = read(file);
      expect(src).not.toContain('#f4245e');
      expect(src).not.toContain('#e0245e');
      expect(src.toLowerCase()).not.toContain('#f4245e');
    });
  });

  test('áreas destrutivas usam a classe destructive do Tailwind', () => {
    const savedPlans = read('SavedPlans.jsx');
    expect(savedPlans).toContain('hover:bg-destructive/10');
    expect(savedPlans).toContain('bg-destructive/10');
    expect(savedPlans).toContain('hover:bg-destructive/15');
  });
});
