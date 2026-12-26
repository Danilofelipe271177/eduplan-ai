import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// ────────────────────────────────────────────────────────────────────────────
// Task 9 — A11y audit (axe-core, WCAG 2.1 AA) + 8 critical E2E flows for the
// modernized "Meus Planos de Aula" filters.
//
// Entry point: o build de produção (public/, gerado por
// `npm run build:frontend`) servido estaticamente — ver playwright.config.ts.
// É o mesmo frontend publicado (referência aprovada pelo Danilo), sem Vite
// dev server nem bridge legado com CDN.
// ────────────────────────────────────────────────────────────────────────────

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// VLibras (fase 4) é serviço externo: fora dos testes, para o CI não
// depender dele nem o botão flutuante cobrir cliques.
test.beforeEach(async ({ page }) => {
  await page.context().route('https://vlibras.gov.br/**', (route) => route.abort());
});
const BOOT_TIMEOUT_MS = 15_000;

const APP_CRASH_MSG =
  'A view "Meus Planos de Aula" não renderizou (heading/busca ausentes). ' +
  'SavedPlans exige a stack moderna de filtros (NEW_FILTERS_ENABLED, FilterProvider).';

const APP_BOOT_MSG =
  'App shell não bootou em /. Esperado botão de navegação "Planos" visível ' +
  'no build estático de produção (public/).';

// ── Locators ────────────────────────────────────────────────────────────────

const searchInput = (page: Page) =>
  page.getByPlaceholder('Buscar por tema, disciplina, série ou habilidade...');

// Lista moderna agrupa por data: uma lista por grupo (Hoje/Ontem/...),
// todas com aria-label começando por "Lista de planos de aula".
const planList = (page: Page) =>
  page.locator('[role="list"][aria-label^="Lista de planos de aula"]');

const planCards = (page: Page) => planList(page).getByRole('listitem');

const activeFiltersBar = (page: Page) =>
  page.getByRole('region', { name: 'Filtros ativos' });

// UI compacta: disciplinas são chips inline (botões aria-pressed) na linha
// "Filtrar por disciplina", fora do painel — não mais checkboxes no painel.
const disciplineChip = (page: Page, discipline: string) =>
  page.getByRole('button', { name: `Disciplina ${discipline}`, exact: true });

const suggestionsList = (page: Page) => page.locator('#search-suggestions');

const savePresetButton = (page: Page) =>
  page.getByRole('button', { name: 'Salvar filtros atuais como predefinição' }).first();

const presetDialog = (page: Page) => page.getByRole('dialog', { name: 'Salvar predefinição' });

// UI compacta: o painel (popover desktop / bottom sheet mobile) contém só
// Turmas + Período (+ predefinições); disciplinas ficam nos chips inline e
// a ordenação no menu "Ordenar planos" (#sort-select).
// Desktop (≥1024px): botão explícito "Filtros" abre o FilterPopover
// in-flow (role=dialog, aria-label="Filtros de planos de aula",
// id="saved-plans-filter-popover"); foco na busca NÃO abre o painel
// (decisão de UX da UI atual: não cobrir o grid ao digitar).
// Mobile/Tablet (<1024px): o mesmo botão "Filtros" abre a bottom sheet
// (MobileFilterSheet, id="saved-plans-filter-sheet") e o foco/clique na
// busca também abre.
// Seleciona por aria-label + visibilidade.
const filterPanel = (page: Page) => {
  return page.locator('[aria-label="Filtros de planos de aula"]').filter({ visible: true });
};

const navToSavedPlans = (page: Page) =>
  page.getByRole('button', { name: 'Planos' }).filter({ visible: true }).first();

const isMobileView = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;
const isTabletView = (page: Page) => {
  const w = page.viewportSize()?.width ?? 1280;
  return w >= 768 && w < 1024;
};
const isDesktopView = (page: Page) => (page.viewportSize()?.width ?? 1280) >= 1024;

// ── Helpers ────────────────────────────────────────────────────────────────

