import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// ────────────────────────────────────────────────────────────────────────────
// Task 9 — A11y audit (axe-core, WCAG 2.1 AA) + 7 critical E2E flows for the
// modernized "Meus Planos de Aula" filters.
//
// Entry point: the Vite dev server. The repo root `index.html` is a Vite
// shell; the real legacy app mounts through the legacy bridge at
// `/?legacy=1`. openApp() probes `/?legacy=1` first and falls back to `/`,
// so the suite keeps working once the feature flag + bridge wiring (Task 10)
// makes the root entry render the app directly.
// ────────────────────────────────────────────────────────────────────────────

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const BOOT_TIMEOUT_MS = 20_000;

const APP_CRASH_MSG =
  'The "Meus Planos de Aula" view did not render. SavedPlans requires the modern filter stack at runtime: ' +
  'window.NEW_FILTERS_ENABLED === true, window.FilterProvider/useFilters and the filter component scripts. ' +
  'That wiring is Task 10 (feature flag + legacy bridge). See task-9-report.md.';

const APP_BOOT_MSG =
  'App shell never booted (tried /?legacy=1 and /). Expected a visible nav button "Planos". ' +
  'The Vite legacy bridge must mount the full legacy app (React, Babel, view scripts). See task-9-report.md.';

// ── Locators ────────────────────────────────────────────────────────────────

const searchInput = (page: Page) =>
  page.getByPlaceholder('Buscar por tema, disciplina, série ou habilidade...');

const planList = (page: Page) =>
  page.getByRole('list', { name: 'Lista de planos de aula' });

const planCards = (page: Page) => planList(page).getByRole('listitem');

const activeFiltersBar = (page: Page) =>
  page.getByRole('region', { name: 'Filtros ativos' });

const disciplineChip = (page: Page, discipline: string) =>
  page.getByRole('checkbox', { name: new RegExp(`^Disciplina ${discipline}`) }).first();

const suggestionsList = (page: Page) => page.locator('#search-suggestions');

const savePresetButton = (page: Page) =>
  page.getByRole('button', { name: 'Salvar filtros atuais como predefinição' }).first();

const presetDialog = (page: Page) => page.getByRole('dialog', { name: 'Salvar predefinição' });

const filterTrigger = (page: Page) => page.getByRole('button', { name: 'Abrir filtros' });

