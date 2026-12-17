import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Check, Clock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Field, dayText, dhakaDay, fieldClass, panelClass } from './shared';

interface HomeGroup {
  id: string;
  title: string;
  area: string;
  city: string;
  forWhom: string;
  size: number;
  maxShare: number;
  moveInMonth: string;
  status: string;
  propertyId?: string;
  propertyTitle?: string;
  propertyRent?: number;
  isMember: boolean;
  isCreator: boolean;
  members: { firstName: string; agreed: boolean; isMe: boolean }[];
}

const base = '/client/together/groups';
const WHO: Record<string, [string, string]> = { Male: ['ছেলেদের দল', 'Men'], Female: ['মেয়েদের দল', 'Women'], Family: ['পরিবার', 'Families'] };

/** Strangers become a group, the group chooses one home, and the owner hears from them only when all agree. */
export const TogetherPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated, user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['home-groups'], queryFn: () => getData<HomeGroup[]>(base) });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; done?: string }) => postData<unknown>(base + path, body),
    onSuccess: (result, v) => {
      if (v.path.endsWith('/agree') && result === true) toast.success(isBn ? 'সবাই রাজি! মালিককে জানানো হয়েছে।' : 'Everybody agreed. The owner has been told.', { duration: 6000 });
      else if (v.done) toast.success(v.done);
      if (!v.path) setOpen(false);
    },
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['home-groups'] }),
  });
  usePageMeta(isBn ? 'দল বেঁধে বাসা নিন' : 'Rent a home together', isBn ? 'একা পুরো ফ্ল্যাট নেওয়া কঠিন? দল গড়ে ভাড়া ভাগ করুন।' : 'Form a group and share a whole flat.');
  const num = (v: number) => v.toLocaleString(isBn ? 'bn-BD' : 'en-US');

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'দল বেঁধে বাসা নিন' : 'Rent a home together'}>
        {isBn ? 'দল গড়ুন, একটি বাসা ঠিক করুন। সবাই রাজি হলে তবেই মালিককে জানানো হবে।' : 'Form a group and settle on one home. The owner is told only when everybody agrees.'}
      </PageIntro>
      {user?.role !== 'Owner' && (
        <Button variant="primary" className="mb-6" onClick={() => (isAuthenticated ? setOpen(!open) : navigate('/login?redirect=/together'))}>
          {isBn ? 'নতুন দল গড়ি' : 'Start a group'}
        </Button>
      )}
      {open && <GroupForm isBn={isBn} busy={act.isPending} onSend={(body) => act.mutate({ path: '', body, done: isBn ? 'দল তৈরি হয়েছে।' : 'Group created.' })} />}
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyNote>{isBn ? 'এখনো কোনো দল নেই। প্রথম দলটি আপনিই গড়ুন।' : 'No groups yet. Start the first one.'}</EmptyNote>
      ) : (
        <ul className="space-y-4">
          {data.map((g) => {
            const me = g.members.find((m) => m.isMe);
            return (
              <li key={g.id} className={panelClass}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-bold text-slate-900">{g.title}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {g.area}, {g.city} · {WHO[g.forWhom]?.[isBn ? 0 : 1]} · {dayText(g.moveInMonth, isBn)}
                    </p>
                  </div>
                  <p className="text-right">
                    <strong className="block text-lg text-teal-700">{taka(g.maxShare)}</strong>
                    <span className="text-xs text-slate-500">{isBn ? 'জনপ্রতি সর্বোচ্চ' : 'each, at most'}</span>
                  </p>
                </div>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {g.members.map((m, i) => (
                    <li key={i} className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${m.agreed ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                      {m.agreed ? <Check className="h-3.5 w-3.5" /> : g.propertyId ? <Clock className="h-3.5 w-3.5" /> : null}
                      {m.firstName}
                    </li>
                  ))}
                  {Array.from({ length: Math.max(0, g.size - g.members.length) }, (_, i) => (
                    <li key={`free-${i}`} className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-sm text-slate-500">{isBn ? 'জায়গা আছে' : 'Open place'}</li>
                  ))}
                </ul>
                {g.propertyId && (
                  <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                    <Link to={`/property/${g.propertyId}`} className="font-bold text-teal-700 hover:underline">{g.propertyTitle}</Link>
                    {g.propertyRent != null && `: ${taka(g.propertyRent)}, ${isBn ? 'জনপ্রতি' : 'each'} ${taka(Math.ceil(g.propertyRent / g.size))}`}
                  </p>
                )}
                {g.status === 'Sent' ? (
                  <p className="mt-4 text-sm font-semibold text-emerald-700">{isBn ? 'সবাই রাজি, মালিককে জানানো হয়েছে।' : 'All agreed, the owner has been told.'}</p>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!g.isMember && user?.role !== 'Owner' && g.members.length < g.size && (
                      <Button size="sm" variant="primary" disabled={act.isPending} onClick={() => (isAuthenticated ? act.mutate({ path: `/${g.id}/join`, done: isBn ? 'দলে যোগ দিয়েছেন।' : 'You joined.' }) : navigate('/login?redirect=/together'))}>
                        {isBn ? 'যোগ দিই' : 'Join'}
                      </Button>
                    )}
                    {me && g.propertyId && !me.agreed && (
                      <Button size="sm" variant="primary" disabled={act.isPending} onClick={() => act.mutate({ path: `/${g.id}/agree`, done: isBn ? 'আপনার সম্মতি জানানো হয়েছে।' : 'You agreed.' })}>
                        {isBn ? 'এই বাসায় রাজি' : 'I agree to this home'}
                      </Button>
                    )}
                    {g.isCreator && !g.propertyId && (
                      <p className="w-full text-sm text-slate-600">
                        {isBn ? 'পছন্দের বাসার পেজে গিয়ে "দলকে দেখাই" চাপুন। ' : 'Open a home you like and press "Show my group". '}
                        <Link to="/search" className="font-bold text-teal-700 hover:underline">{isBn ? 'বাসা খুঁজুন' : 'Find a home'}</Link>
                      </p>
                    )}
                    {g.isMember && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={act.isPending}
                        onClick={() => {
                          if (window.confirm(g.isCreator ? (isBn ? 'দলটি বন্ধ হয়ে যাবে। নিশ্চিত?' : 'This closes the group. Sure?') : isBn ? 'দল ছাড়বেন?' : 'Leave this group?')) act.mutate({ path: `/${g.id}/leave` });
                        }}
                      >
                        {g.isCreator ? (isBn ? 'দল বন্ধ করি' : 'Close group') : isBn ? 'দল ছাড়ি' : 'Leave'}
                      </Button>
                    )}
                    <span className="sr-only">{num(g.members.length)}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const GroupForm: React.FC<{ isBn: boolean; busy: boolean; onSend: (body: unknown) => void }> = ({ isBn, busy, onSend }) => {
  const [form, setForm] = React.useState({ title: '', area: '', city: 'Dhaka', forWhom: 'Male', size: '3', maxShare: '', moveInMonth: dhakaDay(30).slice(0, 7) });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value });
  return (
    <form
      className={`${panelClass} mb-8 grid gap-4 sm:grid-cols-2`}
      onSubmit={(e) => {
        e.preventDefault();
        onSend({ ...form, size: Number(form.size), maxShare: Number(form.maxShare) });
      }}
    >
      <div className="sm:col-span-2">
        <Field label={isBn ? 'দলের কথা এক লাইনে' : 'Your group in one line'}>
          <input className={fieldClass} required minLength={2} maxLength={120} value={form.title} onChange={set('title')} placeholder={isBn ? 'যেমন: DIU-এর তিন বন্ধু, শান্ত ফ্ল্যাট চাই' : 'e.g. Three DIU students, quiet flat'} />
        </Field>
      </div>
      <Field label={isBn ? 'এলাকা' : 'Area'}><input className={fieldClass} required minLength={2} maxLength={120} value={form.area} onChange={set('area')} /></Field>
      <Field label={isBn ? 'শহর' : 'City'}><input className={fieldClass} required minLength={2} maxLength={80} value={form.city} onChange={set('city')} /></Field>
      <Field label={isBn ? 'কাদের দল' : 'For whom'}>
        <select className={fieldClass} value={form.forWhom} onChange={set('forWhom')}>{Object.entries(WHO).map(([id, n]) => <option key={id} value={id}>{n[isBn ? 0 : 1]}</option>)}</select>
      </Field>
      <Field label={isBn ? 'মোট কতজন' : 'How many people'}>
        <select className={fieldClass} value={form.size} onChange={set('size')}>{[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n.toLocaleString(isBn ? 'bn-BD' : 'en-US')}</option>)}</select>
      </Field>
      <Field label={isBn ? 'জনপ্রতি সর্বোচ্চ ভাড়া (টাকা)' : 'Highest share each (৳)'}><input className={fieldClass} type="number" required min={500} max={200000} value={form.maxShare} onChange={set('maxShare')} /></Field>
      <Field label={isBn ? 'কোন মাস থেকে' : 'From which month'}><input className={fieldClass} type="month" required min={dhakaDay().slice(0, 7)} value={form.moveInMonth} onChange={set('moveInMonth')} /></Field>
      <div><Button type="submit" variant="primary" disabled={busy}>{isBn ? 'দল তৈরি করুন' : 'Create group'}</Button></div>
    </form>
  );
};