async function openApp(page: Page): Promise<void> {
  // Porta de entrada (2026-12-25): sem conta não se explora. Os fluxos
  // de filtros partem de uma professora logada — sessão falsa só do
  // teste, com a ponte interceptada para nunca tocar na conta real.
  // A ponte fora do ar mantém o usuário guardado e os planos locais.
  await page.context().route('https://script.google.com/**', (route) => route.abort());
  await page.context().addInitScript(() => {
    try {
      localStorage.setItem('docenteia_conta_token', 'token-falso-e2e');
      localStorage.setItem('docenteia_conta_usuario', JSON.stringify({
        id: 'e2e-professora',
        nome: 'Professora Teste',
        email: 'teste@educar.rn.gov.br',
        papel: 'professor',
      }));
    } catch (e) { /* noop */ }
  });
  await page.goto('/');
  await expect(navToSavedPlans(page), APP_BOOT_MSG).toBeVisible({ timeout: BOOT_TIMEOUT_MS });
}

async function openSavedPlans(page: Page, opts: { freshLoad?: boolean } = {}): Promise<void> {
  if (opts.freshLoad !== false) await openApp(page);
  await navToSavedPlans(page).click();
  await expect(page.getByRole('heading', { name: 'Meus Planos de Aula' }), APP_CRASH_MSG).toBeVisible({
    timeout: BOOT_TIMEOUT_MS,
  });
  await expect(searchInput(page), APP_CRASH_MSG).toBeVisible({ timeout: BOOT_TIMEOUT_MS });
}

const filtersTrigger = (page: Page) =>
  page.getByRole('button', { name: /^Filtros(, \d+ ativos)?$/ });

/**
 * Abre o painel de filtros pelo botão "Filtros" ao lado da busca, presente
 * em todos os breakpoints na UI compacta (popover no desktop, bottom sheet
 * no mobile/tablet). O foco na busca também abre a sheet no mobile — esse
 * comportamento é afirmado explicitamente no fluxo 7, não aqui.
 */
async function openFilterPanel(page: Page) {
  const panel = filterPanel(page);
  // Se já há painel visível, retorna (idempotente)
  if ((await panel.count()) > 0) return panel;
  await filtersTrigger(page).click();
  await expect(panel).toBeVisible({ timeout: 5_000 });
  return panel;
}

// Scope: axe runs against the component root(s) only. The surrounding legacy
// app chrome is out of Task 9's scope and already carries pre-existing
// violations (measured on the legacy entry: color-contrast 78x, select-name 3x).
// Selectors are ASCII-prefix based to stay encoding-proof.
async function auditPage(page: Page, componentName: string, includes: string[]): Promise<void> {
  // axe hard-fails with an opaque error when an include matches nothing;
  // assert the component root exists first for a diagnosable failure.
  for (const selector of includes) {
    const found = await page.locator(selector).count();
    expect(found, `${componentName}: component root "${selector}" not found in DOM`).toBeGreaterThan(0);
  }
  // Espera animações de abertura (popover/sheet) e fontes assentarem:
  // axe no meio do fade mede contraste com opacidade parcial e falha à toa.
  await page.evaluate(async () => {
    await document.fonts.ready.catch(() => {});
    const anims = document.getAnimations().map((a) => a.finished.catch(() => {}));
    await Promise.race([
      Promise.all(anims),
      new Promise((r) => setTimeout(r, 3_000)),
    ]);
  });
  const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  for (const selector of includes) builder.include(selector);
  const results = await builder.analyze();
  const violations = results.violations.map(
    (v) =>
      `${v.id} [${v.impact}] (${v.nodes.length}x): ${(v.nodes[0]?.html ?? '').slice(0, 140)}`
  );
  expect(violations, `${componentName}: expected 0 WCAG 2.1 AA violations`).toEqual([]);
}

