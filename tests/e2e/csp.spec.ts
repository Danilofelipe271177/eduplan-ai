import { test, expect, type Page } from '@playwright/test';

// Fase 5 rota C — CSP parcial via <meta> no HTML gerado (github.io não
// permite cabeçalho). O portão: política presente, sem unsafe-eval nem
// unsafe-inline em script-src, e nenhuma violação CSP nas telas
// principais com sessão falsa (mesmo padrão de accessibility.spec.ts).
// VLibras e ponte são serviços externos interceptados; as origens
// deles precisam estar declaradas na política, não chamadas de verdade.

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
    // Anti-clone curto nas boas-vindas.
    await expect(page.getByText(/Só digite sua senha em/)).toBeVisible();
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
