import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Camera, CheckCircle2, Clock, Loader2, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { ConsentCheck } from '../../components/ui/ConsentCheck';
import { Button } from '../../components/ui/Button';
import { Card, CardBody } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';
import { useLiveNotifications, type LiveNotification } from '../../lib/liveUpdates';
import { useI18nStore } from '../../store/i18nStore';

interface OwnerVerification {
  nidNumber: string;
  nidFrontUrl?: string | null;
  nidBackUrl?: string | null;
  status: 'NotSubmitted' | 'Pending' | 'Verified' | 'Rejected';
  rejectionReason?: string | null;
}

const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const QUERY_KEY = ['owner-verification'];
const URL = '/client/owner-verification';

const errorText = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

const PhotoField: React.FC<{
  label: string;
  hint: string;
  url: string;
  isBn: boolean;
  onUploaded: (url: string) => void;
  onBusy: (busy: boolean) => void;
}> = ({ label, hint, url, isBn, onUploaded, onBusy }) => {
  const [busy, setBusy] = React.useState(false);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error(isBn ? 'ছবি ৩ MB-এর মধ্যে হতে হবে।' : 'The photo must be 3 MB or smaller.');
      input.value = '';
      return;
    }
    setBusy(true);
    onBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiClient.post(`${URL}/photo`, form);
      onUploaded(res.data.data.url);
    } catch (error) {
      toast.error(errorText(error, isBn ? 'ছবি আপলোড হয়নি। আবার চেষ্টা করুন।' : 'The photo was not uploaded. Please try again.'));
    } finally {
      setBusy(false);
      onBusy(false);
      input.value = '';
    }
  };

  return (
    <label className="block cursor-pointer">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <span className="mt-1.5 flex h-44 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-teal-400 focus-within:ring-2 focus-within:ring-teal-500">
        {busy ? (
          <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
        ) : url ? (
          <img src={resolveMediaUrl(url)} alt={label} className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-xs text-slate-500">
            <Camera className="h-7 w-7 text-slate-400" />
            <span>{hint}</span>
          </span>
        )}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} disabled={busy} />
      </span>
      {url && !busy && <span className="mt-1 block text-xs text-teal-700">{isBn ? 'ছবি বদলাতে চাপ দিন' : 'Tap to change the photo'}</span>}
    </label>
  );
};

