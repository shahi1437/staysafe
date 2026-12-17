import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { ErrorNote, Loading } from '../ui/PageParts';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';

export interface ManualPayment {
  id: string;
  invoiceId: string;
  tenantName: string;
  propertyTitle: string;
  month: number;
  year: number;
  channel: string;
  trxId: string;
  senderPhone: string;
  amount: number;
  status: 'Pending' | 'Confirmed' | 'Rejected';
  rejectReason?: string;
  createdAt: string;
}

interface ManualPaymentInfo {
  ownerName: string;
  ownerPhone: string;
  remaining: number;
  payments: ManualPayment[];
}

export const CHANNELS = [
  { id: 'bKash', bn: 'বিকাশ' },
  { id: 'Nagad', bn: 'নগদ' },
  { id: 'Rocket', bn: 'রকেট' },
  { id: 'Bank', bn: 'ব্যাংক' },
];

export const channelName = (id: string, isBn: boolean) => (isBn ? CHANNELS.find((c) => c.id === id)?.bn ?? id : id);

const STATUS = {
  Pending: { bn: 'মালিক দেখছেন', en: 'Waiting for the owner', tone: 'text-amber-700' },
  Confirmed: { bn: 'নিশ্চিত হয়েছে', en: 'Confirmed', tone: 'text-emerald-700' },
  Rejected: { bn: 'মেলেনি', en: 'Not found', tone: 'text-rose-700' },
};

/** The tenant sends the rent in their own bKash app and tells the owner the transaction number here. */
export const ManualPaymentModal: React.FC<{ invoiceId: string; onClose: () => void }> = ({ invoiceId, onClose }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const queryClient = useQueryClient();
  const [channel, setChannel] = React.useState('bKash');
  const [trxId, setTrxId] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['manual-payment', invoiceId],
    queryFn: () => getData<ManualPaymentInfo>(`/client/manual-payments/invoice/${invoiceId}`),
  });
  const submit = useMutation({
    mutationFn: () =>
      postData('/client/manual-payments', { invoiceId, channel, trxId, senderPhone: phone, amount: Number(amount || data?.remaining) }),
    onSuccess: () => {
      toast.success(isBn ? 'মালিককে জানানো হয়েছে।' : 'The owner has been told.');
      setTrxId('');
      void queryClient.invalidateQueries({ queryKey: ['manual-payment', invoiceId] });
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  const pending = data?.payments.some((p) => p.status === 'Pending');

  return (
    <Modal isOpen onClose={onClose} title={isBn ? 'বিকাশ বা নগদে ভাড়া দিয়েছি' : 'I paid by bKash or Nagad'}>
      <div className="space-y-5 p-6">
        {isLoading ? (
          <Loading />
        ) : isError || !data ? (
          <ErrorNote error={error} onRetry={() => void refetch()} />
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p>
                {isBn ? 'মালিক' : 'Owner'}: <strong>{data.ownerName}</strong>
              </p>
              <p>
                {isBn ? 'ফোন' : 'Phone'}: <strong>{data.ownerPhone}</strong>
              </p>
              <p>
                {isBn ? 'বাকি' : 'Still due'}: <strong className="text-teal-700">{taka(data.remaining)}</strong>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                {isBn
                  ? 'টাকা পাঠানোর আগে ফোন করে জেনে নিন কোন নম্বরে পাঠাবেন। মালিক নিজের অ্যাকাউন্টে টাকা দেখে নিশ্চিত করলে তবেই বিল পরিশোধ হবে।'
                  : 'Call first to ask which number to use. The bill counts as paid once the owner sees the money and confirms it.'}
              </p>
            </div>

            {data.payments.length > 0 && (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                {data.payments.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <span className="min-w-0 text-slate-700">
                      {channelName(p.channel, isBn)} {taka(p.amount)}
                      <span className="block break-all font-mono text-xs text-slate-500">{p.trxId}</span>
                      {p.rejectReason && <span className="block text-xs text-rose-700">{p.rejectReason}</span>}
                    </span>
                    <span className={`shrink-0 text-xs font-bold ${STATUS[p.status].tone}`}>{isBn ? STATUS[p.status].bn : STATUS[p.status].en}</span>
                  </li>
                ))}
              </ul>
            )}

            {!pending && data.remaining > 0 && (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit.mutate();
                }}
              >
                <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={isBn ? 'কীভাবে পাঠিয়েছেন' : 'Sent by'}>
                  {CHANNELS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={channel === c.id}
                      onClick={() => setChannel(c.id)}
                      className={`rounded-xl border py-2.5 text-sm font-semibold cursor-pointer ${channel === c.id ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600'}`}
                    >
                      {isBn ? c.bn : c.id}
                    </button>
                  ))}
                </div>
                <Input
                  label={isBn ? 'লেনদেনের নম্বর (TrxID)' : 'Transaction number (TrxID)'}
                  hint={isBn ? 'টাকা পাঠানোর পর আসা এসএমএসে আছে' : 'It is in the SMS you got after sending'}
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  autoComplete="off"
                  maxLength={45}
                  required
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label={isBn ? 'কত টাকা পাঠিয়েছেন' : 'Amount sent'}
                    type="number"
                    min={1}
                    max={data.remaining}
                    step="0.01"
                    placeholder={String(data.remaining)}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <Input
                    label={isBn ? 'যে নম্বর থেকে পাঠিয়েছেন' : 'Sent from number'}
                    inputMode="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" loading={submit.isPending} disabled={submit.isPending || trxId.trim().length < 6}>
                  {isBn ? 'মালিককে জানান' : 'Tell the owner'}
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </Modal>
  );
};
