import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { HandHeart } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ListingPhoto } from '../../components/ui/ListingPhoto';
import { EmptyNote, ErrorNote, Loading, PageIntro, SignInPrompt } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Field, Tabs, dayText, dhakaDay, fieldClass, panelClass } from './shared';

interface Offer {
  propertyId: string;
  propertyTitle: string;
  area: string;
  rent: number;
  photo?: string;
  ownerName: string;
  message: string;
}

interface HomeRequest {
  id: string;
  firstName: string;
  area: string;
  city: string;
  kind: string;
  forWhom: string;
  maxRent: number;
  moveInMonth: string;
  note: string;
  status: string;
  isMine: boolean;
  offerCount: number;
  offers: Offer[];
}

const KIND: Record<string, [string, string]> = { Seat: ['সিট', 'Seat'], Room: ['রুম', 'Room'], Flat: ['ফ্ল্যাট', 'Flat'] };
const WHO: Record<string, [string, string]> = { Male: ['ছেলে', 'Male'], Female: ['মেয়ে', 'Female'], Family: ['পরিবার', 'Family'] };
const base = '/client/market/requests';

/** The to-let turned round: people say what they need, and owners answer with a home. */
export const WantedPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated, user } = useAuthStore();
  const isOwner = user?.role === 'Owner';
  const wanted = useSearchParams()[0].get('tab');
  const tab = !isOwner && wanted === 'mine' ? 'mine' : 'all';
  usePageMeta(
    isBn ? 'বাসা চাই: মালিক আপনাকে খুঁজবেন' : 'Home wanted: let owners find you',
    isBn ? 'কোথায়, কত ভাড়ায়, কবে বাসা দরকার লিখুন। মালিকেরা প্রস্তাব পাঠাবেন। দালাল ছাড়া।' : 'Say where, when and for how much. Owners send you their homes. No broker.',
  );
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'বাসা চাই' : 'Home wanted'}>
        {isBn ? 'আপনার চাহিদা লিখে রাখুন। যাঁর কাছে এমন বাসা আছে, তিনিই আপনাকে জানাবেন।' : 'Write down what you need. An owner who has it will tell you.'}
      </PageIntro>
      {!isOwner && (
        <Tabs
          current={tab}
          tabs={[
            { id: 'all', label: isBn ? 'সবার চাহিদা' : 'All requests' },
            { id: 'mine', label: isBn ? 'আমার চাহিদা ও প্রস্তাব' : 'My requests and offers' },
          ]}
        />
      )}
      {tab === 'mine' && !isAuthenticated ? (
        <SignInPrompt>{isBn ? 'চাহিদা লিখতে লগইন করুন।' : 'Sign in to write a request.'}</SignInPrompt>
      ) : (
        <>
          {tab === 'mine' && <AskForm isBn={isBn} />}
          <RequestList isBn={isBn} mine={tab === 'mine'} isOwner={isOwner} />
        </>
      )}
    </div>
  );
};

