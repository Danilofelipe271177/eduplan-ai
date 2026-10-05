// app/static/js/config/featureFlags.js — Task 10 feature flag.
// NEW_FILTERS_ENABLED decide se "Meus Planos de Aula" usa a pilha moderna de
// filtros (FilterProvider + componentes de components/filters) ou o DOM legado.
//
// Resolução (em ordem de precedência):
//   1. query param ?new_filters=0 | 1  (override explícito, p/ E2E e QA)
//   2. localStorage 'new_filters' = '0' | '1'
//   3. default: true
//
// O valor é também publicado em window.NEW_FILTERS_ENABLED porque os scripts
// text/babel (public/index.html) e o bundle filters.bundle.js leem a flag do
// window — não há como eles importarem este módulo ESM diretamente.
function resolveNewFiltersEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.has('new_filters')) {
      var v = params.get('new_filters');
      return v !== '0' && v !== 'false';
    }
    var stored = window.localStorage.getItem('new_filters');
    if (stored === '0' || stored === 'false') return false;
    if (stored === '1' || stored === 'true') return true;
  } catch (e) {
    // localStorage indisponível (sandbox/SSR) — segue o default.
  }
  return true;
}

export const NEW_FILTERS_ENABLED = resolveNewFiltersEnabled();

if (typeof window !== 'undefined') {
  window.NEW_FILTERS_ENABLED = NEW_FILTERS_ENABLED;
}
