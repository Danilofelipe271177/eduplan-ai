import { test, expect, type Page } from '@playwright/test';

// Sem service worker: o caso do redirect precisa enxergar a rede
// como o navegador vê, sem cache do PWA no meio.
test.use({ serviceWorkers: 'block' });

// Fase 5 rota C — CSP parcial via <meta> no HTML gerado (github.io não
// permite cabeçalho). O portão: política presente, sem unsafe-eval nem
// unsafe-inline em script-src, e nenhuma violação CSP nas telas
// principais com sessão falsa (mesmo padrão de accessibility.spec.ts).
// Ponte é interceptada. O VLibras tem um caso próprio que simula o
// redirect real do script oficial (vlibras.gov.br 302 -> jsdelivr):
// interceptar/abortar o VLibras em todos os casos foi o que deixou a
// CSP da fase 5 bloquear o botão sem o CI perceber (2026-12-26).

async function preparar(page: Page, logado: boolean) {
  const violacoes: string[] = [];
  page.on('console', (msg) => {
    const texto = msg.text();
    if (/content security policy|violates the following/i.test(texto)) {
      violacoes.push(texto.slice(0, 300));
    }
  });
  await page.context().route('https://script.google.com/**', (r) => r.abort());
  await page.context().route('https://vlibras.gov.br/**', (r) => r.abort());
  await page.context().route('**/api/**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"habilidades":[],"total":2330}' })
  );
  if (logado) {
    await page.context().addInitScript(() => {
      try {
        localStorage.setItem('docenteia_conta_token', 'token-falso-e2e');
        localStorage.setItem('docenteia_conta_usuario', JSON.stringify({
          id: 'e2e-professora', nome: 'Professora Teste',
          email: 'teste@educar.rn.gov.br', papel: 'professor',
        }));
      } catch (e) { /* noop */ }
    });
  }
  await page.goto('/');
  await page.waitForTimeout(1500);
  return violacoes;
}

test.describe('CSP Fase 5 rota C', () => {
  test('meta CSP presente e sem unsafe-eval/inline em script-src', async ({ page }) => {
    await preparar(page, false);
    const politica = await page.evaluate(() =>
      document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? ''
    );
    expect(politica, 'meta CSP no HTML gerado').not.toBe('');
    expect(politica).not.toContain('unsafe-eval');
    const scriptSrc = politica.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
    expect(scriptSrc).not.toContain('unsafe-inline');
    for (const origem of [
      'https://bncc-computacao-mu.vercel.app',
      'https://script.google.com',
      'https://vlibras.gov.br',
      'https://fonts.googleapis.com',
      'https://cdnjs.cloudflare.com',
    ]) {
      expect(politica, `origem real declarada: ${origem}`).toContain(origem);
    }
    // Redirect do VLibras: jsdelivr na URL final precisa estar em
    // script-src (não só font-src) e os serviços de tradução em
    // connect-src, senão o botão some / a tradução falha ao abrir.
    expect(scriptSrc, 'jsdelivr em script-src (redirect VLibras)').toContain('https://cdn.jsdelivr.net');
    const connectSrc = politica.split(';').find((d) => d.trim().startsWith('connect-src')) ?? '';
    for (const origem of [
      'https://traducao2.vlibras.gov.br',
      'https://dicionario2.vlibras.gov.br',
      'https://repositorio.vlibras.gov.br',
    ]) {
      expect(connectSrc, `connect-src VLibras: ${origem}`).toContain(origem);
    }
    // Anti-clone curto nas boas-vindas.
    await expect(page.getByText(/Só digite sua senha em/)).toBeVisible();
  });

  test('VLibras carrega pelo redirect 302 e o botão aparece sem violação', async ({ page }) => {
    const violacoes: string[] = [];
    page.on('console', (msg) => {
      const texto = msg.text();
      if (/content security policy|violates the following/i.test(texto)) {
        violacoes.push(texto.slice(0, 300));
      }
    });
    await page.context().route('https://script.google.com/**', (r) => r.abort());
    await page.context().route('**/api/**', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"habilidades":[],"total":2330}' })
    );
    // Redirect real do script oficial, sem chamar o serviço de
    // verdade. route() do Playwright não intercepta a requisição
    // redirecionada; o Fetch do CDP intercepta as duas, e o
    // navegador valida a CSP contra a URL final (jsdelivr).
    const cliente = await page.context().newCDPSession(page);
    await cliente.send('Fetch.enable', {
      patterns: [
        { urlPattern: '*vlibras.gov.br/app/vlibras-plugin.js*' },
        { urlPattern: '*cdn.jsdelivr.net/*' },
      ],
    });
    cliente.on('Fetch.requestPaused', async (evento: any) => {
      if (evento.request.url.includes('vlibras.gov.br')) {
        await cliente.send('Fetch.fulfillRequest', {
          requestId: evento.requestId,
          responseCode: 302,
          responseHeaders: [{
            name: 'location',
            value: 'https://cdn.jsdelivr.net/gh/spbgovbr-vlibras/vlibras-portal@v7.12.3/app/vlibras-plugin.js',
          }],
          body: '',
        });
      } else {
        const corpo = Buffer.from(
          "window.VLibras = { Widget: function () {"
          + " var host = document.createElement('div');"
          + " host.id = 'vlibras-access-wrapper';"
          + " host.attachShadow({ mode: 'open' }).innerHTML ="
          + " '<button type=\"button\" aria-label=\"Conteúdo acessível em Libras usando o VLibras\""
          + " style=\"position:fixed;right:10px;top:calc(50vh - 20px);width:40px;height:40px;\">VLibras</button>';"
          + " document.body.appendChild(host); } };"
        ).toString('base64');
        await cliente.send('Fetch.fulfillRequest', {
          requestId: evento.requestId,
          responseCode: 200,
          responseHeaders: [{ name: 'content-type', value: 'application/javascript' }],
          body: corpo,
        });
      }
    });
    await page.goto('/');
    // Loader é tardio (load + idle): espera o botão do widget novo.
    await page.waitForFunction(
      () => !!document.getElementById('vlibras-access-wrapper')?.shadowRoot?.querySelector('button'),
      null,
      { timeout: 15000 }
    );
    const caixa = await page.evaluate(() => {
      const btn = document.getElementById('vlibras-access-wrapper')
        ?.shadowRoot?.querySelector('button');
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, vw: innerWidth, vh: innerHeight };
    });
    expect(caixa, 'botão VLibras presente').not.toBeNull();
    // Variante A: flutuante à direita, sem cobrir as abas do celular.
    expect(caixa!.x + caixa!.width).toBeGreaterThan(caixa!.vw - 60);
    expect(caixa!.y + caixa!.height).toBeLessThan(caixa!.vh - 88);
    expect(violacoes, 'violações CSP com VLibras pelo redirect').toEqual([]);
  });

  test('sem violação CSP deslogado e logado', async ({ page }) => {
    const violacoesFora = await preparar(page, false);
    await expect(page.getByRole('button', { name: 'Criar minha conta' })).toBeVisible();
    expect(violacoesFora, 'violações CSP nas boas-vindas').toEqual([]);

    const violacoesDentro = await preparar(page, true);
    await page.waitForTimeout(1500);
    expect(violacoesDentro, 'violações CSP logado (explorador)').toEqual([]);
  });
});