const AskForm: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const queryClient = useQueryClient();
  const blank = { area: '', city: 'Dhaka', kind: 'Seat', forWhom: 'Male', maxRent: '', moveInMonth: dhakaDay(30).slice(0, 7), note: '' };
  const [form, setForm] = React.useState(blank);
  const set = (key: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value });
  const send = useMutation({
    mutationFn: () => postData(base, { ...form, maxRent: Number(form.maxRent) }),
    onSuccess: () => {
      toast.success(isBn ? 'চাহিদা প্রকাশ হয়েছে। প্রস্তাব এলে নোটিফিকেশন পাবেন।' : 'Published. You get a notification when an owner answers.');
      setForm(blank);
      void queryClient.invalidateQueries({ queryKey: ['home-requests'] });
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  const months = Array.from({ length: 6 }, (_, i) => {
    const [y, m] = dhakaDay().split('-').map(Number);
    return new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 7);
  });
  return (
    <form
      className={`${panelClass} mb-8 space-y-4`}
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={isBn ? 'এলাকা' : 'Area'}>
          <input className={fieldClass} required minLength={2} maxLength={120} value={form.area} onChange={set('area')} placeholder={isBn ? 'যেমন আশুলিয়া' : 'e.g. Ashulia'} />
        </Field>
        <Field label={isBn ? 'শহর' : 'City'}>
          <input className={fieldClass} required minLength={2} maxLength={80} value={form.city} onChange={set('city')} />
        </Field>
        <Field label={isBn ? 'কী চাই' : 'What'}>
          <select className={fieldClass} value={form.kind} onChange={set('kind')}>
            {Object.entries(KIND).map(([id, name]) => <option key={id} value={id}>{name[isBn ? 0 : 1]}</option>)}
          </select>
        </Field>
        <Field label={isBn ? 'কার জন্য' : 'For whom'}>
          <select className={fieldClass} value={form.forWhom} onChange={set('forWhom')}>
            {Object.entries(WHO).map(([id, name]) => <option key={id} value={id}>{name[isBn ? 0 : 1]}</option>)}
          </select>
        </Field>
        <Field label={isBn ? 'সর্বোচ্চ ভাড়া (টাকা)' : 'Highest rent (৳)'}>
          <input className={fieldClass} type="number" required min={500} max={1000000} value={form.maxRent} onChange={set('maxRent')} />
        </Field>
        <Field label={isBn ? 'কোন মাস থেকে' : 'From which month'}>
          <select className={fieldClass} value={form.moveInMonth} onChange={set('moveInMonth')}>
            {months.map((m) => <option key={m} value={m}>{dayText(m, isBn)}</option>)}
          </select>
        </Field>
      </div>
      <Field label={isBn ? 'আর কিছু (ইচ্ছা হলে)' : 'Anything else (optional)'}>
        <input className={fieldClass} maxLength={300} value={form.note} onChange={set('note')} placeholder={isBn ? 'ফোন নম্বর লিখবেন না, এটি সবাই দেখবে' : 'Do not write your phone number, everyone can read this'} />
      </Field>
      <Button type="submit" variant="primary" loading={send.isPending} disabled={send.isPending}>
        {isBn ? 'চাহিদা প্রকাশ করুন' : 'Publish request'}
      </Button>
    </form>
  );
};

const RequestList: React.FC<{ isBn: boolean; mine: boolean; isOwner: boolean }> = ({ isBn, mine, isOwner }) => {
  const queryClient = useQueryClient();
  const l = isBn ? 0 : 1;
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home-requests', mine],
    queryFn: () => getData<HomeRequest[]>(mine ? `${base}/mine` : base),
  });
  const close = useMutation({
    mutationFn: (id: string) => postData(`${base}/${id}/close`),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['home-requests'] }),
  });
  if (isLoading) return <Loading />;
  if (isError) return <ErrorNote error={error} onRetry={() => void refetch()} />;
  if (!data?.length)
    return (
      <EmptyNote>
        {mine
          ? isBn ? 'আপনি এখনো কোনো চাহিদা লেখেননি।' : 'You have not written a request yet.'
          : isBn ? 'এখনো কেউ চাহিদা লেখেননি। ' : 'No requests yet. '}
        {!mine && !isOwner && (
          <Link to="/wanted?tab=mine" className="font-bold text-teal-700 hover:underline">
            {isBn ? 'প্রথম চাহিদাটি লিখুন' : 'Write the first one'}
          </Link>
        )}
      </EmptyNote>
    );
  return (
    <ul className="space-y-4">
      {data.map((r) => (
        <li key={r.id} className={panelClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-slate-900">
                {r.area}, {r.city}: {KIND[r.kind]?.[l]} ({WHO[r.forWhom]?.[l]})
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {isBn ? `${r.firstName}, ${dayText(r.moveInMonth, true)} থেকে` : `${r.firstName}, from ${dayText(r.moveInMonth, false)}`}
              </p>
              {r.note && <p className="mt-2 break-words text-sm text-slate-700">{r.note}</p>}
            </div>
            <p className="text-right">
              <strong className="block text-lg text-teal-700">{taka(r.maxRent)}</strong>
              <span className="text-xs text-slate-500">{isBn ? 'সর্বোচ্চ' : 'at most'}</span>
            </p>
          </div>
          {r.isMine && mine && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              {r.offers.length === 0 ? (
                <p className="text-sm text-slate-600">{isBn ? 'এখনো কোনো প্রস্তাব আসেনি।' : 'No offers yet.'}</p>
              ) : (
                <ul className="space-y-3">
                  {r.offers.map((o) => (
                    <li key={o.propertyId}>
                      <Link to={`/property/${o.propertyId}`} className="flex gap-3 rounded-xl border border-slate-200 p-3 hover:border-teal-400">
                        <ListingPhoto src={o.photo} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                        <span className="min-w-0 text-sm">
                          <strong className="block truncate text-slate-800">{o.propertyTitle}</strong>
                          <span className="block text-slate-600">{o.area}, {taka(o.rent)} · {o.ownerName}</span>
                          {o.message && <span className="block break-words text-slate-700">{o.message}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {r.status === 'Open' ? (
                <Button size="sm" variant="outline" className="mt-4" disabled={close.isPending} onClick={() => close.mutate(r.id)}>
                  {isBn ? 'বাসা পেয়েছি, বন্ধ করুন' : 'I found a home, close this'}
                </Button>
              ) : (
                <p className="mt-3 text-sm font-semibold text-slate-500">{isBn ? 'বন্ধ' : 'Closed'}</p>
              )}
            </div>
          )}
          {!mine && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
              <span>{isBn ? `${r.offerCount.toLocaleString('bn-BD')}টি প্রস্তাব এসেছে` : `${r.offerCount} offer${r.offerCount === 1 ? '' : 's'}`}</span>
              {isOwner && <OfferForm requestId={r.id} isBn={isBn} />}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
};

const OfferForm: React.FC<{ requestId: string; isBn: boolean }> = ({ requestId, isBn }) => {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [propertyId, setPropertyId] = React.useState('');
  const [message, setMessage] = React.useState('');
  const { data: homes } = useQuery({
    queryKey: ['my-homes'],
    queryFn: () => getData<{ id: string; title: string; isOwner: boolean }[]>('/client/home-life/homes'),
    enabled: open,
  });
  const send = useMutation({
    mutationFn: () => postData(`${base}/${requestId}/offers`, { propertyId, message }),
    onSuccess: () => {
      toast.success(isBn ? 'প্রস্তাব পাঠানো হয়েছে।' : 'Offer sent.');
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['home-requests'] });
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  if (!open)
    return (
      <Button size="sm" variant="primary" onClick={() => setOpen(true)}>
        <HandHeart className="h-4 w-4" /> {isBn ? 'আমার বাসা প্রস্তাব করি' : 'Offer my home'}
      </Button>
    );
  return (
    <form
      className="w-full space-y-3 rounded-xl bg-slate-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <Field label={isBn ? 'কোন বাসা' : 'Which home'}>
        <select className={fieldClass} required value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
          <option value="">{isBn ? 'বেছে নিন' : 'Choose'}</option>
          {homes?.filter((h) => h.isOwner).map((h) => <option key={h.id} value={h.id}>{h.title}</option>)}
        </select>
      </Field>
      <Field label={isBn ? 'ছোট বার্তা' : 'Short message'}>
        <input className={fieldClass} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={!propertyId || send.isPending}>{isBn ? 'পাঠান' : 'Send'}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>{isBn ? 'থাক' : 'Cancel'}</Button>
      </div>
    </form>
  );
};