/** Save a preset through the UI (requires the save-preset entry point mounted). */
async function savePresetViaUI(page: Page, name: string, shortcut?: number): Promise<void> {
  const panelWasOpen = (await filterPanel(page).count()) > 0;
  await openFilterPanel(page);
  await expect(
    savePresetButton(page),
    'Save-preset entry point not found: SavedFilterPresets ("Salvar filtros atual como predefinição") is not mounted in the UI.'
  ).toBeVisible({ timeout: 5_000 });
  await savePresetButton(page).click();
  await expect(presetDialog(page)).toBeVisible();
  await page.locator('#preset-name').fill(name);
  if (shortcut !== undefined) {
    await page.locator('#preset-shortcut').fill(String(shortcut));
  }
  await presetDialog(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(presetDialog(page)).toBeHidden();
  if (!panelWasOpen) {
    // o painel foi aberto por esta função — Escape fecha popover e sheet
    await page.keyboard.press('Escape');
    await expect(filterPanel(page)).toBeHidden();
  }
}

// Screenshot-on-failure (config also has screenshot: 'only-on-failure'; this
// covers the explicit attachment requested by the task brief).
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus && !testInfo.attachments.some((a) => a.name === 'screenshot')) {
    try {
      testInfo.attachments.push({
        name: 'screenshot',
        content: await page.screenshot({ fullPage: true }),
        mimeType: 'image/png',
      });
    } catch {
      // page may already be closed — attachment is best-effort
    }
  }
});

// ── A11y audit: all 7 filter components, desktop + mobile viewports ────────

