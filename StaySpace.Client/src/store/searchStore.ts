import { create } from 'zustand';
import type { PropertySearchFilter } from '../types/property.types';

interface SearchStore {
  filter: PropertySearchFilter;
  setFilter: (partial: Partial<PropertySearchFilter>) => void;
  resetFilter: () => void;
}

const DEFAULT_FILTER: PropertySearchFilter = {
  pageNumber: 1,
  pageSize: 24,
};

export const useSearchStore = create<SearchStore>((set) => ({
  filter: DEFAULT_FILTER,
  setFilter: (partial) =>
    set((state) => ({
      filter: { ...state.filter, ...partial, pageNumber: partial.pageNumber ?? 1 },
    })),
  resetFilter: () => set({ filter: DEFAULT_FILTER }),
}));

