import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, HelpCircle, X } from 'lucide-react';
import { getData, taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';

export interface HouseRules {
  bachelors: string;
  guests: string;
  cooking: string;
  pets: string;
  smoking: string;
  gateClosesAt?: string;
  note?: string;
}

export const RULES: { key: 'bachelors' | 'guests' | 'cooking' | 'pets' | 'smoking'; bn: string; en: string }[] = [
  { key: 'bachelors', bn: 'ব্যাচেলর চলবে', en: 'Bachelors welcome' },
  { key: 'guests', bn: 'মেহমান রাতে থাকতে পারবেন', en: 'Guests may stay overnight' },
  { key: 'cooking', bn: 'রান্না করা যাবে', en: 'Cooking allowed' },
  { key: 'pets', bn: 'পোষা প্রাণী রাখা যাবে', en: 'Pets allowed' },
  { key: 'smoking', bn: 'ধূমপান করা যাবে', en: 'Smoking allowed' },
];

const LOOK = {
  Yes: { Icon: Check, tone: 'text-emerald-700', bn: 'হ্যাঁ', en: 'Yes' },
  No: { Icon: X, tone: 'text-rose-700', bn: 'না', en: 'No' },
  Ask: { Icon: HelpCircle, tone: 'text-slate-500', bn: 'জেনে নিন', en: 'Ask' },
};

const clock = (value: string, isBn: boolean) =>
  new Date(`2000-01-01T${value}:00`).toLocaleTimeString(isBn ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit' });

export const RulesList: React.FC<{ rules: HouseRules; isBn: boolean }> = ({ rules, isBn }) => (
  <>
    <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
      {RULES.map((r) => {
        const look = LOOK[rules[r.key] as keyof typeof LOOK] ?? LOOK.Ask;
        return (
          <li key={r.key} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 text-sm">
            <span className="text-slate-700">{isBn ? r.bn : r.en}</span>
            <strong className={`flex shrink-0 items-center gap-1 ${look.tone}`}><look.Icon className="h-4 w-4" /> {isBn ? look.bn : look.en}</strong>
          </li>
        );
      })}
      <li className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 text-sm">
        <span className="text-slate-700">{isBn ? 'গেট বন্ধ হয়' : 'Gate closes'}</span>
        <strong className="text-slate-800">{rules.gateClosesAt ? clock(rules.gateClosesAt, isBn) : isBn ? 'জেনে নিন' : 'Ask'}</strong>
      </li>
    </ul>
    {rules.note && <p className="mt-3 break-words text-sm text-slate-700">{rules.note}</p>}
  </>
);

/** House rules and earlier rents on the listing. Shows nothing when the owner has written nothing. */
export const HomeFacts: React.FC<{ propertyId: string }> = ({ propertyId }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { data } = useQuery({
    queryKey: ['home-facts', propertyId],
    queryFn: () => getData<{ rules: HouseRules | null; rentChanges: { oldRent: number; newRent: number; changedAt: string }[] }>(`/client/home-life/facts/${propertyId}`),
    retry: false,
    staleTime: 5 * 60_000,
  });
  const changes = data?.rentChanges ?? [];
  if (!data?.rules && changes.length === 0) return null;
  return (
    <div className="space-y-8">
      {data?.rules && (
        <section>
          <h2 className="text-lg font-semibold text-slate-800">{isBn ? 'বাসার নিয়ম' : 'House rules'}</h2>
          <RulesList rules={data.rules} isBn={isBn} />
        </section>
      )}
      {changes.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-slate-800">{isBn ? 'ভাড়া কবে বদলেছে' : 'Earlier rents'}</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {changes.map((c) => (
              <li key={c.changedAt} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5">
                <span>{new Date(c.changedAt).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric', day: 'numeric' })}</span>
                <span>
                  {taka(c.oldRent)} → <strong className={c.newRent > c.oldRent ? 'text-rose-700' : 'text-emerald-700'}>{taka(c.newRent)}</strong>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
