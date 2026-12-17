import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyNote, ErrorNote, Loading, PageIntro, SignInPrompt } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import apiClient from '../../lib/apiClient';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Field, Tabs, dayText, dhakaDay, fieldClass, panelClass } from './shared';

// The keys are stored on the server: letters only, never renamed.
const TASKS: { key: string; before: number; bn: string; en: string }[] = [
  { key: 'notice', before: 30, bn: 'পুরোনো বাসার মালিককে লিখিত নোটিশ দিন', en: 'Give written notice to your present owner' },
  { key: 'agreement', before: 21, bn: 'নতুন বাসার চুক্তি পড়ে সই করুন', en: 'Read and sign the new agreement' },
  { key: 'transport', before: 14, bn: 'পিকআপ বা ভ্যান ঠিক করুন', en: 'Book a pick-up or van' },
  { key: 'sell', before: 12, bn: 'যা নেবেন না তা বিক্রি বা দান করুন', en: 'Sell or give away what you will not take' },
  { key: 'internet', before: 10, bn: 'ইন্টারনেট ও ডিশ সংযোগ বদলের কথা বলুন', en: 'Arrange internet and cable at the new home' },
  { key: 'pack', before: 5, bn: 'কার্টনে জিনিস ভরে নাম লিখুন', en: 'Pack and label the boxes' },
  { key: 'papers', before: 3, bn: 'NID, সার্টিফিকেট, গয়না আলাদা ব্যাগে নিজের কাছে রাখুন', en: 'Keep papers and valuables in your own bag' },
  { key: 'meter', before: 1, bn: 'দুই বাসার বিদ্যুৎ মিটারের ছবি তুলুন', en: 'Photograph the electricity meter in both homes' },
  { key: 'photos', before: 0, bn: 'খালি বাসার প্রতিটি ঘরের ছবি তুলুন', en: 'Photograph every empty room' },
  { key: 'deposit', before: 0, bn: 'অগ্রিমের টাকা ফেরতের হিসাব মেলান', en: 'Settle the return of your deposit' },
  { key: 'locks', before: -1, bn: 'নতুন বাসার তালা ও গ্যাসের লাইন পরীক্ষা করুন', en: 'Check locks and the gas line in the new home' },
];

export const MovingPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  const wanted = useSearchParams()[0].get('tab');
  const tab = wanted === 'pickup' || wanted === 'items' ? wanted : 'plan';
  usePageMeta(
    isBn ? 'বাসা বদলের সহকারী' : 'Moving helper',
    isBn ? 'কোন দিন কী করবেন, ভাগে পিকআপ আর কম দামে ঘরের জিনিস।' : 'What to do on which day, shared vans and second-hand things.',
  );
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'বাসা বদলের সহকারী' : 'Moving helper'}>
        {isBn ? 'তারিখ দিন, বাকি কাজের কথা আমরা মনে করিয়ে দেব।' : 'Choose your date and we remind you of the rest.'}
      </PageIntro>
      <Tabs
        current={tab}
        tabs={[
          { id: 'plan', label: isBn ? 'কাজের তালিকা' : 'My list' },
          { id: 'pickup', label: isBn ? 'ভাগে পিকআপ' : 'Share a van' },
          { id: 'items', label: isBn ? 'ঘরের জিনিস' : 'Household things' },
        ]}
      />
      {tab === 'plan' ? (
        isAuthenticated ? <Plan isBn={isBn} /> : <SignInPrompt>{isBn ? 'তালিকা রাখতে লগইন করুন।' : 'Sign in to keep your list.'}</SignInPrompt>
      ) : (
        <Board key={tab} kind={tab === 'pickup' ? 'Pickup' : 'Item'} isBn={isBn} />
      )}
    </div>
  );
};

interface MovePlan {
  moveDate: string;
  doneTasks: string[];
}

