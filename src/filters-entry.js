// src/filters-entry.js — Task 10 (Bug 5): entry único do bundle de filtros.
//
// Este arquivo é montado pelo vite.filters.config.js como
// public/static/js/filters.bundle.js (IIFE clássica, sem code-split).
// React/ReactDOM NÃO são embutidos: ficam externos e resolvem para os UMD
// globais (React 18.3.1) já carregados pelo index.html.
//
// Ordem importa:
//  1. config/featureFlags -> window.NEW_FILTERS_ENABLED ANTES de qualquer
//     módulo que leia a flag.
//  2. hooks/* -> window.useURLSync/useFilters/... ANTES do FilterContext
//     (que captura window.useURLSync no eval do módulo).
//  3. context/FilterContext -> window.FilterProvider/window.useFilters.
//  4. PresetModal ANTES de SavedFilterPresets (lê window.PresetModal no eval).
//  5. FilterPopover DEPOIS de FilterSidebar (monta <FilterSidebar> no render)
//     e ANTES de MobileFilterSheet — publica window.FilterPopover antes de
//     SavedPlans montar.
//
// Os componentes publicam window.* e também são resolvidos por identificador
// global em tempo de render (ex.: <FilterSection> dentro de FilterSidebar),
// por isso o bundle precisa carregar todos antes de SavedPlans montar.

import '../app/static/js/config/featureFlags.js';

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
import '../app/static/js/components/filters/FilterPopover.jsx';
import '../app/static/js/components/filters/VirtualizedPlanList.jsx';
import '../app/static/js/components/filters/PresetModal.jsx';
import '../app/static/js/components/filters/SavedFilterPresets.jsx';
import '../app/static/js/components/filters/MobileFilterSheet.jsx';
