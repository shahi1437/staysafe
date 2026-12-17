import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, HeartHandshake, MapPin, ShieldQuestion } from 'lucide-react';
import { EmptyNote, ErrorNote, Loading } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { getData } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';
import { dayText, panelClass } from './shared';

interface FamilyView {
  firstName: string;
  month: string;
  homes: { title: string; area: string; city: string; ownerVerified: boolean; rentStatus: string }[];
}

const RENT: Record<string, { bn: string; en: string; tone: string }> = {
  Paid: { bn: 'দেওয়া হয়েছে', en: 'Paid', tone: 'text-emerald-700' },
  Partly: { bn: 'আংশিক দেওয়া হয়েছে', en: 'Partly paid', tone: 'text-amber-700' },
  Unpaid: { bn: 'এখনো বাকি', en: 'Not paid yet', tone: 'text-rose-700' },
  NoBill: { bn: 'এ মাসের বিল হয়নি', en: 'No bill yet', tone: 'text-slate-600' },
};

/** Opened by a parent from a private link, without an account. Large and plain on purpose. */
export const FamilyPage: React.FC = () => {
  const { token = '' } = useParams();
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  usePageMeta(isBn ? 'পরিবারের পাতা' : 'Family page', '', { noIndex: true });
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['family', token], queryFn: () => getData<FamilyView>(`/client/home-life/family/${encodeURIComponent(token)}`), retry: false });
  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
      {isLoading ? (
        <Loading />
      ) : isError || !data ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <HeartHandshake className="h-10 w-10 text-teal-600" />
          <h1 className="mt-4 text-3xl font-extrabold text-slate-900">{isBn ? `${data.firstName} যেখানে আছেন` : `Where ${data.firstName} lives`}</h1>
          <div className="mt-8 space-y-5">
            {data.homes.length === 0 && <EmptyNote>{isBn ? 'এখন কোনো বাসা যুক্ত নেই।' : 'No home is connected at the moment.'}</EmptyNote>}
            {data.homes.map((h) => {
              const rent = RENT[h.rentStatus] ?? RENT.NoBill;
              return (
                <section key={h.title + h.area} className={`${panelClass} space-y-5 text-lg`}>
                  <p>
                    <strong className="block text-slate-900">{h.title}</strong>
                    <span className="mt-1 flex items-center gap-1.5 text-base text-slate-600"><MapPin className="h-5 w-5 shrink-0" /> {h.area}, {h.city}</span>
                  </p>
                  <p className="flex items-center gap-2 text-slate-800">
                    {h.ownerVerified ? <BadgeCheck className="h-6 w-6 shrink-0 text-emerald-600" /> : <ShieldQuestion className="h-6 w-6 shrink-0 text-amber-600" />}
                    {h.ownerVerified ? (isBn ? 'মালিকের NID যাচাই করা' : "The owner's NID is checked") : isBn ? 'মালিকের NID এখনো যাচাই হয়নি' : "The owner's NID is not checked yet"}
                  </p>
                  <p className="border-t border-slate-100 pt-5 text-slate-800">
                    {dayText(data.month, isBn)}: {isBn ? 'ভাড়া' : 'rent'} <strong className={rent.tone}>{isBn ? rent.bn : rent.en}</strong>
                  </p>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
