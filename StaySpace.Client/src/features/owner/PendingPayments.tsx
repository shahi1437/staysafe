import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Smartphone } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { channelName, type ManualPayment } from '../../components/payments/ManualPaymentModal';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';

/** Rent that tenants say they sent by bKash or Nagad. The owner checks their own account before confirming. */
export const PendingPayments: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['manual-payments', 'owner'],
    queryFn: () => getData<ManualPayment[]>('/client/manual-payments/owner'),
    refetchInterval: 60_000,
  });
  const decide = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      reason === undefined ? postData(`/client/manual-payments/${id}/confirm`) : postData(`/client/manual-payments/${id}/reject`, { reason }),
    onSuccess: (_, v) => {
      toast.success(v.reason === undefined ? (isBn ? 'ভাড়া জমা হয়েছে।' : 'Rent recorded.') : isBn ? 'ভাড়াটিয়াকে জানানো হয়েছে।' : 'The tenant was told.');
      onChanged();
    },
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['manual-payments'] }),
  });
  if (!Array.isArray(data) || data.length === 0) return null;

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <h2 className="flex items-center gap-2 font-bold text-slate-900">
        <Smartphone className="h-5 w-5 text-amber-600" /> {isBn ? `বিকাশ/নগদে পাঠানো ভাড়া দেখে নিন (${data.length})` : `Check these bKash/Nagad payments (${data.length})`}
      </h2>
      <p className="mt-1 text-sm text-slate-700">
        {isBn ? 'নিজের অ্যাকাউন্টে টাকা এসেছে দেখে তবেই নিশ্চিত করুন। এসএমএস বা স্ক্রিনশট নকল হতে পারে।' : 'Confirm only after you see the money in your own account. An SMS or screenshot can be faked.'}
      </p>
      <ul className="mt-4 space-y-3">
        {data.map((p) => (
          <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-sm text-slate-700">
              <p className="font-bold text-slate-900">
                {p.tenantName}, {taka(p.amount)}
              </p>
              <p>
                {p.propertyTitle} ({p.month}/{p.year})
              </p>
              <p className="break-all">
                {channelName(p.channel, isBn)} TrxID <strong className="font-mono">{p.trxId}</strong>
                {p.senderPhone && ` · ${p.senderPhone}`}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                variant="primary"
                disabled={decide.isPending}
                onClick={() => {
                  if (window.confirm(isBn ? `${taka(p.amount)} আপনার অ্যাকাউন্টে এসেছে?` : `Did ${taka(p.amount)} arrive in your account?`)) decide.mutate({ id: p.id });
                }}
              >
                {isBn ? 'টাকা পেয়েছি' : 'Received'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={decide.isPending}
                onClick={() => {
                  const reason = window.prompt(isBn ? 'কী সমস্যা? (ভাড়াটিয়া দেখবেন)' : 'What is wrong? (the tenant sees this)', '');
                  if (reason !== null) decide.mutate({ id: p.id, reason });
                }}
              >
                {isBn ? 'পাইনি' : 'Not received'}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
