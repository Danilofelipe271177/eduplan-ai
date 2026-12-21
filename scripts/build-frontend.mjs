// Build do frontend (EDU-12/13/14) — multiplataforma, sem xcopy.
//
// Fonte única: app/static/. Gera public/ (deploy Vercel) com:
//  - JSX pré-compilado com Babel (preset-react classic): o navegador não
//    baixa mais @babel/standalone nem compila nada — CSP sem unsafe-eval.
//  - React/ReactDOM locais (vendor/), sem CDN.
//  - sw.js com pré-cache gerado da lista real de assets + versão por hash.
//
// Uso: npm run build:frontend   (rode após editar qualquer arquivo em
// app/static; public/ é gerado — não edite à mão).
import { transformSync } from '@babel/core';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(root, 'app', 'static');
const OUT = path.join(root, 'public');
const OUT_STATIC = path.join(OUT, 'static');

const precache = ['./', './index.html', './manifest.json', './offline.html'];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

function copyWithDirs(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// Limpa a saída gerada (preserva public/assets de builds Vite antigos).
fs.rmSync(OUT_STATIC, { recursive: true, force: true });
fs.mkdirSync(OUT_STATIC, { recursive: true });

let compiled = 0;
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file);
  if (rel === 'index.html' || rel === 'sw.js' || rel.endsWith('.stories.jsx')) continue;
  if (rel.endsWith('.jsx')) {
    const { code } = transformSync(fs.readFileSync(file, 'utf8'), {
      presets: [['@babel/preset-react', { runtime: 'classic' }]],
      filename: rel,
      compact: false,
    });
    const outRel = rel.replace(/\.jsx$/, '.js');
    const dest = path.join(OUT_STATIC, outRel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, code + '\n');
    precache.push('./static/' + outRel.split(path.sep).join('/'));
    compiled += 1;
  } else if (rel.endsWith('.js')) {
    // Referências dinâmicas a views (.jsx?v=) apontam para o compilado.
    const dest = path.join(OUT_STATIC, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, fs.readFileSync(file, 'utf8').replace(/\.jsx(\?v=)/g, '.js$1'));
    precache.push('./static/' + rel.split(path.sep).join('/'));
  } else {
    copyWithDirs(file, path.join(OUT_STATIC, rel));
    if (/\.(js|css|json)$/.test(rel) && !rel.endsWith('bncc_all_skills.json')) {
      precache.push('./static/' + rel.split(path.sep).join('/'));
    }
  }
}

// React local (mesma versão pinada que era servida via CDN com SRI).
for (const [pkg, file] of [
  ['react', 'react.production.min.js'],
  ['react-dom', 'react-dom.production.min.js'],
]) {
  copyWithDirs(
    path.join(root, 'node_modules', pkg, 'umd', file),
    path.join(OUT_STATIC, 'vendor', file),
  );
  precache.push('./static/vendor/' + file);
}

// Arquivos da raiz pública (ícones, manifest, offline) a partir da fonte.
for (const name of fs.readdirSync(SRC)) {
  const p = path.join(SRC, name);
  if (fs.statSync(p).isFile() && name !== 'index.html' && name !== 'sw.js'
      && !name.endsWith('.jsx') && !name.endsWith('.json')) {
    copyWithDirs(p, path.join(OUT, name));
  }
}
copyWithDirs(path.join(SRC, 'manifest.json'), path.join(OUT, 'manifest.json'));
copyWithDirs(path.join(SRC, 'offline.html'), path.join(OUT, 'offline.html'));

// index.html: sem Babel standalone, sem CDN de React, scripts compilados.
let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
html = html
  .replace(/<!-- Babel Standalone[\s\S]*?<\/script>\n/, '')
  .replace(/<script[^>]*unpkg\.com\/react@[^>]*><\/script>/,
    '<script src="./static/vendor/react.production.min.js"></script>')
  .replace(/<script[^>]*unpkg\.com\/react-dom@[^>]*><\/script>/,
    '<script src="./static/vendor/react-dom.production.min.js"></script>')
  .replace(/<script type="text\/babel" src="(\.\/static\/[^"]+)\.jsx(\?[^"]*)?"><\/script>/g,
    '<script src="$1.js$2"></script>');
if (html.includes('text/babel') || html.includes('@babel/standalone')) {
  throw new Error('index.html gerado ainda referencia Babel no navegador');
}
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// sw.js: versão por hash do conteúdo + pré-cache gerado (EDU-14).
const hashBuilder = createHash('sha256').update(html);
for (const asset of [...new Set(precache)].sort()) {
  const file = asset === './' || asset === './index.html'
    ? null
    : path.join(OUT, asset.replace(/^\.\//, ''));
  if (file && fs.existsSync(file)) hashBuilder.update(fs.readFileSync(file));
}
const hash = hashBuilder.digest('hex').slice(0, 12);
let sw = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8');
sw = sw
  .replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = 'docenteia-pwa-${hash}';`)
  .replace(/const STATIC_ASSETS = \[[\s\S]*?\];/,
    'const STATIC_ASSETS = ' + JSON.stringify([...new Set(precache)].sort(), null, 2) + ';')
  .replace(/const CDN_ASSETS = \[[\s\S]*?\];/,
    "const CDN_ASSETS = [\n  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'\n];");
fs.writeFileSync(path.join(OUT, 'sw.js'), sw);

console.log(`build-frontend: ${compiled} JSX compilados, ${precache.length} assets no pré-cache, cache ${hash}`);