// Desktop (≥1024px): inline panel (FilterSidebar variant="panel") → div with
// aria-label="Filtros de planos de aula" (NO role — not a landmark).
// Mobile/Tablet (<1024px): bottom sheet (MobileFilterSheet) → role=dialog with
// aria-label="Filtros de planos de aula", aria-modal="true", lg:hidden.
// Due to media query hydration, both may exist in DOM simultaneously; we select
// by aria-label + visibility per viewport.
const filterPanel = (page: Page) => {
  const isDesktop = isDesktopView(page);
  // Inline panel has no role; sheet has role=dialog. Both have aria-label.
  // Filter by visibility to handle hydration overlap.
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

/**
 * useURLSync serializes filter state and drops unrelated query params, which
 * removes the dev-only `legacy=1` bridge flag. Re-add it so reload / new-tab
 * navigations still mount the app under the Vite dev server.
 */
function withLegacyFlag(url: string): string {
  const u = new URL(url);
  u.searchParams.set('legacy', '1');
  return u.toString();
}

async function openApp(page: Page): Promise<void> {
  const attempts = [
    { entry: '/?legacy=1', timeout: BOOT_TIMEOUT_MS },
    { entry: '/', timeout: 5_000 },
  ];
  for (const { entry, timeout } of attempts) {
    await page.goto(entry);
    const booted = await navToSavedPlans(page)
      .waitFor({ state: 'visible', timeout })
      .then(() => true)
      .catch(() => false);
    if (booted) return;
  }
  await expect(navToSavedPlans(page), APP_BOOT_MSG).toBeVisible({ timeout: 2_000 });
}

async function openSavedPlans(page: Page, opts: { freshLoad?: boolean } = {}): Promise<void> {
  if (opts.freshLoad !== false) await openApp(page);
  await navToSavedPlans(page).click();
  await expect(page.getByRole('heading', { name: 'Meus Planos de Aula' }), APP_CRASH_MSG).toBeVisible({
    timeout: BOOT_TIMEOUT_MS,
  });
  await expect(searchInput(page), APP_CRASH_MSG).toBeVisible({ timeout: BOOT_TIMEOUT_MS });
}

/**
 * Abre o painel de filtros conforme o breakpoint:
 * - Desktop (≥1024px): painel inline SEMPRE visível — aguarda aparecer (pode haver
 *   delay na avaliação do useMediaQuery + isBundleLoaded no primeiro render).
 * - Mobile/Tablet (<1024px): clica no gatilho "Abrir filtros" e aguarda a sheet.
 *   O painel inline NÃO é renderizado em <1024px (guarda isDesktop no SavedPlans),
 *   então não há risco de pegar o errado — .filter({ visible: true }) no locator
 *   já garante que só casamos o painel visível.
 */
async function openFilterPanel(page: Page) {
  const panel = filterPanel(page);
  // Desktop: painel inline deve estar visível (sem gatilho). Aguarda até aparecer.
  if (isDesktopView(page)) {
    await expect(panel).toBeVisible({ timeout: 15_000 });
    return panel;
  }
  // Mobile/Tablet: se já há painel visível (sheet aberta), retorna
  if ((await panel.count()) > 0) return panel;
  // Caso contrário, clica no gatilho
  await filterTrigger(page).click();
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
    // o painel foi aberto por esta função — fecha nas duas viewports
    await page.keyboard.press('Escape');
    if (!isDesktopView(page)) {
      // Desktop: painel inline NÃO fecha — só fecha sheet mobile/tablet
      await expect(filterPanel(page)).toBeHidden();
    }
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

  test('UnifiedSearchBar has 0 violations (suggestions open)', async ({ page }) => {
    await searchInput(page).click();
    await searchInput(page).fill('Geo');
    await expect(suggestionsList(page)).toBeVisible();
    await expect(page.getByRole('option').first()).toBeVisible();
    await auditPage(page, 'UnifiedSearchBar', [
      'input[placeholder^="Buscar"]',
      '#search-suggestions',
      'button[aria-label="Limpar busca"]',
    ]);
  });

  test('FilterPanel has 0 violations', async ({ page }) => {
    await openFilterPanel(page);
    await expect(disciplineChip(page, 'Geografia')).toBeVisible();
    // Desktop: inline panel (sem role), Mobile: sheet (role=dialog)
    const panelLocator = isDesktopView(page)
      ? '[aria-label="Filtros de planos de aula"]'
      : '[role="dialog"][aria-label="Filtros de planos de aula"]';
    await auditPage(page, 'FilterPanel', [panelLocator]);
  });

  test('ActiveFiltersBar has 0 violations', async ({ page }) => {
    test.skip(isMobileView(page), 'ActiveFiltersBar is only rendered on desktop/tablet layouts');
    await openFilterPanel(page);
    await disciplineChip(page, 'Geografia').click();
    if (isDesktopView(page)) {
      // Desktop: painel inline NÃO fecha ao selecionar chip
      // Não fazemos expect(filterPanel(page)).toBeHidden()
    } else {
      // Tablet: sheet fecha (comportamento anterior do drawer)
      await page.keyboard.press('Escape');
      await expect(filterPanel(page)).toBeHidden();
    }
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
    await expect(planList(page)).toBeVisible();
    expect(await planCards(page).count()).toBeGreaterThan(1);
    await auditPage(page, 'VirtualizedPlanList', ['[aria-label="Lista de planos de aula"]']);
  });
});

// ── 7 critical E2E flows ──────────────────────────────────────────────────

