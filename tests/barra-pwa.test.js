// Barra do app instalado (PWA): theme-color e manifest no azul da marca.
// Regressão: meta theme-color verde (#0f766e) pintava a barra de título
// do app instalado fora do design system, mesmo com manifest azul.
const fs = require('fs');
const path = require('path');

const AZUL = '#0866ff'; // --brand-primary

function ler(rel) {
  return fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
}

test('meta theme-color é o azul da marca', () => {
  const html = ler('app/static/index.html');
  const m = html.match(/<meta name="theme-color" content="([^"]+)">/);
  expect(m).not.toBeNull();
  expect(m[1].toLowerCase()).toBe(AZUL);
});

test('manifest theme_color é o azul da marca', () => {
  const manifest = JSON.parse(ler('app/static/manifest.json'));
  expect(manifest.theme_color.toLowerCase()).toBe(AZUL);
});

test('avisos de nova versão e offline sem o verde antigo', () => {
  expect(ler('app/static/index.html')).not.toContain('#0f766e');
  expect(ler('app/static/sw.js')).not.toContain('#0f766e');
});
