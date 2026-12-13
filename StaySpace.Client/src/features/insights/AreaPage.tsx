import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MapPin } from 'lucide-react';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { ListingPhoto } from '../../components/ui/ListingPhoto';
import { BANGLADESH_DIVISIONS } from '../../data/bangladeshLocations';
import { getData, taka } from '../../lib/apiHelpers';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18nStore } from '../../store/i18nStore';
import { searchProperties } from '../search/services/searchApi';
import { QuestionList } from '../community/QuestionList';
import type { AreaSummary } from '../../types/community.types';
import { RentIndexCard, useRentIndex } from './RentIndexPage';

const useAreas = () =>
  useQuery({ queryKey: ['areas'], queryFn: () => getData<AreaSummary[]>('/client/insights/areas'), staleTime: 5 * 60_000 });

export const AreasPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { data, isLoading, isError, error, refetch } = useAreas();
  usePageMeta(
    isBn ? 'এলাকা অনুযায়ী বাসা' : 'Homes by area',
    isBn ? 'এলাকা অনুযায়ী বাসা, গড় ভাড়া ও এলাকার প্রশ্নোত্তর দেখুন।' : 'Homes, average rents and local questions by area.',
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'এলাকা অনুযায়ী বাসা' : 'Homes by area'}>
        {isBn ? 'যেসব এলাকায় এখন বাসা খালি আছে।' : 'Areas that have homes available now.'}
      </PageIntro>
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyNote>{isBn ? 'এখন কোনো এলাকায় বাসা নেই।' : 'No areas have homes right now.'}</EmptyNote>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((item) => (
            <li key={`${item.area}|${item.city}`}>
              <Link
                to={`/area/${encodeURIComponent(item.area)}`}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 hover:border-teal-400"
              >
                <span>
                  <strong className="block text-slate-800">{item.area}</strong>
                  <span className="text-sm text-slate-600">{item.city}</span>
                </span>
                <span className="text-sm font-semibold text-teal-700">
                  {isBn ? `${item.listingCount}টি বাসা` : `${item.listingCount} homes`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** One area with its real listings, rents and questions, so search engines and visitors get something useful. */
export const AreaPage: React.FC = () => {
  const { area = '' } = useParams();
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const areas = useAreas();
  const rentIndex = useRentIndex(area);
  const listings = useQuery({
    queryKey: ['properties', 'area', area],
    queryFn: () => searchProperties({ area, pageNumber: 1, pageSize: 9, sortBy: 'Newest' }),
  });

  const items = listings.data?.items ?? [];
  const summary = areas.data?.find((a) => a.area.toLowerCase() === area.toLowerCase());
  const city = summary?.city ?? items[0]?.city;
  const place = city ? `${area}, ${city}` : area;
  const landmark = BANGLADESH_DIVISIONS.flatMap((d) => d.popularHubs).find((hub) =>
    hub.name.toLowerCase().split(/[^a-z0-9]+/).includes(area.toLowerCase()),
  )?.landmark;
  const isEmpty = listings.isSuccess && items.length === 0;
  const rents = items.map((p) => p.baseRent);

  usePageMeta(
    isBn ? `${place} এলাকায় বাসা ভাড়া` : `Homes for rent in ${place}`,
    isBn
      ? `${place} এলাকার খালি ফ্ল্যাট, রুম ও সিট, গড় ভাড়া এবং এলাকার মানুষের প্রশ্নোত্তর।`
      : `Flats, rooms and seats for rent in ${place}, with average rents and local questions.`,
    { noIndex: isEmpty },
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">
      <div>
        <PageIntro title={isBn ? `${place} এলাকায় বাসা ভাড়া` : `Homes for rent in ${place}`}>
          {items.length > 0
            ? isBn
              ? `এখন ${listings.data!.totalCount}টি বাসা আছে। এখানে দেখানো বাসাগুলোর ভাড়া ${taka(Math.min(...rents))} থেকে ${taka(Math.max(...rents))}।`
              : `${listings.data!.totalCount} available now. The ones shown rent from ${taka(Math.min(...rents))} to ${taka(Math.max(...rents))}.`
            : isBn
            ? 'এই এলাকার ভাড়া ও মানুষের অভিজ্ঞতা জানুন।'
            : 'Learn about rents and local experience here.'}
          {landmark && <span className="block mt-1 text-slate-500">{landmark}</span>}
        </PageIntro>

        {listings.isLoading ? (
          <Loading />
        ) : listings.data?.apiOffline ? (
          <ErrorNote error={new Error()} onRetry={() => void listings.refetch()} />
        ) : isEmpty ? (
          <EmptyNote>
            {isBn ? 'এই এলাকায় এখন কোনো বাসা খালি নেই। ' : 'No homes are available here right now. '}
            <Link to="/areas" className="font-bold text-teal-700 hover:underline">
              {isBn ? 'অন্য এলাকা দেখুন' : 'See other areas'}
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
                    <MapPin className="h-4 w-4 shrink-0" /> {p.area}, {p.city}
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

      {(rentIndex.data?.length ?? 0) > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-bold text-slate-800">{isBn ? 'এই এলাকার ভাড়া' : 'Rents in this area'}</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {rentIndex.data!.map((row) => (
              <RentIndexCard key={`${row.area}|${row.city}|${row.rentalTarget}`} row={row} isBn={isBn} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-800">{isBn ? 'এলাকার মানুষের প্রশ্নোত্তর' : 'Questions about this area'}</h2>
          <Link to={`/neighborhood?area=${encodeURIComponent(area)}`} className="inline-flex items-center gap-1 text-sm font-bold text-teal-700 hover:underline">
            {isBn ? 'প্রশ্ন করুন' : 'Ask a question'} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <QuestionList area={area} limit={5} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-800">{isBn ? 'বাসা নেওয়ার আগে দেখে নিন' : 'Check before you rent'}</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          {(isBn
            ? [
                'নিজে গিয়ে বাসা দেখুন। দেখার আগে কোনো টাকা দেবেন না।',
                'পানির চাপ, গ্যাস, আর বিদ্যুতের মিটার আলাদা কি না দেখে নিন।',
                'রাতে একবার এলাকায় গিয়ে রাস্তার আলো ও যাতায়াত দেখুন।',
                'ভাড়ার সাথে কোন কোন বিল যোগ হবে তা লিখিত নিন।',
              ]
            : [
                'Visit in person. Never pay before you have seen the home.',
                'Check water pressure, gas, and whether the electricity meter is separate.',
                'Go once at night to see street lighting and transport.',
                'Get a written list of the bills added to the rent.',
              ]
          ).map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-bold text-teal-700">
          <Link to="/tenant-rights" className="hover:underline">{isBn ? 'ভাড়াটিয়ার অধিকার জানুন' : 'Know your rights'}</Link>
          <Link to="/budget" className="hover:underline">{isBn ? 'মাসের মোট খরচ হিসাব করুন' : 'Work out the monthly cost'}</Link>
        </div>
      </section>
    </div>
  );
};
