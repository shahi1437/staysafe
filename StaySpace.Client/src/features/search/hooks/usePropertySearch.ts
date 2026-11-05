import { useQuery } from '@tanstack/react-query';
import { useSearchStore } from '../../../store/searchStore';
import { searchProperties } from '../services/searchApi';

export function usePropertySearch() {
  const filter = useSearchStore((s) => s.filter);

  const query = useQuery({
    queryKey: ['properties', 'search', filter],
    queryFn: () => searchProperties(filter),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  return query;
}

