import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardBody } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { getData, RENTAL_TARGET_LABELS, taka } from '../../lib/apiHelpers';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18nStore } from '../../store/i18nStore';
import type { RentIndexRow } from '../../types/community.types';

export const useRentIndex = (area?: string) =>
  useQuery({
    queryKey: ['rent-index', area ?? ''],
    queryFn: () => getData<RentIndexRow[]>('/client/insights/rent-index', area ? { area } : undefined),
    staleTime: 5 * 60_000,
  });

export const RentIndexPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const [search, setSearch] = React.useState('');
  const { data, isLoading, isError, error, refetch } = useRentIndex();
  usePageMeta(
    isBn ? 'এলাকাভিত্তিক গড় ভাড়া' : 'Average rent by area',
    isBn ? 'কোন এলাকায় ফ্ল্যাট, রুম ও সিটের গড় ভাড়া কত, তা দেখুন।' : 'See average rents for flats, rooms and seats by area.',
  );

  const term = search.trim().toLowerCase();
  const rows = (data ?? []).filter((r) => !term || `${r.area} ${r.city}`.toLowerCase().includes(term));

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'কোন এলাকায় ভাড়া কত?' : 'What does rent cost in each area?'}>
        {isBn
          ? 'StaySpace-এ প্রকাশিত বাসাগুলোর ভাড়া থেকে হিসাব করা। যেখানে ৫টির কম বাসা আছে, সেখানে গড় দেখানো হয় না।'
          : 'Worked out from listings on StaySpace. No average is shown where there are fewer than 5 listings.'}
      </PageIntro>
      <div className="mb-6 max-w-sm">
        <Input
          id="index-search"
          aria-label={isBn ? 'এলাকা খুঁজুন' : 'Find an area'}
          placeholder={isBn ? 'এলাকা বা শহরের নাম' : 'Area or city'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : rows.length === 0 ? (
        <EmptyNote>{isBn ? 'কোনো এলাকা পাওয়া যায়নি।' : 'No areas found.'}</EmptyNote>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {rows.map((row) => (
            <RentIndexCard key={`${row.area}|${row.city}|${row.rentalTarget}`} row={row} isBn={isBn} linkArea />
          ))}
        </div>
      )}
    </div>
  );
};

const monthName = (month: string, isBn: boolean) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { month: 'short' });

export const RentIndexCard: React.FC<{ row: RentIndexRow; isBn: boolean; linkArea?: boolean }> = ({ row, isBn, linkArea }) => {
  const months = row.trend.filter((point) => point.averageRent != null);
  const highest = Math.max(...months.map((point) => point.averageRent!), 1);

  return (
    <Card>
      <CardBody className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            {linkArea ? (
              <Link to={`/area/${encodeURIComponent(row.area)}`} className="font-bold text-slate-800 hover:text-teal-700">
                {row.area}, {row.city}
              </Link>
            ) : (
              <p className="font-bold text-slate-800">
                {row.area}, {row.city}
              </p>
            )}
            <p className="text-sm text-slate-600">
              {RENTAL_TARGET_LABELS[row.rentalTarget]?.[isBn ? 'bn' : 'en'] ?? row.rentalTarget}
              {' · '}
              {isBn ? `${row.sampleSize}টি বাসা` : `${row.sampleSize} listing${row.sampleSize === 1 ? '' : 's'}`}
            </p>
          </div>
          {row.hasEnoughData && row.averageRent != null && (
            <div className="text-right">
              <p className="text-xl font-extrabold text-teal-700">{taka(row.averageRent)}</p>
              <p className="text-xs text-slate-500">{isBn ? 'গড়, প্রতি মাসে' : 'average per month'}</p>
            </div>
          )}
        </div>

        {!row.hasEnoughData ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            {isBn ? 'অপর্যাপ্ত ডেটা। ৫টি বাসা হলে গড় দেখানো হবে।' : 'Not enough data yet. An average appears at 5 listings.'}
          </p>
        ) : (
          <>
            {row.lowestRent != null && row.highestRent != null && (
              <p className="text-sm text-slate-600">
                {isBn ? 'সবচেয়ে কম' : 'Lowest'} {taka(row.lowestRent)} · {isBn ? 'সবচেয়ে বেশি' : 'Highest'} {taka(row.highestRent)}
              </p>
            )}
            {months.length >= 2 ? (
              <div>
                <p className="mb-2 text-xs font-semibold text-slate-500">
                  {isBn ? 'মাস অনুযায়ী নতুন বাসার গড় ভাড়া' : 'Average rent of new listings, by month'}
                </p>
                <ul className="space-y-1.5">
                  {months.map((point) => (
                    <li key={point.month} className="grid grid-cols-[3rem_1fr_4.5rem] items-center gap-2 text-xs text-slate-600">
                      <span>{monthName(point.month, isBn)}</span>
                      <span className="h-2 rounded-full bg-slate-100">
                        <span className="block h-2 rounded-full bg-teal-600" style={{ width: `${(point.averageRent! / highest) * 100}%` }} />
                      </span>
                      <span className="text-right font-semibold text-slate-700">{taka(point.averageRent!)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isBn ? 'মাসভিত্তিক পরিবর্তন দেখানোর মতো ডেটা এখনো হয়নি।' : 'Not enough months yet to show a trend.'}
              </p>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
};
