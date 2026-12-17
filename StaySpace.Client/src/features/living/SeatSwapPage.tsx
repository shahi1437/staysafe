import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeftRight } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Field, fieldClass, panelClass } from './shared';

interface Ask {
  requestId: string;
  firstName: string;
  propertyId: string;
  title: string;
  area: string;
  rent: number;
  status: string;
}

interface Swap {
  id: string;
  firstName: string;
  propertyId: string;
  title: string;
  area: string;
  rent: number;
  wantArea: string;
  note: string;
  status: string;
  isMine: boolean;
  iAsked: boolean;
  asks: Ask[];
}

export const SeatSwapPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated, user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isTenant = isAuthenticated && user?.role !== 'Owner';
  const [form, setForm] = React.useState({ propertyId: '', wantArea: '', note: '' });
  usePageMeta(isBn ? 'সিট বদল করুন' : 'Swap seats', isBn ? 'ক্যাম্পাস বা অফিসের কাছে যেতে চান? আরেকজনের সঙ্গে সিট বদলান।' : 'Swap your seat with somebody who wants your area.');
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['swaps'], queryFn: () => getData<Swap[]>('/client/together/swaps') });
  const { data: homes } = useQuery({ queryKey: ['my-homes'], queryFn: () => getData<{ id: string; title: string; isOwner: boolean }[]>('/client/home-life/homes'), enabled: isTenant });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; done: string }) => postData(`/client/together/${path}`, body),
    onSuccess: (_, v) => toast.success(v.done),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['swaps'] }),
  });
  const mine = data?.find((s) => s.isMine);
  const lived = homes?.filter((h) => !h.isOwner) ?? [];
  const others = data?.filter((s) => !s.isMine) ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'সিট বদল' : 'Seat swap'}>
        {isBn ? 'আপনি যেখানে যেতে চান, সেখানকার কেউ হয়তো আপনার এলাকায় আসতে চান। দুজন রাজি হলে দুই মালিককেও জানানো হয়।' : 'Somebody where you want to live may want your place. When both agree, both owners are told.'}
      </PageIntro>

      {isTenant && !mine && (
        lived.length === 0 ? (
          <p className="mb-8 text-sm text-slate-600">{isBn ? 'StaySpace-এ আপনার নামে কোনো বাসা থাকলে এখানে বদলের পোস্ট দিতে পারবেন।' : 'You can post a swap once a home is connected to your account.'}</p>
        ) : (
          <form
            className={`${panelClass} mb-8 grid gap-4 sm:grid-cols-2`}
            onSubmit={(e) => {
              e.preventDefault();
              act.mutate({ path: 'swaps', body: { ...form, propertyId: form.propertyId || lived[0].id }, done: isBn ? 'পোস্ট হয়েছে।' : 'Posted.' });
            }}
          >
            <Field label={isBn ? 'এখন যেখানে থাকেন' : 'Where you live now'}>
              <select className={fieldClass} value={form.propertyId || lived[0].id} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>{lived.map((h) => <option key={h.id} value={h.id}>{h.title}</option>)}</select>
            </Field>
            <Field label={isBn ? 'কোথায় যেতে চান' : 'Where you want to go'}><input className={fieldClass} required minLength={2} maxLength={120} value={form.wantArea} onChange={(e) => setForm({ ...form, wantArea: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label={isBn ? 'আর কিছু (ইচ্ছা হলে)' : 'Anything else (optional)'}><input className={fieldClass} maxLength={300} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field></div>
            <div><Button type="submit" variant="primary" disabled={act.isPending}>{isBn ? 'পোস্ট করুন' : 'Post'}</Button></div>
          </form>
        )
      )}

      {mine && (
        <section className="mb-8 rounded-2xl border border-teal-200 bg-teal-50 p-5">
          <h2 className="font-bold text-slate-900">{isBn ? 'আপনার পোস্ট' : 'Your post'}</h2>
          <Route swap={mine} />
          {mine.asks.length === 0 && mine.status === 'Open' && <p className="mt-3 text-sm text-slate-600">{isBn ? 'এখনো কেউ অনুরোধ করেননি।' : 'No requests yet.'}</p>}
          <ul className="mt-3 space-y-2">
            {mine.asks.map((a) => (
              <li key={a.requestId} className="flex flex-col gap-3 rounded-xl bg-white p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="text-slate-700">
                  <strong className="text-slate-900">{a.firstName}</strong>: <Link to={`/property/${a.propertyId}`} className="font-semibold text-teal-700 hover:underline">{a.title}</Link>, {a.area}, {taka(a.rent)}
                </span>
                {a.status === 'Pending' && mine.status === 'Open' ? (
                  <span className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={act.isPending}
                      onClick={() => {
                        if (window.confirm(isBn ? 'রাজি হলে দুজনের নাম ও ফোন নম্বর একে অপরকে এবং দুই মালিককে জানানো হবে। রাজি?' : 'Your names and phone numbers will be shared with each other and both owners. Agree?'))
                          act.mutate({ path: `swap-requests/${a.requestId}/accept`, done: isBn ? 'দুজনকেই জানানো হয়েছে। এখন মালিকের অনুমতি নিন।' : 'Both of you were told. Now ask the owners.' });
                      }}
                    >
                      {isBn ? 'রাজি' : 'Agree'}
                    </Button>
                    <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ path: `swap-requests/${a.requestId}/decline`, done: isBn ? 'না বলা হয়েছে।' : 'Declined.' })}>{isBn ? 'না' : 'No'}</Button>
                  </span>
                ) : (
                  <span className="font-semibold text-slate-500">{a.status === 'Accepted' ? (isBn ? 'রাজি হয়েছেন' : 'Agreed') : a.status === 'Declined' ? (isBn ? 'না বলেছেন' : 'Declined') : ''}</span>
                )}
              </li>
            ))}
          </ul>
          <Button size="sm" variant="ghost" className="mt-3" disabled={act.isPending} onClick={() => act.mutate({ path: `swaps/${mine.id}/close`, done: isBn ? 'পোস্ট বন্ধ হয়েছে।' : 'Closed.' })}>{isBn ? 'পোস্ট বন্ধ করি' : 'Close my post'}</Button>
        </section>
      )}

      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : others.length === 0 ? (
        <EmptyNote>{isBn ? 'এখন আর কারও বদলের পোস্ট নেই।' : 'Nobody else wants to swap right now.'}</EmptyNote>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {others.map((s) => (
            <li key={s.id} className={panelClass}>
              <p className="text-sm text-slate-500">{s.firstName}</p>
              <Route swap={s} />
              {s.note && <p className="mt-2 break-words text-sm text-slate-700">{s.note}</p>}
              {s.iAsked ? (
                <p className="mt-4 text-sm font-semibold text-emerald-700">{isBn ? 'অনুরোধ পাঠিয়েছেন' : 'You asked'}</p>
              ) : (
                user?.role !== 'Owner' && (
                  <Button size="sm" variant="primary" className="mt-4" disabled={act.isPending} onClick={() => (isAuthenticated ? act.mutate({ path: `swaps/${s.id}/ask`, done: isBn ? 'অনুরোধ পাঠানো হয়েছে।' : 'Request sent.' }) : navigate('/login?redirect=/seat-swap'))}>
                    {isBn ? 'বদলাতে চাই' : 'I want to swap'}
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Route: React.FC<{ swap: Swap }> = ({ swap }) => (
  <p className="mt-1 flex flex-wrap items-center gap-2 text-slate-900">
    <Link to={`/property/${swap.propertyId}`} className="font-bold hover:text-teal-700">{swap.area}</Link>
    <ArrowLeftRight className="h-4 w-4 text-teal-600" />
    <strong>{swap.wantArea}</strong>
    <span className="text-sm text-slate-600">{taka(swap.rent)}</span>
  </p>
);
