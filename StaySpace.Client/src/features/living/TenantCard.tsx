import React from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { BadgeCheck, ShieldQuestion } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ErrorNote, Loading } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import apiClient from '../../lib/apiClient';
import { errorText, getData, postData } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';
import { panelClass } from './shared';

interface Card {
  firstName: string;
  identityChecked: boolean;
  memberSince: string;
  homesLivedIn: number;
  billsPaid: number;
  billsOnTime: number;
  billsLate: number;
  billsOpen: number;
}

/** Facts from paid bills. There is no score, because a number without reasons would be unfair. */
const CardView: React.FC<{ card: Card; isBn: boolean }> = ({ card, isBn }) => {
  const n = (v: number) => v.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  const rows: [string, string][] = [
    [isBn ? 'সময়মতো দেওয়া ভাড়া' : 'Rent paid on time', card.billsPaid ? (isBn ? `${n(card.billsPaid)} মাসের মধ্যে ${n(card.billsOnTime)} মাস` : `${card.billsOnTime} of ${card.billsPaid} months`) : isBn ? 'এখনো রেকর্ড নেই' : 'No record yet'],
    [isBn ? 'দেরিতে দেওয়া' : 'Paid late', n(card.billsLate)],
    [isBn ? 'এখন বাকি' : 'Overdue now', n(card.billsOpen)],
    [isBn ? 'StaySpace-এ কয়টি বাসায় থেকেছেন' : 'Homes on StaySpace', n(card.homesLivedIn)],
    [isBn ? 'কবে থেকে সদস্য' : 'Member since', new Date(card.memberSince).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric' })],
  ];
  return (
    <div className="rounded-2xl border-2 border-teal-600 bg-white p-5">
      <p className="text-xl font-extrabold text-slate-900">{card.firstName}</p>
      <p className={`mt-1 flex items-center gap-1.5 text-sm font-semibold ${card.identityChecked ? 'text-emerald-700' : 'text-amber-700'}`}>
        {card.identityChecked ? <BadgeCheck className="h-4 w-4" /> : <ShieldQuestion className="h-4 w-4" />}
        {card.identityChecked ? (isBn ? 'NID যাচাই করা' : 'NID checked') : isBn ? 'NID এখনো যাচাই হয়নি' : 'NID not checked yet'}
      </p>
      <dl className="mt-4 divide-y divide-slate-100 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2.5"><dt className="text-slate-600">{label}</dt><dd className="text-right font-bold text-slate-900">{value}</dd></div>
        ))}
      </dl>
    </div>
  );
};

export const MyTenantCard: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['tenant-card'], queryFn: () => getData<{ card: Card; token?: string }>('/client/records/card'), retry: false });
  const act = useMutation({
    mutationFn: (stop: boolean) => (stop ? apiClient.delete('/client/records/card') : postData('/client/records/card')),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['tenant-card'] }),
  });
  if (!data?.card) return null;
  const url = `${window.location.origin}/card/${data.token}`;
  return (
    <section className={panelClass}>
      <h2 className="font-bold text-slate-900">{isBn ? 'আমার সুনাম কার্ড' : 'My tenant card'}</h2>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        {isBn ? 'নতুন মালিককে দেখান আপনি সময়মতো ভাড়া দেন। টাকার পরিমাণ, ঠিকানা বা পুরোনো মালিকের নাম এতে নেই।' : 'Show a new owner that you pay on time. No amounts, addresses or owner names are in it.'}
      </p>
      <CardView card={data.card} isBn={isBn} />
      <div className="mt-4 flex flex-wrap gap-2">
        {data.token ? (
          <>
            <Button size="sm" variant="primary" onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success(isBn ? 'লিংক কপি হয়েছে।' : 'Link copied.')).catch(() => toast.error(url))}>{isBn ? 'লিংক কপি করুন' : 'Copy link'}</Button>
            <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate(true)}>{isBn ? 'লিংক বন্ধ করুন' : 'Stop the link'}</Button>
          </>
        ) : (
          <Button size="sm" variant="primary" disabled={act.isPending} onClick={() => act.mutate(false)}>{isBn ? 'মালিককে দেখানোর লিংক বানান' : 'Make a link for an owner'}</Button>
        )}
      </div>
    </section>
  );
};

export const TenantCardPage: React.FC = () => {
  const { token = '' } = useParams();
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  usePageMeta(isBn ? 'ভাড়াটিয়ার সুনাম কার্ড' : 'Tenant card', '', { noIndex: true });
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['tenant-card', token], queryFn: () => getData<Card>(`/client/records/card/${encodeURIComponent(token)}`), retry: false });
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="mb-6 text-2xl font-extrabold text-slate-900">{isBn ? 'ভাড়াটিয়ার সুনাম কার্ড' : 'Tenant card'}</h1>
      {isLoading ? <Loading /> : isError || !data ? <ErrorNote error={error} onRetry={() => void refetch()} /> : (
        <>
          <CardView card={data} isBn={isBn} />
          <p className="mt-4 text-sm text-slate-600">{isBn ? 'StaySpace-এ দেওয়া বিল থেকে তৈরি। ভাড়াটিয়া নিজে লিংকটি দিয়েছেন।' : 'Made from bills paid on StaySpace. The tenant chose to share it.'}</p>
        </>
      )}
    </div>
  );
};
