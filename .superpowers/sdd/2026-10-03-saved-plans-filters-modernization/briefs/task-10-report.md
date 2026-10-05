DONE_WITH_CONCERNS

Commits: 8e8a65c "Task 10: Feature flag + legacy bridge + Task 9 bug fixes" (42 files, includes task-10-brief.md); report commit follows.

Test summary: `npm test` -> 622/626 pass (4 pre-existing `__tests__/ai-settings-provider.test.js` failures; brief baseline >= 577/607; new `tests/feature-flags.test.js` 19/19), `npx playwright test filters` -> 22 passed / 4 skipped / 0 failed (`npm run test:e2e` -> 9 passed / 3 skipped, `npm run test:a11y` -> 13 passed / 1 skipped with 0 axe violations).

Concerns:
- Bundle size misses the `<15KB` constraint: `public/static/js/filters.bundle.js` is 85.29 kB raw / 23.21 kB gzip (Vite IIFE embedding FilterContext + 5 hooks + 9 filter components + PresetModal via `src/filters-entry.js`). Reported honestly; would need manual splitting or externalized components to shrink.
- `public/` is gitignored (`.gitignore:47`); the 16 new files under `public/static/js` (bundle, config/, context/, hooks/, components/filters/, views/SavedPlans.jsx) required `git add -f` and any future public/ build output will stay uncommitted unless force-added.
- Bridge/static entries depend on 3 unpkg CDN scripts with SRI (`@babel/standalone@8.0.5`, React 18.3.1 UMDs); offline or CDN-blocked environments cannot boot (root `index.html` and `public/index.html` alike).
- Contract reconciliation: `ActiveFiltersBar` clear-all was `filterCount > 1` while E2E flow 3 needs it visible with exactly 1 filter; changed component to `filterCount > 0` and updated `tests/components/filters/ActiveFiltersBar.test.jsx` ("hides clear all..." -> "shows clear all...") to match the E2E contract.
- Light-theme `--primary` changed `#1e9df1` -> `#135fbe` (and `--rgb-primary`) to pass WCAG 2.1 AA contrast (white-on-primary 2.94 -> 6.16; fixed 4 axe color-contrast failures). This tweaks the Task 6 design token — if the original hue is required, the alternative is darkening only the text-on-primary color instead.
- Mobile Escape/focus fixes verified under Playwright Pixel 5 emulation (tap does not move focus, activeElement stays BODY); not validated on a real device.
- 4 jest failures in `__tests__/ai-settings-provider.test.js` pre-date this task and were not touched.
- 4 E2E skips are by design in `tests/e2e/filters.spec.ts` (flows 2/3 use desktop-only UI -> skipped on mobile, flow 4 is mobile-viewport-only -> skipped on desktop, ActiveFiltersBar a11y desktop-only -> skipped on mobile), not regressions.
