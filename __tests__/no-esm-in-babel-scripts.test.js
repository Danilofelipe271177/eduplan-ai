/**
 * QA RED — scripts text/babel NUNCA usam ESM.
 *
 * Contexto: app.jsx carregado via <script type="text/babel"> é injetado pelo
 * Babel como script clássico → `import` de nível superior gera SyntaxError e
 * tela branca. Padrão do repo: text/babel usa window.* globals; ESM só via
 * <script type="module"> (ai-bootstrap.js).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// ESM de nível superior — proibido em scripts text/babel.
const ESM_RE = /^\s*(import\s+[\w*{]|import\s*['"]|export\s+(default|const|let|var|function|class|\{))/m;
const ESM_LINE_RE = /^\s*(import\s+[\w*{]|import\s*['"]|export\s+(default|const|let|var|function|class|\{))/;

function getBabelLocalScripts() {
  const html = read('app/static/index.html');
  const tags = html.match(/<script\b[^>]*>/gi) || [];
  const out = [];
  for (const tag of tags) {
    if (!/type\s*=\s*["']text\/babel["']/i.test(tag)) continue;
    if (/type\s*=\s*["']module["']/i.test(tag)) continue;
    const m = tag.match(/src\s*=\s*["']([^"']+)["']/i);
    if (!m) continue;
    const src = m[1].trim();
    if (/^https?:\/\//i.test(src)) continue;
    if (/^\/\//.test(src)) continue;
    if (!src.startsWith('./static/')) continue;
    const noQuery = src.split('?')[0].split('#')[0];
    const rel = noQuery.replace(/^\.\/static\//, '');
    out.push(rel);
  }
  return out;
}

const babelFiles = getBabelLocalScripts();

describe('no-esm-in-babel-scripts (text/babel usa window.* globals, nunca ESM)', () => {
  test('index.html expõe ao menos um script text/babel local', () => {
    expect(babelFiles.length).toBeGreaterThan(0);
    expect(babelFiles).toContain('app.jsx');
  });

  test.each(babelFiles)('%s não contém import/export de nível superior', (rel) => {
    const full = path.join(ROOT, 'app/static', rel);
    expect(fs.existsSync(full)).toBe(true);
    const content = fs.readFileSync(full, 'utf8');
    const m = content.match(ESM_RE);
    if (m !== null) {
      const lines = content.split(/\r?\n/);
      const idx = lines.findIndex((l) => ESM_LINE_RE.test(l));
      const lineNum = idx === -1 ? '?' : idx + 1;
      const lineText = idx === -1 ? m[0] : lines[idx].trim();
      throw new Error(
        `ESM proibido em script text/babel: ${rel}:${lineNum} → "${lineText}" — ` +
          `Babel injeta como script clássico (SyntaxError/tela branca); use window.* globals, ESM só via <script type="module">`
      );
    }
    expect(m).toBeNull();
  });

  test('app.jsx não importa deleted-ids via ESM', () => {
    const src = read('app/static/app.jsx');
    expect(src).not.toContain("from './js/utils/deleted-ids'");
    expect(src).not.toContain('from "./js/utils/deleted-ids"');
  });
});
