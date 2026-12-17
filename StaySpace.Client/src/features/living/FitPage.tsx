import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';
import { useSearchStore } from '../../store/searchStore';
import type { CommutePlace } from '../../types/community.types';
import { CommutePicker } from '../search/components/CommutePicker';
import { searchProperties } from '../search/services/searchApi';
import { rankAreas } from './fit';
import { Field, fieldClass, panelClass } from './shared';

/** Starts from the life of the household, not from an area: where is rent plus travel lowest? */
export const FitPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const navigate = useNavigate();
  const setFilter = useSearchStore((s) => s.setFilter);
  const [work, setWork] = React.useState<CommutePlace | null>(null);
  const [school, setSchool] = React.useState<CommutePlace | null>(null);
  const [income, setIncome] = React.useState('');
  const [fare, setFare] = React.useState('3');
  const [family, setFamily] = React.useState(false);
  usePageMeta(
    isBn ? 'কোন এলাকায় থাকলে খরচ কম?' : 'Which area costs you least?',
    isBn ? 'ভাড়া আর যাতায়াত মিলিয়ে আপনার জন্য কোন এলাকা সবচেয়ে সাশ্রয়ী, দেখে নিন।' : 'Rent and travel together, area by area.',
  );
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['fit', work?.latitude, work?.longitude],
    queryFn: () => searchProperties({ latitude: work!.latitude, longitude: work!.longitude, radiusKm: 25, sortBy: 'Nearest', pageNumber: 1, pageSize: 100 }),
    enabled: Boolean(work),
    staleTime: 5 * 60_000,
  });
  const homes = (data?.items ?? []).filter((h) => (h.rentalTarget === 'WholeFlat') === family);
  const rows = work ? rankAreas(homes, school ? [work, school] : [work], Math.max(0, Number(fare) || 0)) : [];
  const salary = Number(income) || 0;
  const n = (value: number, digits = 0) => value.toLocaleString(isBn ? 'bn-BD' : 'en-US', { maximumFractionDigits: digits });

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'কোন এলাকায় থাকলে খরচ কম?' : 'Which area costs you least?'}>
        {isBn ? 'কম ভাড়ার বাসা দূরে হলে যাতায়াতেই টাকা চলে যায়। দুটো মিলিয়ে হিসাব দেখুন।' : 'A cheap home far away can cost more in the end. This adds both together.'}
      </PageIntro>
      <div className={`${panelClass} space-y-5`}>
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">{isBn ? 'অফিস বা ক্যাম্পাস' : 'Work or campus'}</p>
          <CommutePicker isBn={isBn} destination={work} onChange={setWork} />
        </div>
        {work && (
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">{isBn ? 'আর কোথাও রোজ যেতে হয়? যেমন সন্তানের স্কুল' : 'Another daily place, such as a school (optional)'}</p>
            <CommutePicker isBn={isBn} destination={school} onChange={setSchool} />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={isBn ? 'কারা থাকবেন' : 'Who moves in'}>
            <select className={fieldClass} value={family ? 'family' : 'single'} onChange={(e) => setFamily(e.target.value === 'family')}>
              <option value="single">{isBn ? 'একা: সিট বা রুম' : 'Alone: seat or room'}</option>
              <option value="family">{isBn ? 'পরিবার: পুরো ফ্ল্যাট' : 'Family: whole flat'}</option>
            </select>
          </Field>
          <Field label={isBn ? 'মাসের আয় (ইচ্ছা হলে)' : 'Monthly income (optional)'}>
            <input className={fieldClass} type="number" min={0} value={income} onChange={(e) => setIncome(e.target.value)} />
          </Field>
          <Field label={isBn ? 'প্রতি কিলোমিটারে ভাড়া (টাকা)' : 'Fare per km (৳)'}>
            <input className={fieldClass} type="number" min={0} step="0.5" value={fare} onChange={(e) => setFare(e.target.value)} />
          </Field>
        </div>
      </div>
      <div className="mt-8">
        {!work ? (
          <EmptyNote>{isBn ? 'আগে অফিস বা ক্যাম্পাস বেছে নিন।' : 'Choose your work or campus first.'}</EmptyNote>
        ) : isLoading ? (
          <Loading />
        ) : data?.apiOffline ? (
          <ErrorNote error={new Error()} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <EmptyNote>{isBn ? '২৫ কিলোমিটারের মধ্যে এমন খালি বাসা নেই।' : 'No such homes within 25 km.'}</EmptyNote>
        ) : (
          <>
            <ol className="space-y-3">
              {rows.slice(0, 10).map((row, i) => (
                <li key={row.area}>
                  <button
                    type="button"
                    onClick={() => {
                      setFilter({ query: row.area, latitude: undefined, longitude: undefined, radiusKm: undefined });
                      navigate('/search');
                    }}
                    className={`w-full rounded-2xl border bg-white p-5 text-left hover:border-teal-400 cursor-pointer ${i === 0 ? 'border-teal-500' : 'border-slate-200'}`}
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <strong className="block text-slate-900">{row.area}</strong>
                        <span className="text-sm text-slate-600">{isBn ? `${n(row.km, 1)} কিমি, ${n(row.homes)}টি বাসার হিসাবে` : `${n(row.km, 1)} km, from ${n(row.homes)} home${row.homes === 1 ? '' : 's'}`}</span>
                      </span>
                      <strong className="shrink-0 text-xl text-teal-700">{taka(row.total)}</strong>
                    </span>
                    <span className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                      <span className="bg-teal-600" style={{ width: `${(row.rent / rows[Math.min(rows.length, 10) - 1].total) * 100}%` }} />
                      <span className="bg-amber-400" style={{ width: `${(row.travel / rows[Math.min(rows.length, 10) - 1].total) * 100}%` }} />
                    </span>
                    <span className="mt-2 block text-sm text-slate-600">
                      {isBn ? 'ভাড়া' : 'Rent'} {taka(row.rent)} + {isBn ? 'যাতায়াত' : 'travel'} {taka(row.travel)}
                      {salary > 0 && (isBn ? `, আয়ের ${n((row.total / salary) * 100)}%` : `, ${n((row.total / salary) * 100)}% of income`)}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-slate-600">
              {isBn
                ? 'মাসে ২২ দিন যাওয়া-আসা ধরে আনুমানিক হিসাব। কাছের সর্বোচ্চ ১০০টি বাসা থেকে মাঝামাঝি ভাড়া নেওয়া হয়েছে।'
                : 'An estimate for 22 days of travel a month, using the middle rent of up to 100 nearby homes.'}
            </p>
          </>
        )}
      </div>
    </div>
  );
};
