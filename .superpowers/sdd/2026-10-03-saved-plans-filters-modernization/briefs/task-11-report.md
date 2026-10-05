DONE

Commits: ac0055f "Task 11: docs/filters (README + API) + Storybook config and filter component stories" (16 files: .storybook/ x4, docs/filters/ x2, 6 *.stories.jsx, package.json/lock, .gitignore, task-11-brief.md); report commit follows.

Test summary: `npm test` -> 622/626 pass (4 pre-existing `__tests__/ai-settings-provider.test.js` failures; baseline >= 622 held), `npm run build-storybook` -> succeeds (37 stories + 6 autodocs pages in `storybook-static/index.json`), runtime smoke of the built output via Playwright -> 9/9 stories render with 0 page/console errors (incl. preset modal open + mobile sheet).

Concerns:
- Storybook preview depends on the same CDNs as the app at runtime (Tailwind Play CDN + Google Fonts/Material Symbols via `.storybook/preview-head.html`); offline/blocked CDN renders stories unstyled (not broken). Tailwind config is extracted at build time from the root `index.html` `<script id="tailwind-config">` via a `virtual:` plugin in `.storybook/main.js` (single source of truth, no config copy).
- Cross-directory import: every story starts with `import '../../../../../.storybook/react-global.js'` so `window.React` exists before component modules evaluate (components use the global React UMD design). `preview.js` additionally side-effect-imports hooks -> context -> components in `src/filters-entry.js` order because `FilterSidebar`/`MobileFilterSheet` render bare `<FilterSection>`/`<FilterChip>`/`<FilterSidebar>` globals and `PresetModal` renders `<window.ModalBase>` (added `app/static/js/components/ModalBase.jsx` to preview after a runtime React #130 caught by the smoke test).
- `MobileFilterSheet` root is `fixed ... lg:hidden`; story uses `layout: fullscreen`, `viewport.defaultViewport: 'mobile1'` and a tiny decorator style override so it stays visible in desktop iframes.
- `storybook-static/` (6.74 MB build output) gitignored; `public/` copy disabled in `viteFinal` (previous build shipped 10.5 MB of legacy app into the Storybook output).
- Docs cite plan + task reports as sources: `docs/superpowers/specs/2026-10-03-saved-plans-filters-modernization-design.md` does not exist in the repo (referenced by the plan but never committed). The plan's own Task 11 wording mentions `docs/filters-modernization.md` + `CHANGELOG.md`; the brief's file list (docs/filters/README.md + API.md) was treated as authoritative.
- Storybook build warnings only (no failures): iframe chunk 1.24 MB > 500 kB warning; rollup notes `PresetModal` dynamic import is inlined because preview statically imports it (app behavior unaffected).
- Known limitations documented in docs/filters/README.md §7 per brief: bundle 85.29 kB raw / 23.21 kB gzip vs <15 kB constraint, 3 unpkg CDN bridge scripts, `public/` gitignored.
- `npm run storybook` (dev server) not exercised; only the production build + static serving were smoke-tested.
