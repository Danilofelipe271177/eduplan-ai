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
  if (rel === 'index.html' || rel === 'sw.js' || rel.endsWith('.stories.jsx') || rel.endsWith('.png.b64')) continue;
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
    // Catálogo e matriz EDM carregam sob demanda: fora do pré-cache.
    if (/\.(js|css|json)$/.test(rel) && !rel.endsWith('bncc_all_skills.json')
        && !rel.endsWith('matriz-edm-mec-2026.json')) {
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
      && !name.endsWith('.jsx') && !name.endsWith('.json') && !name.endsWith('.png.b64')) {
    copyWithDirs(p, path.join(OUT, name));
  }
}

// Logomarcas/ícones oficiais: os PNGs oficiais vivem como fonte .png.b64
// (bytes exatos do arquivo fornecido, sem redesenho) e são decodificados
// aqui para PNG real na raiz pública e em static/, substituindo os antigos.
for (const name of fs.readdirSync(SRC)) {
  if (!name.endsWith('.png.b64')) continue;
  const pngName = name.slice(0, -4);
  const bytes = Buffer.from(fs.readFileSync(path.join(SRC, name), 'utf8'), 'base64');
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error(`Fonte de imagem inválida: ${name}`);
  }
  fs.writeFileSync(path.join(OUT, pngName), bytes);
  fs.writeFileSync(path.join(OUT_STATIC, pngName), bytes);
}
// favicon.ico a partir do PNG oficial de 32px (ICO com PNG embutido).
{
  const png = Buffer.from(
    fs.readFileSync(path.join(SRC, 'favicon-32x32.png.b64'), 'utf8'), 'base64');
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
  header[6] = 32; header[7] = 32; header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12); header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  const ico = Buffer.concat([header, png]);
  for (const dest of [path.join(OUT, 'favicon.ico'), path.join(OUT, 'favicon-docenteia.ico'),
                      path.join(OUT_STATIC, 'favicon.ico'), path.join(OUT_STATIC, 'favicon-docenteia.ico')]) {
    fs.writeFileSync(dest, ico);
  }
}

copyWithDirs(path.join(SRC, 'manifest.json'), path.join(OUT, 'manifest.json'));
copyWithDirs(path.join(SRC, 'offline.html'), path.join(OUT, 'offline.html'));

// index.html: sem Babel standalone, sem CDN de React, scripts compilados.
// Fase 5 rota C (Danilo, 2026-12-26): CSP parcial via <meta> só no HTML
// gerado — GitHub Pages não permite cabeçalho personalizado. Sem
// 'unsafe-eval' e sem 'unsafe-inline' em script-src (scripts inline
// extraídos para static/js/boot/). Limites da meta: frame-ancestors,
// report-uri e report-only não funcionam; endereço oficial institucional
// segue pendente antes de abrir para a rede. O script oficial do
// VLibras redireciona (302) para cdn.jsdelivr.net e o navegador valida
// a CSP na URL final: jsdelivr precisa estar em script-src, não só em
// font-src, senão o botão some (correção 2026-12-26). Tradução usa os
// subdomínios traducao2/dicionario2/repositorio em connect-src.
const CSP_META = '<meta http-equiv="Content-Security-Policy" content="'
  + "default-src 'self'; "
  + "script-src 'self' https://cdnjs.cloudflare.com https://vlibras.gov.br https://cdn.jsdelivr.net; "
  + "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com https://vlibras.gov.br; "
  + "font-src 'self' data: https://fonts.gstatic.com https://unpkg.com https://vlibras.gov.br https://cdn.jsdelivr.net; "
  + "img-src 'self' data: blob: https:; "
  + "connect-src 'self' https://bncc-computacao-mu.vercel.app https://bncc-eduplan-ai.fly.dev https://script.google.com https://script.googleusercontent.com https://vlibras.gov.br https://traducao2.vlibras.gov.br https://dicionario2.vlibras.gov.br https://repositorio.vlibras.gov.br; "
  + "frame-src https://vlibras.gov.br; "
  + "worker-src 'self' blob:; manifest-src 'self'; base-uri 'self'; "
  + "form-action 'self'; object-src 'none'"
  + '">';
let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
html = html.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n  ' + CSP_META);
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