test.describe('E2E Critical Flows', () => {
  test.beforeEach(async ({ page }) => {
    await openSavedPlans(page);
  });

  test('1. Search & Suggestions: type in search -> suggestions appear -> select discipline -> results filter', async ({ page }) => {
    const initialCount = await planCards(page).count();
    expect(initialCount, 'seeded plans expected in the virtualized list').toBeGreaterThan(1);

    await searchInput(page).click();
    await searchInput(page).fill('Geo');

    await expect(suggestionsList(page), 'listbox must open while typing').toBeVisible();
    await page.getByRole('option', { name: 'Geografia', exact: true }).click();

    await expect(searchInput(page)).toHaveValue('Geografia');
    await expect(suggestionsList(page)).toBeHidden();

    if (isDesktopView(page)) {
      await openFilterPanel(page);
      await expect(disciplineChip(page, 'Geografia')).toHaveAttribute('aria-checked', 'true');
      await expect(activeFiltersBar(page)).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Remover filtro Disciplina: Geografia' })
      ).toBeVisible();
      // Desktop: painel inline NÃO fecha — não chamamos expect(filterPanel(page)).toBeHidden()
    }

    await expect
      .poll(async () => planCards(page).count(), {
        message: 'selecting a discipline suggestion must filter the plan list',
        timeout: 5_000,
      })
      .toBeLessThan(initialCount);
  });

  test('2. Multi-select + URL persistence: select 2 disciplines -> URL updates -> reload keeps state', async ({ page }) => {
    test.skip(isMobileView(page), 'multi-select fica no painel de filtros');

    await openFilterPanel(page);
    const geo = disciplineChip(page, 'Geografia');
    const cien = disciplineChip(page, 'Ciências');
    await geo.click({ modifiers: ['ControlOrMeta'] });
    await cien.click({ modifiers: ['ControlOrMeta'] });
    await expect(geo).toHaveAttribute('aria-checked', 'true');
    await expect(cien).toHaveAttribute('aria-checked', 'true');

    await expect
      .poll(() => new URL(page.url()).searchParams.get('disc') ?? '', {
        message: 'URL must reflect the selected disciplines (useURLSync -> history.pushState)',
        timeout: 5_000,
      })
      .toBe('Geografia,Ciências');

    await page.goto(withLegacyFlag(page.url()));
    await openSavedPlans(page, { freshLoad: false });
    await openFilterPanel(page); // o reload desmonta o painel — reabre para afirmar o estado

    await expect(geo, 'discipline selection must survive a reload (URL -> state)').toHaveAttribute(
      'aria-checked',
      'true'
    );
    await expect(cien).toHaveAttribute('aria-checked', 'true');
  });

  test('3. Preset save/load: configure filters -> save preset -> load preset -> state restored', async ({ page }) => {
    test.skip(isMobileView(page), 'preset save/load fica no painel de filtros');

    await openFilterPanel(page);
    const geo = disciplineChip(page, 'Geografia');
    await geo.click();
    await expect(geo).toHaveAttribute('aria-checked', 'true');

    await savePresetViaUI(page, 'Preset E2E Task 9');
    await expect(
      page.getByRole('button', { name: 'Carregar predefinição Preset E2E Task 9' }).first(),
      'saved preset must be listed with a load action'
    ).toBeVisible();

    // Desktop: painel inline NÃO fecha ao salvar preset — não precisamos fechar
    // Mobile/Tablet: sheet fecha via savePresetViaUI (Escape)

    await activeFiltersBar(page).getByRole('button', { name: 'Limpar todos os filtros' }).click();

    await openFilterPanel(page);
    await expect(geo).toHaveAttribute('aria-checked', 'false');

    await page.getByRole('button', { name: 'Carregar predefinição Preset E2E Task 9' }).first().click();
    await expect(geo, 'loading the preset must restore the saved discipline selection').toHaveAttribute(
      'aria-checked',
      'true'
    );
  });

  test('4. Mobile bottom sheet: open sheet -> select filter -> close -> list updates', async ({ page }) => {
    test.skip(!isMobileView(page), 'Bottom sheet flow only runs on the mobile viewport (390x844)');

    const before = await planCards(page).count();
    expect(before).toBeGreaterThan(1);

    const sheet = await openFilterPanel(page);
    const geo = sheet.getByRole('checkbox', { name: /^Disciplina Geografia/ });
    await geo.click();
    await expect(geo).toHaveAttribute('aria-checked', 'true');

    await sheet.getByRole('button', { name: 'Fechar filtros' }).click();
    await expect(sheet).toBeHidden();

    await expect
      .poll(async () => planCards(page).count(), {
        message: 'closing the sheet must leave the filtered list applied',
        timeout: 5_000,
      })
      .toBeLessThan(before);
    await expect(planCards(page).first()).toContainText('Geografia');
  });

  test('5. Keyboard navigation: "/" focuses search, Tab navigates, Alt+1 loads preset', async ({ page }) => {
    // "/" focuses the search box
    await page.keyboard.press('/');
    await expect(searchInput(page)).toBeFocused();

    // Tab moves focus out of the search box
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => ({
      tag: document.activeElement?.tagName ?? '',
      isSearch: document.activeElement === document.querySelector('input[placeholder^="Buscar"]'),
    }));
    expect(focus.isSearch, 'Tab must move focus away from the search input').toBe(false);
    expect(['INPUT', 'BUTTON', 'A', 'SELECT', 'TEXTAREA']).toContain(focus.tag);

    // Arrange: a preset bound to Alt+1, with a known search term
    await searchInput(page).fill('História');
    await savePresetViaUI(page, 'Atalho E2E', 1);

    // Observe: search is empty, then Alt+1 restores it from the preset
    await searchInput(page).fill('');
    await expect(searchInput(page)).toHaveValue('');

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

    const sharedUrl = withLegacyFlag(page.url());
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

  test('7. Breakpoint routing: desktop inline panel + trigger abre popover; mobile sheet opens/closes via trigger; crossing breakpoint closes sheet and page scrolls', async ({ page }) => {
    // ── Desktop (≥1024px) ──────────────────────────────────────────────
    if (isDesktopView(page)) {
      // Painel inline SEMPRE visível
      const panel = filterPanel(page);
      await expect(panel).toBeVisible();

      // Gatilho "Abrir filtros" existe e aponta para o popover
      const trigger = filterTrigger(page);
      await expect(trigger).toBeVisible();
      await expect(trigger).toHaveAttribute('aria-controls', 'saved-plans-filter-popover');

      // Popover abre/fecha via gatilho
      await trigger.click();
      await expect(page.locator('#saved-plans-filter-popover')).toBeVisible();
      await trigger.click();
      await expect(page.locator('#saved-plans-filter-popover')).toHaveCount(0);
    }

    // ── Mobile/Tablet (<1024px) ────────────────────────────────────────
    if (!isDesktopView(page)) {
      // Gatilho "Abrir filtros" existe e tem aria-controls="saved-plans-filter-sheet"
      const trigger = filterTrigger(page);
      await expect(trigger).toBeVisible();
      await expect(trigger).toHaveAttribute('aria-controls', 'saved-plans-filter-sheet');

      // Sheet abre ao clicar no gatilho
      await trigger.click();
      const sheet = filterPanel(page);
      await expect(sheet).toBeVisible();

      // Sheet fecha ao clicar no botão "Fechar filtros"
      await sheet.getByRole('button', { name: 'Fechar filtros' }).click();
      await expect(sheet).toBeHidden();

      // C1 — gatilho × "Limpar busca" não se sobrepõem (teste apenas em <1024px,
      // pois no desktop o gatilho ancora o popover fora do input)
      await searchInput(page).fill('História');
      const clearButton = page.getByRole('button', { name: 'Limpar busca' });
      await expect(clearButton).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const clearBox = await clearButton.boundingBox();
      const triggerBox = await trigger.boundingBox();
      expect(clearBox, '"Limpar busca" deve ter bounding box').not.toBeNull();
      expect(triggerBox, 'gatilho "Abrir filtros" deve ter bounding box').not.toBeNull();
      const [left, right] =
        clearBox!.x <= triggerBox!.x ? [clearBox!, triggerBox!] : [triggerBox!, clearBox!];
      expect(
        left.x + left.width <= right.x,
        `gatilho e "Limpar busca" não podem se sobrepor ` +
          `(clear=${JSON.stringify(clearBox)}, trigger=${JSON.stringify(triggerBox)})`
      ).toBe(true);
      await clearButton.click(); // clique real: falha se outro elemento intercepta
      await expect(searchInput(page)).toHaveValue('');
    }

    // ── Cross-breakpoint: resize fecha sheet e página volta a rolar ──────
    // Começa em mobile com sheet aberta
    await page.setViewportSize({ width: 390, height: 844 });
    await openFilterPanel(page);
    const mobileSheet = page.locator('[role="dialog"][aria-label="Filtros de planos de aula"]').filter({ visible: true });
    await expect(mobileSheet).toBeVisible(); // sheet aberta

    // Cruza para desktop
    await page.setViewportSize({ width: 1280, height: 720 });
    // Sheet (dialog) deve fechar
    await expect(mobileSheet).toBeHidden({ timeout: 5_000 });

    // Página volta a rolar (a sheet travava document.body.style.overflow = 'hidden')
    await expect
      .poll(() => page.evaluate(() => document.body.style.overflow), {
        message: 'a página deve voltar a rolar ao cruzar de volta para desktop',
        timeout: 5_000,
      })
      .not.toBe('hidden');

    // Painel inline desktop AGORA visível (sem role, isBundleLoaded pode demorar)
    const desktopPanel = page.locator('[aria-label="Filtros de planos de aula"]').filter({ visible: true });
    await expect(desktopPanel).toBeVisible({ timeout: 15_000 });

    // ── Voltar para mobile: sheet NÃO reabre automaticamente ─────────────
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(filterPanel(page)).toBeHidden(); // continua fechado até o usuário clicar
  });
});