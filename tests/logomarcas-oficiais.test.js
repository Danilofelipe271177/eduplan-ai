// Logomarcas e ícones oficiais DocenteIA (arquivos fornecidos por Danilo).
// Os PNGs oficiais vivem como fonte .png.b64 (bytes exatos) e o build os
// decodifica para PNG real. Este teste trava tamanhos e referências.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const raiz = path.join(__dirname, '..');
const ler = (rel) => fs.readFileSync(path.join(raiz, rel), 'utf8');
const png = (nome) =>
  Buffer.from(ler(`app/static/${nome}.b64`), 'base64');
const dimensoes = (buf) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];
const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');

test('arquivos oficiais com bytes e tamanhos exatos', () => {
  expect(dimensoes(png('logomarca-docenteia.png'))).toEqual([277, 95]);
  expect(md5(png('logomarca-docenteia.png'))).toBe('94da2da18fe24bebcf866373bf0401b2');
  expect(dimensoes(png('icone-ia-256.png'))).toEqual([256, 256]);
  expect(md5(png('icone-ia-256.png'))).toBe('5df148a00025f1e929483363fa824e84');
  expect(dimensoes(png('favicon-ia-40.png'))).toEqual([40, 40]);
  expect(md5(png('favicon-ia-40.png'))).toBe('3081971672e2b001cf8ef1f66cc840cf');
});

test('derivados só por redução, tamanhos declarados reais', () => {
  expect(dimensoes(png('icone-ia-192.png'))).toEqual([192, 192]);
  expect(dimensoes(png('apple-touch-icon.png'))).toEqual([180, 180]);
  expect(dimensoes(png('favicon-32x32.png'))).toEqual([32, 32]);
  expect(dimensoes(png('favicon-16x16.png'))).toEqual([16, 16]);
});

test('index aponta favicon e apple-touch oficiais com cache busting', () => {
  const html = ler('app/static/index.html');
  expect(html).toContain('favicon-ia-40.png?v=3');
  expect(html).toContain('apple-touch-icon.png?v=3');
  expect(html).toContain('manifest.json?v=3');
  expect(html).not.toContain('app-logo.png');
});

test('manifest só declara ícones existentes, sem 512 inventado', () => {
  const manifest = JSON.parse(ler('app/static/manifest.json'));
  const tamanhos = manifest.icons.map((i) => i.sizes).sort();
  expect(tamanhos).toEqual(['192x192', '256x256']);
  for (const icone of [...manifest.icons, ...manifest.shortcuts.flatMap((s) => s.icons)]) {
    const arquivo = icone.src.split('?')[0];
    expect(fs.existsSync(path.join(raiz, 'app/static', `${arquivo}.b64`))).toBe(true);
    expect(icone.src.startsWith('/')).toBe(false);
  }
});

test('sidebar e boas-vindas usam a logomarca oficial', () => {
  expect(ler('app/static/js/components/Sidebar.jsx')).toContain('variant="full"');
  expect(ler('app/static/js/components/EduPlanLogo.jsx')).toContain('logomarca-docenteia.png?v=3');
  expect(ler('app/static/js/components/WelcomeScreen.jsx')).toContain('logomarca-docenteia.png?v=3');
});
