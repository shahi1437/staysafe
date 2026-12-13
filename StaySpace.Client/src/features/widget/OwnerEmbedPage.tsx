import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ListingPhoto } from '../../components/ui/ListingPhoto';
import apiClient from '../../lib/apiClient';
import { taka } from '../../lib/apiHelpers';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { PropertySearchResult } from '../../types/property.types';

/** Shown inside an iframe on an owner's own website, so every link opens StaySpace in a new tab. */
export const OwnerEmbedPage: React.FC = () => {
  const { ownerId = '' } = useParams();
  usePageMeta('Listings', 'StaySpace listings', { noIndex: true });
  const { data, isLoading } = useQuery({
    queryKey: ['embed', ownerId],
    queryFn: async () => {
      const res = await apiClient.get('/client/search', {
        params: { ownerId, includeRelatedFallback: false, pageNumber: 1, pageSize: 12, sortBy: 'Newest' },
      });
      const items = (res.data?.data?.items ?? []) as (PropertySearchResult & { ownerId?: string })[];
      return items;
    },
  });

  return (
    <div className="min-h-screen bg-white p-3">
      {!isLoading && !data?.length && <p className="py-8 text-center text-sm text-slate-600">এখন কোনো বাসা খালি নেই।</p>}
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        {data?.map((p) => (
          <a
            key={p.id}
            href={`/property/${p.id}`}
            target="_blank"
            rel="noopener"
            className="overflow-hidden rounded-xl border border-slate-200 bg-white hover:border-teal-400"
          >
            <ListingPhoto src={p.coverImageUrl} alt={p.title} className="h-32 w-full object-cover" />
            <div className="p-3">
              <p className="truncate text-sm font-bold text-slate-800">{p.title}</p>
              <p className="truncate text-xs text-slate-600">
                {p.area}, {p.city}
              </p>
              <p className="mt-1 text-sm font-extrabold text-teal-700">{taka(p.baseRent)} / মাস</p>
            </div>
          </a>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">
        <a href="/" target="_blank" rel="noopener" className="font-semibold text-teal-700 hover:underline">
          StaySpace
        </a>{' '}
        দিয়ে চলছে
      </p>
    </div>
  );
};
