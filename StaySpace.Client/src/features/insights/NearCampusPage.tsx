import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Map as MapIcon, MapPin } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ListingPhoto } from '../../components/ui/ListingPhoto';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { CAMPUSES } from '../../data/campuses';
import { usePageMeta } from '../../hooks/usePageMeta';
import { taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';
import { useSearchStore } from '../../store/searchStore';
import { NotFoundPage } from '../legal/NotFoundPage';
import { searchProperties } from '../search/services/searchApi';

const RADIUS_KM = 6;

export const NearCampusPage: React.FC = () => {
  const { campus: slug = '' } = useParams();
  const campus = CAMPUSES.find((c) => c.slug === slug.toLowerCase());
  return campus ? <NearCampus key={campus.slug} campus={campus} /> : <NotFoundPage />;
};

const NearCampus: React.FC<{ campus: (typeof CAMPUSES)[number] }> = ({ campus }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const navigate = useNavigate();
  const setFilter = useSearchStore((s) => s.setFilter);
  const near = { latitude: campus.latitude, longitude: campus.longitude, radiusKm: RADIUS_KM, sortBy: 'Nearest', pageNumber: 1 } as const;
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['properties', 'campus', campus.slug],
    queryFn: () => searchProperties({ ...near, pageSize: 24 }),
  });
  const items = data?.items ?? [];
  const title = isBn ? `${campus.short} এর কাছে মেস, সিট ও বাসা` : `Mess seats and homes near ${campus.short}`;
  usePageMeta(
    title,
    isBn
      ? `${campus.bnName} থেকে ${RADIUS_KM} কিলোমিটারের মধ্যে খালি মেস, হোস্টেল সিট, রুম ও ফ্ল্যাট। দালাল ছাড়া।`
      : `Available mess seats, hostels, rooms and flats within ${RADIUS_KM} km of ${campus.name}. No broker.`,
    { noIndex: Boolean(data) && items.length === 0 },
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={title}>
        {isBn ? `${campus.bnName} থেকে কাছের বাসা আগে দেখানো হচ্ছে।` : `Closest to ${campus.name} first.`}
      </PageIntro>
      <div className="mb-8 flex flex-wrap items-center gap-2">
        {CAMPUSES.map((c) => (
          <Link
            key={c.slug}
            to={`/near/${c.slug}`}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${c.slug === campus.slug ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'}`}
          >
            {c.short}
          </Link>
        ))}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setFilter({ ...near, query: undefined });
            navigate('/search');
          }}
        >
          <MapIcon className="h-4 w-4" /> {isBn ? 'ম্যাপে দেখুন' : 'See on the map'}
        </Button>
      </div>
      {isLoading ? (
        <Loading />
      ) : data?.apiOffline ? (
        <ErrorNote error={new Error()} onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyNote>
          {isBn ? 'এখন কাছাকাছি কোনো বাসা খালি নেই। ' : 'Nothing is available nearby right now. '}
          <Link to="/roommates" className="font-bold text-teal-700 hover:underline">
            {isBn ? 'রুমমেট খুঁজুন' : 'Find a roommate'}
          </Link>
        </EmptyNote>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <Link key={p.id} to={`/property/${p.id}`} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white hover:border-teal-400">
              <ListingPhoto src={p.coverImageUrl} alt={p.title} className="h-44 w-full object-cover" />
              <div className="p-4">
                <p className="truncate font-bold text-slate-800 group-hover:text-teal-700">{p.title}</p>
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 shrink-0" /> {p.area}
                  {p.distanceKm != null && ` · ${p.distanceKm} km`}
                </p>
                <p className="mt-2 text-lg font-extrabold text-teal-700">
                  {taka(p.baseRent)}
                  <span className="text-xs font-medium text-slate-500">{isBn ? ' / মাস' : ' / month'}</span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