export const OwnerVerificationPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const queryClient = useQueryClient();
  const [nid, setNid] = React.useState('');
  const [front, setFront] = React.useState('');
  const [back, setBack] = React.useState('');
  const [uploads, setUploads] = React.useState(0);
  const [consent, setConsent] = React.useState(false);
  const [editing, setEditing] = React.useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => (await apiClient.get(URL)).data.data as OwnerVerification,
  });

  // The admin's decision shows up on an open page without a refresh.
  useLiveNotifications(
    React.useCallback(
      (item: LiveNotification) => {
        if (item.url === '/portal/owner/verification') void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      },
      [queryClient],
    ),
  );

  const submit = useMutation({
    mutationFn: async () => (await apiClient.put(URL, { nidNumber: nid, nidFrontUrl: front, nidBackUrl: back, consent })).data.data as OwnerVerification,
    onSuccess: (saved) => {
      queryClient.setQueryData(QUERY_KEY, saved);
      setEditing(false);
      setNid('');
      setFront('');
      setBack('');
      toast.success(isBn ? 'NID জমা হয়েছে। যাচাই হলে জানানো হবে।' : 'NID sent. We will tell you when it is checked.');
    },
    onError: (error) => toast.error(errorText(error, isBn ? 'NID জমা হয়নি। আবার চেষ্টা করুন।' : 'The NID was not sent. Please try again.')),
  });

  const trackUpload = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1));

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="space-y-3 py-16 text-center text-sm text-slate-600">
        <p>{isBn ? 'তথ্য আনা যায়নি।' : 'This could not be loaded.'}</p>
        <Button variant="outline" onClick={() => refetch()}>{isBn ? 'আবার চেষ্টা করুন' : 'Try again'}</Button>
      </div>
    );
  }

  const status = {
    NotSubmitted: {
      icon: ShieldCheck, tone: 'border-slate-200 bg-slate-50 text-slate-700',
      text: isBn ? 'আপনি এখনো NID জমা দেননি।' : 'You have not sent your NID yet.',
    },
    Pending: {
      icon: Clock, tone: 'border-amber-200 bg-amber-50 text-amber-900',
      text: isBn ? 'NID জমা আছে। অ্যাডমিন দেখছেন, ফল জানানো হবে।' : 'Your NID was sent. An admin is checking it and you will be told the result.',
    },
    Verified: {
      icon: CheckCircle2, tone: 'border-emerald-200 bg-emerald-50 text-emerald-900',
      text: isBn ? 'আপনার পরিচয় যাচাই হয়েছে।' : 'Your identity is verified.',
    },
    Rejected: {
      icon: XCircle, tone: 'border-rose-200 bg-rose-50 text-rose-900',
      text: isBn ? 'NID গ্রহণ হয়নি। নিচে আবার জমা দিন।' : 'Your NID was not accepted. Please send it again below.',
    },
  }[data.status];
  const StatusIcon = status.icon;
  const hasPhotos = Boolean(data.nidFrontUrl && data.nidBackUrl);
  const showForm = editing || !hasPhotos || data.status === 'Rejected';

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{isBn ? 'মালিকের NID যাচাই' : 'Owner NID verification'}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {isBn ? 'NID নম্বর আর দুই পাশের ছবি দিন। অ্যাডমিন দেখে অনুমোদন দেবেন।' : 'Add your NID number and photos of both sides. An admin will check them.'}
        </p>
      </div>

      <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${status.tone}`}>
        <StatusIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">{status.text}</p>
          {data.status === 'Rejected' && data.rejectionReason && (
            <p className="mt-0.5">{isBn ? 'কারণ: ' : 'Reason: '}{data.rejectionReason}</p>
          )}
        </div>
      </div>

      <Card>
        <CardBody className="space-y-5 p-5">
          {showForm ? (
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                submit.mutate();
              }}
            >
              <Input
                label={isBn ? 'NID নম্বর' : 'NID number'}
                hint={isBn ? '১০, ১৩ বা ১৭ সংখ্যা' : '10, 13 or 17 digits'}
                inputMode="numeric"
                autoComplete="off"
                maxLength={25}
                value={nid}
                onChange={(event) => setNid(event.target.value)}
                required
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <PhotoField label={isBn ? 'NID-এর সামনের ছবি' : 'Front of the NID'} hint={isBn ? 'ছবি দিন (৩ MB পর্যন্ত)' : 'Add a photo (up to 3 MB)'} url={front} isBn={isBn} onUploaded={setFront} onBusy={trackUpload} />
                <PhotoField label={isBn ? 'NID-এর পেছনের ছবি' : 'Back of the NID'} hint={isBn ? 'ছবি দিন (৩ MB পর্যন্ত)' : 'Add a photo (up to 3 MB)'} url={back} isBn={isBn} onUploaded={setBack} onBusy={trackUpload} />
              </div>
              <ConsentCheck checked={consent} onChange={setConsent} />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={submit.isPending} disabled={submit.isPending || uploads > 0 || !consent || !nid.trim() || !front || !back}>
                  {isBn ? 'জমা দিন' : 'Send for verification'}
                </Button>
                {editing && (
                  <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </Button>
                )}
              </div>
            </form>
          ) : (
            <>
              <p className="text-sm text-slate-700">
                {isBn ? 'NID নম্বর: ' : 'NID number: '}
                <span className="font-mono font-semibold">•••• {data.nidNumber.slice(-4)}</span>
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {[data.nidFrontUrl, data.nidBackUrl].map((url, i) => (
                  <img
                    key={i}
                    src={resolveMediaUrl(url)}
                    alt={i === 0 ? (isBn ? 'NID-এর সামনের ছবি' : 'Front of the NID') : isBn ? 'NID-এর পেছনের ছবি' : 'Back of the NID'}
                    className="h-44 w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
                  />
                ))}
              </div>
              <div>
                <Button variant="outline" onClick={() => setEditing(true)}>{isBn ? 'নতুন করে জমা দিন' : 'Send a new one'}</Button>
                {data.status === 'Verified' && (
                  <p className="mt-2 text-xs text-slate-500">{isBn ? 'নতুন NID দিলে আবার যাচাই হবে।' : 'A new NID has to be checked again.'}</p>
                )}
              </div>
            </>
          )}
          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {isBn ? 'NID-এর ছবি অন্য ইউজার দেখতে পায় না। শুধু আপনি আর অ্যাডমিন দেখতে পারেন।' : 'Other users cannot see your NID photos. Only you and the admin can.'}
          </p>
        </CardBody>
      </Card>
    </div>
  );
};
