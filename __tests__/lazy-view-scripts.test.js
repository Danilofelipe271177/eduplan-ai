/**
 * PWA fatal guard — VIEW_SCRIPTS nunca aponta para arquivo inexistente.
 *
 * Contexto: useLazyView/useLazyScript injeta <script type="text/babel"> com o
 * src do registry. Se o arquivo não existe, o fetch retorna o fallback HTML
 * (index.html, que contém `import` via /src/main.jsx) e o Babel tenta
 * compilá-lo como script clássico → `Uncaught SyntaxError: Cannot use import
 * statement outside a module` (transformScriptTags.ts) + tela branca no PWA.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function parseViewScripts(src) {
  const m = src.match(/window\.VIEW_SCRIPTS\s*=\s*\{([\s\S]*?)\};/);
  if (!m) throw new Error('window.VIEW_SCRIPTS não encontrado em lazy-loader.js');
  const entries = {};
  const re = /'([^']+)'\s*:\s*(null|'([^']+)')/g;
  let mm;
  while ((mm = re.exec(m[1])) !== null) {
    entries[mm[1]] = mm[3] === undefined ? null : mm[3];
  }
  return entries;
}

function resolveStatic(rel, base) {
  // './static/js/views/X.jsx?v=7.0' é relativo à raiz do app (app/ ou public/).
  const clean = rel.split('?')[0].split('#')[0].replace(/^\.\//, '');
  return path.join(base, clean);
}

describe.each([
  ['app', path.join(ROOT, 'app/static/js/utils/lazy-loader.js'), path.join(ROOT, 'app')],
  ['public', path.join(ROOT, 'public/static/js/utils/lazy-loader.js'), path.join(ROOT, 'public')],
])('lazy-loader.js (%s): VIEW_SCRIPTS resolve para arquivos reais', (_label, loaderFile, base) => {
  const src = fs.readFileSync(loaderFile, 'utf8');
  const entries = parseViewScripts(src);

  test('registry existe e tem entradas', () => {
    expect(Object.keys(entries).length).toBeGreaterThan(0);
  });

  test.each(Object.entries(entries))('%s → %s existe no disco', (view, scriptPath) => {
    if (scriptPath === null) return; // eager — nada a carregar
    const full = resolveStatic(scriptPath, base);
    expect(fs.existsSync(full)).toBe(true);
  });
});
