import { useFilters as useFiltersContext } from '../context/FilterContext';

export function useFilters() {
  return useFiltersContext();
}

if (typeof window !== 'undefined') {
  window.useFilters = useFilters;
}