test.describe('A11y Audit — WCAG 2.1 AA (desktop + mobile)', () => {
  test.beforeEach(async ({ page }) => {
    await openSavedPlans(page);
  });

  test('UnifiedSearchBar has 0 violations (filtros abrem no foco, sem dropdown de sugestões)', async ({ page }) => {
    await searchInput(page).click();
    await searchInput(page).fill('Geo');
    // Caminho moderno: sem dropdown de sugestões — só o painel de filtros
    await expect(suggestionsList(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Limpar busca' })).toBeVisible();
    await auditPage(page, 'UnifiedSearchBar', [
      'input[placeholder^="Buscar"]',
      'button[aria-label="Limpar busca"]',
    ]);
  });

  test('FilterPanel has 0 violations', async ({ page }) => {
    const panel = await openFilterPanel(page);
    // Painel compacto: só Turmas + Período (disciplinas nos chips inline,
    // ordenação no menu) — as seções antigas não existem mais no painel.
    await expect(panel.getByRole('checkbox', { name: /^Turma / }).first()).toBeVisible();
    await expect(panel.getByRole('radio', { name: /^Período / }).first()).toBeVisible();
    await expect(panel.getByRole('checkbox', { name: /^Disciplina / })).toHaveCount(0);
    await expect(panel.getByRole('radio', { name: /^Ordenar por / })).toHaveCount(0);
    // Desktop: popover (role=dialog), Mobile: sheet (role=dialog)
    const panelLocator = isDesktopView(page)
      ? '[aria-label="Filtros de planos de aula"]'
      : '[role="dialog"][aria-label="Filtros de planos de aula"]';
    await auditPage(page, 'FilterPanel', [panelLocator]);
  });

  test('DisciplineChips + SortMenu have 0 violations', async ({ page }) => {
    await expect(disciplineChip(page, 'Geografia')).toBeVisible();
    await auditPage(page, 'DisciplineChips', ['[aria-label="Filtrar por disciplina"]']);
    // Ordenação mora no menu "Ordenar planos" ao lado de "Planos Encontrados"
    await page.locator('#sort-select').click();
    await expect(page.getByRole('option', { name: 'A-Z' })).toBeVisible();
    await auditPage(page, 'SortMenu', ['#sort-select', '[role="listbox"]']);
    await page.keyboard.press('Escape');
  });

  test('ActiveFiltersBar has 0 violations', async ({ page }) => {
    // Disciplina é selecionada no chip inline, fora do painel.
    await disciplineChip(page, 'Geografia').click();
    await expect(disciplineChip(page, 'Geografia')).toHaveAttribute('aria-pressed', 'true');
    if (isDesktopView(page)) {
      // Desktop: a barra de filtros ativos vive dentro do popover.
      await openFilterPanel(page);
    }
    // Mobile/Tablet: a barra fica no card da busca, fora da sheet.
    await expect(activeFiltersBar(page)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Remover filtro Disciplina: Geografia' })
    ).toBeVisible();
    await auditPage(page, 'ActiveFiltersBar', ['[role="region"][aria-label="Filtros ativos"]']);
  });

  test('SavedFilterPresets has 0 violations', async ({ page }) => {
    await openFilterPanel(page);
    await expect(
      savePresetButton(page),
      'SavedFilterPresets is not mounted: no "Salvar filtros atuais como predefinição" button exists in the UI (integration gap).'
    ).toBeVisible({ timeout: 5_000 });
    await auditPage(page, 'SavedFilterPresets', ['[aria-label^="Predefini"]']);
  });

  test('PresetModal has 0 violations', async ({ page }) => {
    await openFilterPanel(page);
    await expect(
      savePresetButton(page),
      'PresetModal unreachable: the save-preset entry point (SavedFilterPresets) is not mounted (integration gap).'
    ).toBeVisible({ timeout: 5_000 });
    await savePresetButton(page).click();
    await expect(presetDialog(page)).toBeVisible();
    await auditPage(page, 'PresetModal', ['[role="dialog"][aria-labelledby="preset-modal-title"]']);
  });

  test('MobileFilterSheet has 0 violations', async ({ page }) => {
    if (!isMobileView(page)) await page.setViewportSize({ width: 390, height: 844 });
    await openFilterPanel(page);
    await auditPage(page, 'MobileFilterSheet', [
      '[role="dialog"][aria-label="Filtros de planos de aula"]',
    ]);
  });

  test('VirtualizedPlanList has 0 violations', async ({ page }) => {
    await expect(planList(page).first()).toBeVisible();
    expect(await planCards(page).count()).toBeGreaterThan(1);
    await auditPage(page, 'VirtualizedPlanList', ['[role="list"][aria-label^="Lista de planos de aula"]']);
  });
});

// ── 8 critical E2E flows ──────────────────────────────────────────────────

test.describe('E2E Critical Flows', () => {
  test.beforeEach(async ({ page }) => {
    await openSavedPlans(page);
  });

  test('1. Search & discipline filter: type in search -> list filters -> select discipline chip -> results filter', async ({ page }) => {
    // No caminho moderno não há dropdown de sugestões (suggestions vazias em
    // SavedPlans): digitar filtra a lista direto; disciplina é pelo chip inline.
    const initialCount = await planCards(page).count();
    expect(initialCount, 'seeded plans expected in the virtualized list').toBeGreaterThan(1);

    await searchInput(page).click();
    await searchInput(page).fill('Geo');
    await expect(suggestionsList(page), 'sem dropdown de sugestões no caminho moderno').toHaveCount(0);
    await expect
      .poll(async () => planCards(page).count(), {
        message: 'typing in search must filter the plan list',
        timeout: 5_000,
      })
      .toBeLessThan(initialCount);

    // Limpa a busca e filtra pela disciplina no painel
    if (!isDesktopView(page)) {
      // Mobile: o foco abriu a sheet; fecha para alcançar o "Limpar busca"
      await filterPanel(page).getByRole('button', { name: 'Fechar filtros' }).click();
      await expect(filterPanel(page)).toBeHidden();
    }
    await page.getByRole('button', { name: 'Limpar busca' }).click();
    await expect(searchInput(page)).toHaveValue('');
    await expect.poll(async () => planCards(page).count()).toBe(initialCount);

    // Disciplina pelo chip inline (fora do painel, aria-pressed)
    const geo = disciplineChip(page, 'Geografia');
    await geo.click();
    await expect(geo).toHaveAttribute('aria-pressed', 'true');
    await expect(filtersTrigger(page)).toHaveAccessibleName('Filtros, 1 ativos');

    // Barra de filtros ativos: dentro do popover (desktop) ou no card da
    // busca (mobile/tablet, visível sem abrir a sheet)
    if (isDesktopView(page)) await openFilterPanel(page);
    await expect(activeFiltersBar(page)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Remover filtro Disciplina: Geografia' })
    ).toBeVisible();
    if (isDesktopView(page)) {
      await page.keyboard.press('Escape');
      await expect(filterPanel(page)).toBeHidden();
    }
    await expect
      .poll(async () => planCards(page).count(), {
        message: 'selecting a discipline chip must filter the plan list',
        timeout: 5_000,
      })
      .toBeLessThan(initialCount);
    await expect(planCards(page).first()).toContainText('Geografia');
  });

  test('2. Multi-select + URL persistence: select 2 disciplines -> URL updates -> reload keeps state', async ({ page }) => {
    // Chips inline: multi-seleção funciona em todos os breakpoints, sem painel.
    const geo = disciplineChip(page, 'Geografia');
    const cien = disciplineChip(page, 'Ciências');
    await geo.click({ modifiers: ['ControlOrMeta'] });
    await cien.click({ modifiers: ['ControlOrMeta'] });
    await expect(geo).toHaveAttribute('aria-pressed', 'true');
    await expect(cien).toHaveAttribute('aria-pressed', 'true');

    await expect
      .poll(() => new URL(page.url()).searchParams.get('disc') ?? '', {
        message: 'URL must reflect the selected disciplines (useURLSync -> history.pushState)',
        timeout: 5_000,
      })
      .toBe('Geografia,Ciências');

    await page.goto(page.url());
    await openSavedPlans(page, { freshLoad: false });

    await expect(geo, 'discipline selection must survive a reload (URL -> state)').toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(cien).toHaveAttribute('aria-pressed', 'true');
  });

  test('3. Preset save/load: configure filters -> save preset -> load preset -> state restored', async ({ page }) => {
    const geo = disciplineChip(page, 'Geografia');
    await geo.click();
    await expect(geo).toHaveAttribute('aria-pressed', 'true');

    // Salvar/carregar predefinição fica no painel (popover/sheet);
    // savePresetViaUI abre o painel e o fecha ao terminar.
    await savePresetViaUI(page, 'Preset E2E Task 9');
    await openFilterPanel(page);
    await expect(
      page.getByRole('button', { name: 'Carregar predefinição Preset E2E Task 9' }).first(),
      'saved preset must be listed with a load action'
    ).toBeVisible();

    if (isDesktopView(page)) {
      // Desktop: barra de filtros ativos dentro do popover aberto
      await activeFiltersBar(page).getByRole('button', { name: 'Limpar todos os filtros' }).click();
    } else {
      // Mobile/Tablet: barra fora da sheet — fecha a sheet para alcançar
      await page.keyboard.press('Escape');
      await expect(filterPanel(page)).toBeHidden();
      await activeFiltersBar(page).getByRole('button', { name: 'Limpar todos os filtros' }).click();
      await openFilterPanel(page);
    }
    await expect(geo).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: 'Carregar predefinição Preset E2E Task 9' }).first().click();
    await expect(geo, 'loading the preset must restore the saved discipline selection').toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  test('4. Mobile bottom sheet: open sheet -> select filter -> close -> list updates', async ({ page }) => {
    test.skip(!isMobileView(page), 'Bottom sheet flow only runs on the mobile viewport (390x844)');

    const before = await planCards(page).count();
    expect(before).toBeGreaterThan(1);

    // Sheet compacta: Turmas + Período (disciplina é chip inline, fora dela)
    const sheet = await openFilterPanel(page);
    const turma = sheet.getByRole('checkbox', { name: /^Turma 8º Ano A/ });
    await turma.click();
    await expect(turma).toHaveAttribute('aria-checked', 'true');

    await sheet.getByRole('button', { name: 'Fechar filtros' }).click();
    await expect(sheet).toBeHidden();

    await expect
      .poll(async () => planCards(page).count(), {
        message: 'closing the sheet must leave the filtered list applied',
        timeout: 5_000,
      })
      .toBeLessThan(before);
    await expect(planCards(page).first()).toContainText('8º Ano A');
  });

  test('5. Keyboard navigation: "/" focuses search, Tab navigates, Alt+1 loads preset', async ({ page }) => {
    // "/" foca a busca; no mobile o foco abre a bottom sheet (busca perde o
    // foco para a sheet) — o comportamento observável é a sheet aberta.
    await page.keyboard.press('/');
    if (isDesktopView(page)) {
      await expect(searchInput(page)).toBeFocused();
      // Tab move o foco para fora da busca
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? '',
        isSearch: document.activeElement === document.querySelector('input[placeholder^="Buscar"]'),
      }));
      expect(focus.isSearch, 'Tab must move focus away from the search input').toBe(false);
      expect(['INPUT', 'BUTTON', 'A', 'SELECT', 'TEXTAREA']).toContain(focus.tag);
    } else {
      await expect(filterPanel(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(filterPanel(page)).toBeHidden();
    }

    // Arrange: preset com atalho Alt+1 e termo de busca conhecido
    await searchInput(page).fill('História');
    await savePresetViaUI(page, 'Atalho E2E', 1);

    // Observe: busca vazia, Alt+1 restaura o termo do preset
    await searchInput(page).fill('');
    await expect(searchInput(page)).toHaveValue('');
    if ((await filterPanel(page).count()) > 0) {
      await page.keyboard.press('Escape');
      await expect(filterPanel(page)).toBeHidden();
    }
    await page.locator('#saved-plans-title').click(); // defocus any input
    await page.keyboard.press('Alt+1');
    await expect(
      searchInput(page),
      'Alt+1 must load the preset bound to shortcut 1 (FilterContext keydown handler)'
    ).toHaveValue('História', { timeout: 5_000 });
  });

  test('6. Shareable URL: copy URL with filters -> new tab -> same state', async ({ page, context }) => {
    const totalBefore = await planCards(page).count();
    expect(totalBefore).toBeGreaterThan(1);

    await searchInput(page).fill('Matemática');
    await expect
      .poll(() => new URL(page.url()).searchParams.get('q') ?? '', {
        message: 'search term must be reflected in the URL (useURLSync)',
        timeout: 5_000,
      })
      .toBe('Matemática');

    const sharedUrl = page.url();
    const newPage = await context.newPage();
    await newPage.goto(sharedUrl);
    await openSavedPlans(newPage, { freshLoad: false });

    await expect(searchInput(newPage), 'shared URL must restore the search term').toHaveValue('Matemática');
    await expect
      .poll(async () => planCards(newPage).count(), {
        message: 'shared URL must restore the filtered results',
        timeout: 5_000,
      })
      .toBeLessThan(totalBefore);

    await newPage.close();
  });

  test('7. Breakpoint routing: botão Filtros abre popover (desktop) / foco na busca abre sheet (mobile); crossing breakpoint closes sheet and page scrolls', async ({ page }) => {
    // ── Desktop (≥1024px): foco na busca NÃO abre; botão "Filtros" abre ──
    if (isDesktopView(page)) {
      await searchInput(page).click();
      await expect(filterPanel(page)).toBeHidden();
      await filtersTrigger(page).click();
      await expect(page.locator('#saved-plans-filter-popover')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(filterPanel(page)).toBeHidden();
    }

    // ── Mobile/Tablet (<1024px): botão "Filtros" e foco na busca abrem ──
    if (!isDesktopView(page)) {
      // UI compacta: o botão "Filtros" existe também no mobile e abre a sheet
      await expect(filtersTrigger(page)).toHaveCount(1);
      await filtersTrigger(page).click();
      const sheet = filterPanel(page);
      await expect(sheet).toBeVisible();
      await expect(page.locator('#saved-plans-filter-sheet')).toBeVisible();
      await sheet.getByRole('button', { name: 'Fechar filtros' }).click();
      await expect(sheet).toBeHidden();

      // Foco/clique na busca também abre a sheet (após a janela anti-reabertura)
      await page.waitForTimeout(600);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await searchInput(page).click();
      await expect(sheet).toBeVisible();
      await sheet.getByRole('button', { name: 'Fechar filtros' }).click();
      await expect(sheet).toBeHidden();

      // "Limpar busca" continua clicável (gatilho ao lado não sobrepõe)
      await searchInput(page).fill('História');
      if ((await filterPanel(page).count()) > 0) {
        await page.keyboard.press('Escape');
        await expect(filterPanel(page)).toBeHidden();
      }
      const clearButton = page.getByRole('button', { name: 'Limpar busca' }).filter({ visible: true }).first();
      await expect(clearButton).toBeVisible();
      await page.waitForTimeout(600); // janela anti-reabertura da sheet (500ms)
      await clearButton.click(); // clique real: falha se outro elemento intercepta
      await expect(searchInput(page)).toHaveValue('');
    }

    // ── Cross-breakpoint: resize fecha sheet e página volta a rolar ──────
    await page.setViewportSize({ width: 390, height: 844 });
    await openFilterPanel(page);
    const mobileSheet = page.locator('[role="dialog"][aria-label="Filtros de planos de aula"]').filter({ visible: true });
    await expect(mobileSheet).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(mobileSheet).toBeHidden({ timeout: 5_000 });
    await expect
      .poll(() => page.evaluate(() => document.body.style.overflow), {
        message: 'a página deve voltar a rolar ao cruzar de volta para desktop',
        timeout: 5_000,
      })
      .not.toBe('hidden');

    // No desktop o painel não reabre sozinho: só pelo botão "Filtros"
    await expect(filterPanel(page)).toBeHidden({ timeout: 5_000 });
    await filtersTrigger(page).click();
    await expect(page.locator('#saved-plans-filter-popover')).toBeVisible({ timeout: 5_000 });

    // Voltar para mobile fecha o popover; sheet não reabre sozinha
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(filterPanel(page)).toBeHidden({ timeout: 5_000 });
  });

  test('8. Sort menu: ordenação no menu "Ordenar planos" -> seleção reflete na URL e no gatilho', async ({ page }) => {
    const sortTrigger = page.locator('#sort-select');
    await expect(sortTrigger).toContainText('Mais recentes');
    await sortTrigger.click();
    const az = page.getByRole('option', { name: 'A-Z' });
    await expect(az).toBeVisible();
    await expect(az).toHaveAttribute('aria-selected', 'false');
    await az.click();
    await expect(sortTrigger).toContainText('A-Z');
    await expect
      .poll(() => new URL(page.url()).searchParams.get('sort') ?? '', {
        message: 'sort selection must be reflected in the URL (useURLSync)',
        timeout: 5_000,
      })
      .toBe('az');
    // Reabre: a opção escolhida vem marcada
    await sortTrigger.click();
    await expect(page.getByRole('option', { name: 'A-Z' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
  });
});

// ── Porta de entrada: sem conta não se explora (2026-12-25) ────────────────

test.describe('Porta de entrada sem conta', () => {
  test('visitante vê só boas-vindas e conta, mesmo com dispensa antiga', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.addInitScript(() => {
      try { localStorage.setItem('docenteia_boas_vindas_vista', '1'); } catch (e) { /* noop */ }
    });
    await page.goto('/');

    await expect(page.getByRole('button', { name: 'Criar minha conta' })).toBeVisible({ timeout: BOOT_TIMEOUT_MS });
    await expect(page.getByRole('button', { name: 'Já tenho conta' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Explorar sem conta/i })).toHaveCount(0);
    await expect(navToSavedPlans(page)).toHaveCount(0);

    // Entrar abre o modal de conta; fechar volta para as boas-vindas.
    await page.getByRole('button', { name: 'Já tenho conta' }).click();
    await expect(page.getByRole('button', { name: 'Fechar diálogo' })).toBeVisible();
    await page.getByRole('button', { name: 'Fechar diálogo' }).click();
    await expect(page.getByRole('button', { name: 'Criar minha conta' })).toBeVisible();
    await expect(navToSavedPlans(page)).toHaveCount(0);

    await context.close();
  });
});
