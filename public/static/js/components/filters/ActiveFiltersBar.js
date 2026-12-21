"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
const {
  useMemo,
  useCallback
} = React;
const SORT_LABELS = {
  recentes: 'Recentes',
  antigos: 'Antigos',
  az: 'A-Z',
  za: 'Z-A',
  disciplina: 'Por disciplina',
  serie: 'Por série'
};
const PERIOD_LABELS = {
  todos: 'Todos',
  hoje: 'Hoje',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  mes: 'Este mês',
  custom: 'Personalizado'
};
function ActiveFiltersBar({
  filters,
  onRemoveFilter,
  onClearAll,
  totalResults,
  totalPlans
}) {
  const activeFilters = useMemo(() => {
    const items = [];
    if (filters.search && filters.search.trim()) {
      items.push({
        key: 'search',
        filterKey: 'search',
        category: 'Busca',
        label: 'Busca',
        value: filters.search.trim(),
        display: `Busca: "${filters.search.trim()}"`,
        ariaLabel: `Remover filtro Busca: ${filters.search.trim()}`
      });
    }
    if (filters.disciplines && filters.disciplines.length > 0) {
      filters.disciplines.forEach((disc, index) => {
        items.push({
          key: `disciplines-${index}`,
          filterKey: 'disciplines',
          category: 'Disciplina',
          label: 'Disciplina',
          value: disc,
          display: `Disciplina: ${disc}`,
          ariaLabel: `Remover filtro Disciplina: ${disc}`
        });
      });
    }
    if (filters.classes && filters.classes.length > 0) {
      filters.classes.forEach((cls, index) => {
        items.push({
          key: `classes-${index}`,
          filterKey: 'classes',
          category: 'Turma',
          label: 'Turma',
          value: cls,
          display: `Turma: ${cls}`,
          ariaLabel: `Remover filtro Turma: ${cls}`
        });
      });
    }
    if (filters.sort && filters.sort !== 'recentes') {
      items.push({
        key: 'sort',
        filterKey: 'sort',
        category: 'Ordenação',
        label: 'Ordenação',
        value: filters.sort,
        display: `Ordenação: ${SORT_LABELS[filters.sort] || filters.sort}`,
        ariaLabel: `Remover filtro Ordenação: ${SORT_LABELS[filters.sort] || filters.sort}`
      });
    }
    if (filters.period && filters.period !== 'todos') {
      const periodLabel = PERIOD_LABELS[filters.period] || filters.period;
      items.push({
        key: 'period',
        filterKey: 'period',
        category: 'Período',
        label: 'Período',
        value: filters.period,
        display: `Período: ${periodLabel}`,
        ariaLabel: `Remover filtro Período: ${periodLabel}`
      });
    }
    return items;
  }, [filters]);
  const filterCount = activeFilters.length;
  const showClearAll = filterCount > 0;
  const handleRemove = useCallback(filter => {
    onRemoveFilter(filter.filterKey, filter.value);
  }, [onRemoveFilter]);
  const resultsText = useMemo(() => {
    const plural = totalPlans !== 1 ? 's' : '';
    return `Exibindo ${totalResults} de ${totalPlans} plano${plural}`;
  }, [totalResults, totalPlans]);
  if (filterCount === 0) {
    return null;
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap md:flex-nowrap items-center gap-2 w-full min-w-0",
    role: "region",
    "aria-label": "Filtros ativos"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap items-center gap-2 flex-1 min-w-0",
    role: "group",
    "aria-label": "Filtros aplicados"
  }, activeFilters.map(filter => /*#__PURE__*/React.createElement("button", {
    key: filter.key,
    type: "button",
    onClick: () => handleRemove(filter),
    className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full h-11 min-h-[48px] md:min-h-[44px] bg-[var(--primary-container,#CCFBF1)] text-[var(--on-primary-container,#0B3B33)] text-xs font-semibold border border-transparent shadow-xs transition-all duration-200 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus-visible:ring-2 focus-visible:ring-[#0F766E] cursor-pointer whitespace-nowrap shrink-0",
    "aria-label": filter.ariaLabel
  }, /*#__PURE__*/React.createElement("span", {
    className: "truncate max-w-[160px]"
  }, filter.display), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] flex-shrink-0 leading-none",
    role: "img",
    "aria-label": "remover"
  }, "close")))), showClearAll && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClearAll,
    className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full h-11 min-h-[48px] md:min-h-[44px] bg-transparent text-[var(--on-primary-container,#0B3B33)] text-xs font-semibold border border-[var(--primary-container,#CCFBF1)] transition-all duration-200 hover:bg-[var(--primary-container,#CCFBF1)] hover:text-[var(--on-primary-container,#0B3B33)] focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus-visible:ring-2 focus-visible:ring-[#DC2626] cursor-pointer whitespace-nowrap shrink-0 ml-auto md:ml-0",
    "aria-label": "Limpar todos os filtros"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[16px] flex-shrink-0"
  }, "clear_all"), /*#__PURE__*/React.createElement("span", null, "Limpar tudo")), /*#__PURE__*/React.createElement("div", {
    className: "ml-auto md:ml-0 flex items-center shrink-0",
    "aria-live": "polite",
    "aria-atomic": "true",
    role: "status"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-xs font-medium text-muted-foreground whitespace-nowrap"
  }, resultsText)));
}
if (typeof window !== 'undefined') {
  window.ActiveFiltersBar = ActiveFiltersBar;
}
var _default = exports.default = ActiveFiltersBar;
