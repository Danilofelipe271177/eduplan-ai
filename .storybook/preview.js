// .storybook/preview.js — monta o ambiente global que os módulos de
// app/static/js esperam (design UMD/IIFE do bundle de filtros).
//
// Ordem dos imports importa (mesma do src/filters-entry.js):
//   1. react-global  -> window.React ANTES da avaliação dos módulos.
//   2. hooks         -> window.useURLSync ANTES do FilterContext
//                       (o context captura window.useURLSync no eval).
//   3. context       -> window.FilterProvider/useFilters.
//   4. componentes   -> publicam window.FilterSection/FilterChip/etc. —
//                       FilterSidebar e MobileFilterSheet renderizam
//                       <FilterSection>/<FilterChip>/<FilterSidebar> como
//                       identificadores globais (sem import).
import './react-global.js';

// Tema visual do app (tokens shadcn/rgb + tokens dos filtros) e config do
// Tailwind Play CDN extraído do index.html (virtual module).
import '../app/static/styles.css';
import '../app/static/css/design-tokens.css';
import 'virtual:tailwind-browser-config';

import '../app/static/js/hooks/useURLSync.js';
import '../app/static/js/hooks/useMediaQuery.js';
import '../app/static/js/hooks/useRecentSearches.js';
import '../app/static/js/hooks/useFilterPresets.js';
import '../app/static/js/hooks/useFilters.js';

import '../app/static/js/context/FilterContext.jsx';

import '../app/static/js/components/filters/FilterSection.jsx';
import '../app/static/js/components/filters/FilterChip.jsx';
import '../app/static/js/components/filters/UnifiedSearchBar.jsx';
import '../app/static/js/components/filters/ActiveFiltersBar.jsx';
import '../app/static/js/components/filters/FilterSidebar.jsx';
import '../app/static/js/components/filters/VirtualizedPlanList.jsx';
// PresetModal renderiza <window.ModalBase> (componente global do app).
import '../app/static/js/components/ModalBase.jsx';
import '../app/static/js/components/filters/PresetModal.jsx';
import '../app/static/js/components/filters/SavedFilterPresets.jsx';
import '../app/static/js/components/filters/MobileFilterSheet.jsx';

export const parameters = {
  layout: 'centered',
  controls: { expanded: true },
  options: {
    storySort: {
      order: ['Filters'],
    },
  },
};
