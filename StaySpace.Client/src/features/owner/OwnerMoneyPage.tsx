import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { getData, taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';

interface Month {
  month: number;
  billed: number;
  received: number;
  spent: number;
}

export const OwnerMoneyPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const thisYear = new Date().getFullYear();
  const [year, setYear] = React.useState(thisYear);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['owner-money', year], queryFn: () => getData<{ months: Month[] }>(`/client/records/money/${year}`) });
  const months = data?.months ?? [];
  const sum = (pick: (m: Month) => number) => months.reduce((total, m) => total + pick(m), 0);
  const top = Math.max(1, ...months.map((m) => Math.max(m.received, m.spent)));
  const name = (m: number) => new Date(Date.UTC(2000, m - 1, 1)).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { month: 'short', timeZone: 'UTC' });
  const step = 'rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer';
  return (
    <div className="max-w-4xl">
      <PageIntro title={isBn ? 'আয়-ব্যয়' : 'Income and costs'}>
        {isBn ? 'পাওয়া ভাড়া আর বাসার খাতায় লেখা আপনার খরচ থেকে হিসাব।' : 'From the rent you received and your own costs in the repair book.'}
      </PageIntro>
      <div className="mb-6 flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
        <button type="button" className={step} aria-label={isBn ? 'আগের বছর' : 'Previous year'} onClick={() => setYear(year - 1)}><ChevronLeft className="h-4 w-4" /></button>
        <strong className="min-w-20 text-center text-sm">{year.toLocaleString(isBn ? 'bn-BD' : 'en-US', { useGrouping: false })}</strong>
        <button type="button" className={step} aria-label={isBn ? 'পরের বছর' : 'Next year'} disabled={year >= thisYear} onClick={() => setYear(year + 1)}><ChevronRight className="h-4 w-4" /></button>
      </div>
      {isLoading ? <Loading /> : isError ? <ErrorNote error={error} onRetry={() => void refetch()} /> : (
        <>
          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-3">
            {[[isBn ? 'ভাড়া পেয়েছেন' : 'Received', sum((m) => m.received)], [isBn ? 'খরচ করেছেন' : 'Spent', sum((m) => m.spent)], [isBn ? 'হাতে থাকল' : 'Left', sum((m) => m.received - m.spent)]].map(([label, value]) => (
              <div key={label as string} className="bg-white px-5 py-4"><dt className="text-sm text-slate-600">{label}</dt><dd className="text-2xl font-extrabold text-slate-900">{taka(value as number)}</dd></div>
            ))}
          </dl>
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap gap-4 text-sm text-slate-600">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-teal-600" /> {isBn ? 'ভাড়া পেয়েছেন' : 'Received'}</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-amber-500" /> {isBn ? 'খরচ' : 'Spent'}</span>
            </div>
            <ul className="space-y-3">
              {months.map((m) => (
                <li key={m.month} className="grid grid-cols-[3rem_1fr_auto] items-center gap-3 text-sm">
                  <span className="text-slate-600">{name(m.month)}</span>
                  <span className="space-y-1" aria-hidden="true">
                    <span className="block h-2 rounded-r bg-teal-600" style={{ width: `${(m.received / top) * 100}%` }} />
                    <span className="block h-2 rounded-r bg-amber-500" style={{ width: `${(m.spent / top) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-slate-900">{taka(m.received)}{m.spent > 0 && <span className="block text-xs text-amber-700">− {taka(m.spent)}</span>}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 text-sm text-slate-600">{isBn ? 'খরচ যোগ করতে ' : 'To add a cost, open the '}<Link to="/portal/owner/home" className="font-bold text-teal-700 hover:underline">{isBn ? 'বাসার খাতায় লিখুন' : 'repair book'}</Link></p>
        </>
      )}
    </div>
  );
};
