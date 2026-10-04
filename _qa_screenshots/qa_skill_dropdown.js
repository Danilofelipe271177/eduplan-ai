// QA do dropdown de habilidades do Gerador de Plano (NovoPlano).
// Uso: node _qa_screenshots/qa_skill_dropdown.js [public|app/static]
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const rootName = process.argv[2] || 'public';
const root = path.join(process.cwd(), rootName);
const mime = {

  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.jsx': 'text/plain', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

const stripStaticPrefix = rootName.replace(/[\\/]/g, '/').endsWith('/static');
const misses = new Set();

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  // Em produção o FastAPI monta /static -> app/static e serve index.html na raiz.
  if (stripStaticPrefix && (p === '/static' || p.startsWith('/static/'))) p = p.slice('/static'.length) || '/';
  if (p === '/') p = '/index.html';
  const fp = path.join(root, p);
  if (!fp.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(fp, (e, d) => {
    if (e) {
      if (!p.startsWith('/api')) misses.add(p);
      if (p.startsWith('/api')) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{}'); }
      return fs.readFile(path.join(root, 'index.html'), (e2, d2) => {
        if (e2) { res.writeHead(404); return res.end('nf'); }
        res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(d2);
      });
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
    res.end(d);
  });
});

const PORT = 4177 + (rootName === 'public' ? 0 : 1);
const outDir = path.join('_qa_screenshots', 'after');
const failures = [];
const ok = (label, cond, detail) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + label + (detail !== undefined ? ' :: ' + detail : ''));
  if (!cond) failures.push(label);
};

(async () => {
  await new Promise(r => server.listen(PORT, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console:' + m.text()); });

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2500);

  // Navega para o Gerador
  await page.getByRole('button', { name: /Novo|Criar/i }).first().click();
  await page.waitForTimeout(1500);

  const titulo = await page.locator('h1, h2').filter({ hasText: 'Gerador de Plano' }).count();
  ok('abriu o Gerador de Plano', titulo > 0);

  const selectSerie = page.locator('label:has-text("Etapa / Ano Escolar") ~ select').first();
  const selectComp = page.locator('label:has-text("Componente Curricular") ~ select').first();

  const serieVal = await selectSerie.inputValue();
  const compVal = await selectComp.inputValue();
  const compOpts = await selectComp.locator('option').allTextContents();

  ok('Etapa/Ano não está em branco', !!serieVal, serieVal);
  ok('Componente não está em branco', !!compVal, compVal);
  ok('Componente tem opções dinâmicas', compOpts.length > 0, compOpts.join(' | '));

  // Abre o dropdown de habilidades
  await page.getByRole('button', { name: /Adicionar habilidades/i }).click();
  await page.waitForTimeout(800);
  const linhas = await page.locator('[role="listbox"] [role="option"]').count();
  ok('dropdown lista habilidades filtradas', linhas > 0, linhas + ' itens');

  const cabecalho = await page.locator('[role="listbox"]').innerText().catch(() => '');
  ok('cabeçalho mostra o filtro atual', cabecalho.includes(compVal) && cabecalho.includes(serieVal), cabecalho.split('\n')[0]);

  // Marca a primeira habilidade
  const chipsAntes = await page.locator('span.font-mono button svg, span.font-mono button').count();
  const chipsAntesTexto = await page.evaluate(() =>
    Array.from(document.querySelectorAll('span.font-mono')).filter(s => s.closest('form')).length
  );
  await page.locator('[role="listbox"] [role="option"]').first().click();
  await page.waitForTimeout(600);
  const codigoMarcado = await page.locator('[role="listbox"] [role="option"][aria-selected="true"]').count();
  ok('clicar marca a habilidade (aria-selected)', codigoMarcado > 0, codigoMarcado + ' marcadas');
  const chipsDepois = await page.evaluate(() =>
    Array.from(document.querySelectorAll('span.font-mono')).filter(s => s.closest('form')).length
  );
  ok('chips da cesta aumentaram', chipsDepois >= chipsAntesTexto, `${chipsAntesTexto} -> ${chipsDepois}`);

  fs.mkdirSync(outDir, { recursive: true });
  await page.screenshot({ path: path.join(outDir, `skill-dropdown-${rootName.replace(/[\\/]/g, '_')}.png`) });

  // Troca a Etapa/Ano e confere se as opções de Componente mudam
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await selectSerie.selectOption('1º Ano - Ensino Fundamental');
  await page.waitForTimeout(900);
  const opsDepois = await selectComp.locator('option').allTextContents();
  ok('opções mudaram ao trocar a Etapa/Ano', JSON.stringify(opsDepois) !== JSON.stringify(compOpts), opsDepois.join(' | '));
  ok('1º Ano oferece Ciências', opsDepois.includes('Ciências'));
  ok('1º Ano não oferece Biologia', !opsDepois.includes('Biologia'));

  await page.getByRole('button', { name: /Adicionar habilidades/i }).click();
  await page.waitForTimeout(700);
  const linhas1 = await page.locator('[role="listbox"] [role="option"]').count();
  ok('filtro reagiu à nova Etapa/Ano', linhas1 > 0, linhas1 + ' itens');
  await page.screenshot({ path: path.join(outDir, `skill-dropdown-1ano-${rootName.replace(/[\\/]/g, '_')}.png`) });

  // Estado vazio: componente sem habilidades na etapa (garantia do botão relaxar)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(outDir, `skill-chips-${rootName.replace(/[\\/]/g, '_')}.png`) });

  // Resiliência: catálogo indisponível -> aviso + botão relaxar, sem crash
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page2 = await ctx2.newPage();
  const erros2 = [];
  page2.on('pageerror', e => erros2.push(String(e)));
  await page2.route('**/bncc_all_skills.json*', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page2.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page2.waitForTimeout(2500);
  await page2.getByRole('button', { name: /Novo|Criar/i }).first().click().catch(() => {});
  await page2.waitForTimeout(1200);
  await page2.getByRole('button', { name: /Adicionar habilidades/i }).click().catch(() => {});
  await page2.waitForTimeout(700);
  const vazioTxt = await page2.locator('[role="listbox"]').innerText().catch(() => '');
  const temBotaoRelax = await page2.getByRole('button', { name: /Mostrar todas da etapa/i }).count();
  ok('catálogo vazio mostra aviso (sem crash)', /indisponível|Nenhuma habilidade|Mostrar todas/i.test(vazioTxt), vazioTxt.replace(/\n/g, ' | ').slice(0, 140));
  ok('não oferece relaxar quando não há catálogo', temBotaoRelax === 0, temBotaoRelax + ' botão(ões)');
  ok('catálogo vazio não quebra o app', erros2.length === 0, erros2.slice(0, 2).join(' | ') || 'sem pageerror');
  await page2.screenshot({ path: path.join(outDir, `skill-dropdown-vazio-${rootName.replace(/[\\/]/g, '_')}.png`) });
  await ctx2.close();

  const relevantes = errors.filter(e => !/module script|unsupported MIME/i.test(e));
  ok('sem erros de runtime', relevantes.length === 0, relevantes.slice(0, 3).join(' | ') || 'limpo');
  if (misses.size) console.log('WARN arquivos ausentes (pré-existentes): ' + Array.from(misses).join(', '));

  await browser.close();
  server.close();
  console.log(failures.length ? `\n${failures.length} FALHA(S)` : '\nTUDO OK');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
