import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Fase 4 — portão de acessibilidade: axe na página inteira, todas as
// telas alcançáveis sem conta real (sessão falsa + ponte interceptada,
// mesmo padrão de filters.spec.ts). VLibras é serviço externo: fora do
// portão, interceptado para o CI não depender dele.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const BOOT = 15_000;

async function preparar(page: Page, logado: boolean, admin = false) {
  await page.context().route('https://script.google.com/**', (r) => r.abort());
  await page.context().route('https://vlibras.gov.br/**', (r) => r.abort());
  await page.context().route('**/api/**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"habilidades":[],"total":2330}' })
  );
  if (logado) {
    await page.context().addInitScript((ehAdmin) => {
      try {
        localStorage.setItem('docenteia_conta_token', 'token-falso-e2e');
        localStorage.setItem('docenteia_conta_usuario', JSON.stringify({
          id: 'e2e-professora', nome: 'Professora Teste',
          email: 'teste@educar.rn.gov.br', papel: ehAdmin ? 'administrador' : 'professor',
        }));
      } catch (e) { /* noop */ }
    }, admin);
  }
  await page.goto('/');
  await page.waitForTimeout(1000);
}

async function auditar(page: Page, tela: string) {
  await page.evaluate(async () => {
    await document.fonts.ready.catch(() => {});
    const anims = document.getAnimations().map((a) => a.finished.catch(() => {}));
    await Promise.race([Promise.all(anims), new Promise((r) => setTimeout(r, 800))]);
  });
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const violacoes = results.violations.map(
    (v) => `${v.id} [${v.impact}] (${v.nodes.length}x): ${(v.nodes[0]?.html ?? '').slice(0, 160)} :: ${(v.nodes[0]?.failureSummary ?? '').replace(/\n/g, ' | ')}`
  );
  expect(violacoes, `${tela}: esperado 0 violações WCAG AA`).toEqual([]);
}

async function clicar(page: Page, nome: RegExp) {
  const alvo = page.getByRole('button', { name: nome }).filter({ visible: true }).first();
  await expect(alvo).toBeVisible({ timeout: BOOT });
  await alvo.click();
  await page.waitForTimeout(700);
}

test.describe('A11y Fase 4 — todas as telas', () => {
  test('boas-vindas e conta (entrar, cadastrar, recuperar)', async ({ page }) => {
    await preparar(page, false);
    await expect(page.getByRole('button', { name: 'Criar minha conta' })).toBeVisible({ timeout: BOOT });
    await auditar(page, 'boas-vindas');
    await clicar(page, /Já tenho conta/);
    await auditar(page, 'conta-entrar');
    await clicar(page, /^Criar conta$/);
    await auditar(page, 'conta-cadastrar');
    await clicar(page, /Já tenho conta/);
    await clicar(page, /Esqueci minha senha/);
    await auditar(page, 'conta-recuperar');
  });

  test('resumo de erro da conta recebe foco e liga ao campo', async ({ page }) => {
    await preparar(page, false);
    await clicar(page, /Já tenho conta/);
    await page.locator('#conta-email').fill('professora@gmail.com');
    await page.locator('#conta-senha').fill('senha-qualquer-123');
    // Botão Entrar fica desabilitado com e-mail inválido: força o submit
    // pelo formulário para exercitar a validação e o resumo.
    await page.evaluate(() => {
      const form = document.querySelector('#conta-email')?.closest('form');
      if (form) form.requestSubmit();
    });
    const resumo = page.locator('#conta-erro-resumo');
    await expect(resumo).toBeVisible();
    await expect(resumo).toBeFocused();
    await resumo.getByRole('link').click();
    await expect(page.locator('#conta-email')).toBeFocused();
  });

  test('explorador, novo plano com DUA e meus planos', async ({ page }) => {
    await preparar(page, true);
    await auditar(page, 'explorador');
    await clicar(page, /Novo Plano|Criar.*[Pp]lano/);
    await auditar(page, 'novo-plano-dua-desligado');
    const dua = page.getByRole('switch', { name: /Ativar DUA/ });
    await expect(dua).toBeVisible();
    const caixa = await dua.boundingBox();
    expect(caixa?.height ?? 0, 'alvo do switch DUA >= 44px').toBeGreaterThanOrEqual(44);
    await dua.click();
    await expect(dua).toHaveAttribute('aria-checked', 'true');
    await auditar(page, 'novo-plano-dua-ligado');
    await clicar(page, /Meus Planos|^Planos/);
    await auditar(page, 'meus-planos');
  });

  test('caderno, grafo e diário', async ({ page }) => {
    await preparar(page, true);
    await clicar(page, /Turmas|Caderno/);
    await auditar(page, 'caderno-turmas');
    await clicar(page, /Abrir grafo do caderno/);
    await expect(page.getByText('Lista textual do grafo')).toBeVisible({ timeout: BOOT });
    await auditar(page, 'grafo');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
    const diario = page.getByRole('tab', { name: /Diário/ }).filter({ visible: true }).first();
    if (await diario.count()) {
      await diario.click();
      await page.waitForTimeout(1000);
      await auditar(page, 'diario');
    }
  });

  test('temas de atualidades (só boletim aprovado) e fluxo ao gerador', async ({ page }) => {
    await preparar(page, true);
    await clicar(page, /Temas de atualidades|^Atualidades$/);
    // Boletim 1 aprovado (30/12): 4 temas; 2-4 aguardando revisão
    // não aparecem para o professor.
    await expect(page.getByText(/4 tema\(s\) de boletim aprovado/))
      .toBeVisible({ timeout: BOOT });
    await expect(page.getByText(/revisão obrigatória antes de usar em sala/))
      .toBeVisible();
    await auditar(page, 'temas-atualidades');
    // Usar no plano: habilidade na cesta + contexto com fonte no gerador.
    await page.getByRole('button', { name: /Usar no plano de aula:/ })
      .first().click();
    await expect(page.getByText(/Tema de atualidades:/))
      .toBeVisible({ timeout: BOOT });
    await expect(page.getByText(/fonte entra citada no contexto/))
      .toBeVisible();
    // Disciplina e turma do card já selecionadas (Danilo,
    // 2027-01-02): 1º tema é História · 9º ano e há turma
    // cadastrada correspondente (9º Ano B - Matutino).
    const turmaSel = page.locator('#novo-plano-turma');
    await expect(turmaSel).not.toHaveValue('');
    await expect(turmaSel.locator('option:checked'))
      .toContainText(/9º Ano B.*História/);
    const valores = await page.evaluate(() =>
      Array.from(document.querySelectorAll('select'))
        .map((s) => (s as HTMLSelectElement).value));
    expect(valores).toContain('História');
    expect(valores).toContain('9º Ano - Ensino Fundamental');
    await auditar(page, 'gerador-com-tema-atualidade');
  });

  test('painel do piloto (administrador)', async ({ page }) => {
    await preparar(page, true, true);
    await clicar(page, /Piloto|Painel/);
    await auditar(page, 'painel-piloto');
  });
});