const Plan: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const queryClient = useQueryClient();
  const key = ['move-plan'];
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: key, queryFn: async () => (await getData<MovePlan | null>('/client/home-life/move-plan')) ?? null });
  const [date, setDate] = React.useState('');
  const save = useMutation({
    mutationFn: (plan: MovePlan) => apiClient.put('/client/home-life/move-plan', plan),
    onMutate: (plan) => queryClient.setQueryData(key, plan),
    onError: (e) => {
      toast.error(errorText(e, isBn));
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  if (isLoading) return <Loading />;
  if (isError) return <ErrorNote error={error} onRetry={() => void refetch()} />;
  const today = dhakaDay();
  const dateForm = (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ moveDate: date, doneTasks: data?.doneTasks ?? [] });
        setDate('');
      }}
    >
      <Field label={data ? (isBn ? 'তারিখ বদলান' : 'Change the date') : isBn ? 'কবে নতুন বাসায় উঠবেন?' : 'When do you move?'}>
        <input className={fieldClass} type="date" min={today} max={dhakaDay(365)} required value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Button type="submit" variant={data ? 'outline' : 'primary'} disabled={!date || save.isPending}>{isBn ? 'ঠিক আছে' : 'Save'}</Button>
    </form>
  );
  if (!data) return <div className={panelClass}>{dateForm}</div>;

  const left = Math.round((Date.parse(data.moveDate) - Date.parse(today)) / 86_400_000);
  const done = TASKS.filter((t) => data.doneTasks.includes(t.key)).length;
  const num = (v: number) => v.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  return (
    <div className="space-y-6">
      <div className={panelClass}>
        <p className="text-xl font-extrabold text-slate-900">
          {left > 0 ? (isBn ? `আর ${num(left)} দিন` : `${left} day${left === 1 ? '' : 's'} left`) : left === 0 ? (isBn ? 'আজ বাসা বদল' : 'You move today') : isBn ? 'বাসা বদল হয়ে গেছে' : 'You have moved'}
        </p>
        <p className="text-sm text-slate-600">{dayText(data.moveDate, isBn)}, {isBn ? `${num(TASKS.length)}টির মধ্যে ${num(done)}টি কাজ শেষ` : `${done} of ${TASKS.length} done`}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-teal-600 transition-all" style={{ width: `${(done / TASKS.length) * 100}%` }} /></div>
      </div>
      <ul className={`${panelClass} divide-y divide-slate-100 py-1`}>
        {TASKS.map((task) => {
          const isDone = data.doneTasks.includes(task.key);
          const due = new Date(Date.parse(data.moveDate) - task.before * 86_400_000).toISOString().slice(0, 10);
          const late = !isDone && due < today;
          return (
            <li key={task.key}>
              <label className="flex cursor-pointer items-center gap-3 py-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-teal-600"
                  checked={isDone}
                  onChange={() => save.mutate({ ...data, doneTasks: isDone ? data.doneTasks.filter((k) => k !== task.key) : [...data.doneTasks, task.key] })}
                />
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${isDone ? 'text-slate-500 line-through' : 'text-slate-800'}`}>{isBn ? task.bn : task.en}</span>
                  <span className={`text-xs ${late ? 'font-semibold text-rose-700' : 'text-slate-500'}`}>{dayText(due, isBn)}{late && (isBn ? ', সময় পার হয়েছে' : ', overdue')}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className={panelClass}>{dateForm}</div>
    </div>
  );
};

interface MovePost {
  id: string;
  title: string;
  area: string;
  toArea: string;
  day: string;
  price: number;
  firstName: string;
  isMine: boolean;
  iAsked: boolean;
}

const Board: React.FC<{ kind: 'Pickup' | 'Item'; isBn: boolean }> = ({ kind, isBn }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const isPickup = kind === 'Pickup';
  const blank = { title: '', area: '', toArea: '', day: dhakaDay(7), price: '' };
  const [form, setForm] = React.useState(blank);
  const set = (key: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });
  const base = '/client/market/moving-posts';
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['moving-posts', kind], queryFn: () => getData<MovePost[]>(base, { kind }) });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; done: string }) => postData(base + path, body),
    onSuccess: (_, v) => {
      toast.success(v.done);
      if (v.body) setForm(blank);
    },
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['moving-posts'] }),
  });
  return (
    <div className="space-y-6">
      {isAuthenticated && (
        <form
          className={`${panelClass} space-y-4`}
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ path: '', body: { ...form, kind, price: Number(form.price) || 0 }, done: isBn ? 'পোস্ট হয়েছে।' : 'Posted.' });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={isPickup ? (isBn ? 'গাড়ি ও কতটুকু জায়গা' : 'Vehicle and free space') : isBn ? 'কী জিনিস' : 'What is it'}>
              <input className={fieldClass} required minLength={2} maxLength={120} value={form.title} onChange={set('title')} placeholder={isPickup ? (isBn ? 'পিকআপ, অর্ধেক খালি' : 'Pick-up, half empty') : isBn ? 'যেমন সিলিং ফ্যান, ২ বছর পুরোনো' : 'e.g. ceiling fan, 2 years old'} />
            </Field>
            <Field label={isPickup ? (isBn ? 'কোথা থেকে' : 'From') : isBn ? 'এলাকা' : 'Area'}>
              <input className={fieldClass} required minLength={2} maxLength={120} value={form.area} onChange={set('area')} />
            </Field>
            {isPickup && (
              <>
                <Field label={isBn ? 'কোথায় যাবে' : 'To'}>
                  <input className={fieldClass} required minLength={2} maxLength={120} value={form.toArea} onChange={set('toArea')} />
                </Field>
                <Field label={isBn ? 'তারিখ' : 'Date'}>
                  <input className={fieldClass} type="date" required min={dhakaDay()} value={form.day} onChange={set('day')} />
                </Field>
              </>
            )}
            <Field label={isPickup ? (isBn ? 'আপনার ভাগের খরচ চান (টাকা)' : 'Share of the cost (৳)') : isBn ? 'দাম (টাকা), ফ্রি হলে ০' : 'Price (৳), 0 if free'}>
              <input className={fieldClass} type="number" required min={0} max={1000000} value={form.price} onChange={set('price')} />
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={act.isPending}>{isBn ? 'পোস্ট করুন' : 'Post'}</Button>
        </form>
      )}
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyNote>{isBn ? 'এখনো কোনো পোস্ট নেই।' : 'Nothing here yet.'}</EmptyNote>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {data.map((p) => (
            <li key={p.id} className={`${panelClass} flex flex-col`}>
              <p className="break-words font-bold text-slate-900">{p.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-sm text-slate-600">
                {p.area}
                {isPickup && <><ArrowRight className="h-3.5 w-3.5" /> {p.toArea}</>}
              </p>
              {isPickup && <p className="text-sm text-slate-600">{dayText(p.day, isBn)}</p>}
              <p className="mt-2 text-lg font-extrabold text-teal-700">{p.price > 0 ? taka(p.price) : isBn ? 'ফ্রি' : 'Free'}</p>
              <p className="mb-4 text-xs text-slate-500">{p.firstName}</p>
              <div className="mt-auto">
                {p.isMine ? (
                  <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ path: `/${p.id}/close`, done: isBn ? 'সরানো হয়েছে।' : 'Removed.' })}>
                    {isBn ? 'পোস্ট সরান' : 'Remove post'}
                  </Button>
                ) : p.iAsked ? (
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><Check className="h-4 w-4" /> {isBn ? 'আপনার নম্বর পাঠানো হয়েছে' : 'Your number was sent'}</p>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={act.isPending}
                    onClick={() => {
                      if (!isAuthenticated) navigate('/login?redirect=/moving');
                      else if (window.confirm(isBn ? `আপনার নাম ও ফোন নম্বর ${p.firstName}কে পাঠানো হবে। রাজি?` : `Your name and phone number will be sent to ${p.firstName}. Agree?`))
                        act.mutate({ path: `/${p.id}/interest`, done: isBn ? 'পাঠানো হয়েছে, তিনি ফোন করবেন।' : 'Sent. They can call you now.' });
                    }}
                  >
                    {isBn ? 'আমি আগ্রহী' : 'I am interested'}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
