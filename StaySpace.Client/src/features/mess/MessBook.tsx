import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, Minus, Plus, Trash2, UserMinus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ErrorNote, Loading } from '../../components/ui/PageParts';
import { cn } from '../../lib/cn';
import { errorText, getData, postData } from '../../lib/apiHelpers';
import { MessDuties, MessPdfButton } from './MessDuties';
import { dhakaToday, removeEntry, removeMember, removeMess, setMeal, shiftDay, shiftMonth, type EntryKind, type MessMonth } from './messApi';

const KINDS: { id: EntryKind; bn: string; en: string; hint: { bn: string; en: string } }[] = [
  { id: 'Bazar', bn: 'বাজার', en: 'Shopping', hint: { bn: 'মিল অনুযায়ী ভাগ হয়', en: 'Split by meals' } },
  { id: 'Shared', bn: 'অন্য খরচ', en: 'Other cost', hint: { bn: 'গ্যাস, বুয়া, নেট। সবার মধ্যে সমান ভাগ হয়', en: 'Gas, cook, internet. Split equally' } },
  { id: 'Deposit', bn: 'টাকা জমা', en: 'Deposit', hint: { bn: 'সদস্য ম্যানেজারকে দিয়েছেন', en: 'Given to the manager' } },
];

const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500';
const card = 'rounded-2xl border border-slate-200 bg-white p-5';

export const MessBook: React.FC<{ id: string; isBn: boolean; onBack: () => void }> = ({ id, isBn, onBack }) => {
  const queryClient = useQueryClient();
  const [month, setMonth] = React.useState(dhakaToday().slice(0, 7));
  const key = ['mess', id, month];
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: key,
    queryFn: () => getData<MessMonth>(`/client/messes/${id}`, { month }),
    placeholderData: (prev) => prev,
  });

  const locale = isBn ? 'bn-BD' : 'en-US';
  const num = (n: number, digits = 2) => n.toLocaleString(locale, { maximumFractionDigits: digits });
  const tk = (n: number) => `${n < 0 ? '-' : ''}৳${num(Math.abs(n), 0)}`;
  const monthName = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  const act = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work(),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['mess', id] }),
  });

  const back = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-teal-700 cursor-pointer">
      <ArrowLeft className="h-4 w-4" /> {isBn ? 'সব মেস' : 'All messes'}
    </button>
  );
  if (isLoading) return <Loading />;
  if (isError || !data)
    return (
      <div className="space-y-4">
        {back}
        <ErrorNote error={error} onRetry={() => void refetch()} />
      </div>
    );

  const active = data.members.filter((m) => m.isActive);
  const nameOf = (memberId?: string) => data.members.find((m) => m.id === memberId)?.name ?? (isBn ? 'জমার টাকা থেকে' : 'From deposits');

  const copySummary = async () => {
    const lines = [
      `${data.name}, ${monthName}`,
      `${isBn ? 'মোট মিল' : 'Meals'}: ${num(data.totalMeals)}, ${isBn ? 'মিল রেট' : 'meal rate'}: ৳${num(data.mealRate)}`,
      ...data.members.map((m) =>
        `${m.name}: ${m.balance >= 0 ? (isBn ? 'পাবে' : 'gets') : isBn ? 'দেবে' : 'owes'} ৳${num(Math.abs(m.balance), 0)} (${isBn ? 'মিল' : 'meals'} ${num(m.meals)})`,
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success(isBn ? 'হিসাব কপি হয়েছে। গ্রুপে পেস্ট করুন।' : 'Copied. Paste it in your group.');
    } catch {
      toast.error(isBn ? 'কপি করা যায়নি।' : 'Could not copy.');
    }
  };

  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 break-words text-2xl font-extrabold text-slate-900">{data.name}</h1>
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
          <button type="button" aria-label={isBn ? 'আগের মাস' : 'Previous month'} onClick={() => setMonth(shiftMonth(month, -1))} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-32 text-center text-sm font-bold text-slate-800">{monthName}</span>
          <button
            type="button"
            aria-label={isBn ? 'পরের মাস' : 'Next month'}
            disabled={month >= dhakaToday().slice(0, 7)}
            onClick={() => setMonth(shiftMonth(month, 1))}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 md:grid-cols-4">
        {[
          [isBn ? 'মিল রেট' : 'Meal rate', `৳${num(data.mealRate)}`],
          [isBn ? 'মোট মিল' : 'Meals', num(data.totalMeals)],
          [isBn ? 'মোট বাজার' : 'Shopping', tk(data.bazarTotal)],
          [isBn ? 'ম্যানেজারের হাতে' : 'Cash in hand', tk(data.cashInHand)],
        ].map(([label, value]) => (
          <div key={label} className="bg-white px-5 py-4">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="mt-0.5 text-xl font-extrabold text-slate-900 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <MealDay key={month} data={data} isBn={isBn} num={num} onSet={(memberId, day, meals) => act.mutate(() => setMeal(id, { memberId, day, meals }))} busy={act.isPending} />

      <MessDuties data={data} isBn={isBn} />

      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-800">{isBn ? 'কে কত পাবে বা দেবে' : 'Who gets or owes'}</h2>
          <span className="flex gap-2">
          <MessPdfButton data={data} monthName={monthName} isBn={isBn} />
          <Button size="sm" variant="outline" onClick={() => void copySummary()}>
            <Copy className="h-4 w-4" /> {isBn ? 'কপি করুন' : 'Copy'}
          </Button>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 font-medium">{isBn ? 'নাম' : 'Name'}</th>
                {(isBn ? ['হিসাব', 'মিল', 'মিলের খরচ', 'অন্য খরচ', 'দিয়েছেন'] : ['Balance', 'Meals', 'Meal cost', 'Other', 'Paid']).map((h) => (
                  <th key={h} className="py-2 text-right font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {data.members.map((m) => (
                <tr key={m.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 pr-3 font-semibold text-slate-800">
                    {m.name}
                    {!m.isActive && <span className="font-normal text-slate-500"> ({isBn ? 'চলে গেছেন' : 'left'})</span>}
                  </td>
                  <td className={cn('py-2.5 text-right font-bold', m.balance < 0 ? 'text-rose-700' : 'text-emerald-700')}>
                    {m.balance < 0 ? (isBn ? 'দেবে ' : 'owes ') : isBn ? 'পাবে ' : 'gets '}৳{num(Math.abs(m.balance), 0)}
                  </td>
                  <td className="py-2.5 text-right">{num(m.meals)}</td>
                  <td className="py-2.5 text-right">{tk(m.mealCost)}</td>
                  <td className="py-2.5 text-right">{tk(m.sharedCost)}</td>
                  <td className="py-2.5 text-right">{tk(m.paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="mb-4 font-bold text-slate-800">{isBn ? 'খরচ ও জমা' : 'Costs and deposits'}</h2>
        <EntryForm data={data} isBn={isBn} busy={act.isPending} month={month} onAdd={(body, done) => act.mutate(() => postData(`/client/messes/${id}/entries`, body).then(done))} />
        {data.entries.length === 0 ? (
          <p className="mt-5 text-sm text-slate-600">{isBn ? 'এই মাসে এখনো কিছু লেখা হয়নি।' : 'Nothing written down this month yet.'}</p>
        ) : (
          <ul className="mt-5 divide-y divide-slate-100">
            {data.entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">
                    {KINDS.find((k) => k.id === e.kind)?.[isBn ? 'bn' : 'en']}
                    {e.note && <span className="font-normal text-slate-600">: {e.note}</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(`${e.day}T00:00:00Z`).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}, {nameOf(e.memberId)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <strong className="tabular-nums text-slate-900">{tk(e.amount)}</strong>
                  {e.canDelete && (
                    <button
                      type="button"
                      aria-label={isBn ? 'মুছুন' : 'Delete'}
                      onClick={() => {
                        if (window.confirm(isBn ? 'এটি মুছবেন?' : 'Delete this?')) act.mutate(() => removeEntry(id, e.id));
                      }}
                      className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.isManager && (
        <section className={card}>
          <h2 className="font-bold text-slate-800">{isBn ? 'সদস্য' : 'Members'}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {isBn ? 'এই কোড দিলে রুমমেটরা নিজেরা যোগ দিতে পারবেন:' : 'Room-mates can join with this code:'}{' '}
            <strong className="select-all font-mono text-base tracking-wider text-teal-700">{data.joinCode}</strong>{' '}
            <button
              type="button"
              className="font-semibold text-teal-700 underline cursor-pointer"
              onClick={() =>
                void navigator.clipboard
                  .writeText(`${window.location.origin}/mess?code=${data.joinCode}`)
                  .then(() => toast.success(isBn ? 'লিংক কপি হয়েছে।' : 'Link copied.'))
                  .catch(() => toast.error(isBn ? 'কপি করা যায়নি।' : 'Could not copy.'))
              }
            >
              {isBn ? 'লিংক কপি' : 'Copy link'}
            </button>
            {' · '}
            <button
              type="button"
              className="font-semibold text-slate-600 underline cursor-pointer"
              onClick={() => {
                if (window.confirm(isBn ? 'পুরোনো কোড আর কাজ করবে না। নতুন কোড নেবেন?' : 'The old code stops working. Get a new one?')) act.mutate(() => postData(`/client/messes/${id}/new-code`));
              }}
            >
              {isBn ? 'কোড বদলান' : 'Change code'}
            </button>
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {active.map((m) => (
              <li key={m.id} className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-1 pl-4 pr-1.5 text-sm text-slate-700">
                {m.name}
                {m.id === data.myMemberId ? (
                  <span className="pr-2 text-xs text-slate-500">({isBn ? 'ম্যানেজার' : 'manager'})</span>
                ) : (
                  <button
                    type="button"
                    aria-label={`${m.name}: ${isBn ? 'বাদ দিন' : 'remove'}`}
                    className="rounded-full p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    onClick={() => {
                      if (window.confirm(isBn ? `${m.name}কে বাদ দেবেন? আগের হিসাব থাকবে।` : `Remove ${m.name}? Earlier accounts stay.`)) act.mutate(() => removeMember(id, m.id));
                    }}
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <AddMember isBn={isBn} busy={act.isPending} onAdd={(name) => act.mutate(() => postData(`/client/messes/${id}/members`, { name }))} />
          <button
            type="button"
            className="mt-6 text-sm font-semibold text-rose-700 hover:underline cursor-pointer"
            onClick={() => {
              if (window.confirm(isBn ? 'মেস ও সব হিসাব মুছে যাবে। নিশ্চিত?' : 'The mess and all its accounts will be deleted. Are you sure?'))
                act.mutate(() =>
                  removeMess(id).then(() => {
                    void queryClient.invalidateQueries({ queryKey: ['messes'] });
                    onBack();
                  }),
                );
            }}
          >
            {isBn ? 'মেসটি মুছে ফেলুন' : 'Delete this mess'}
          </button>
        </section>
      )}
    </div>
  );
};

const MealDay: React.FC<{
  data: MessMonth;
  isBn: boolean;
  num: (n: number) => string;
  busy: boolean;
  onSet: (memberId: string, day: string, meals: number) => void;
}> = ({ data, isBn, num, busy, onSet }) => {
  const today = dhakaToday();
  const [day, setDay] = React.useState(today.startsWith(data.month) ? today : `${data.month}-01`);
  const inMonth = (d: string) => d.startsWith(data.month);
  const eaten = (memberId: string) => data.meals.find((m) => m.memberId === memberId && m.day === day)?.meals ?? 0;

  return (
    <section className={card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-slate-800">{isBn ? 'দিনের মিল' : 'Meals of the day'}</h2>
        <div className="flex items-center gap-1">
          <button type="button" aria-label={isBn ? 'আগের দিন' : 'Previous day'} disabled={!inMonth(shiftDay(day, -1))} onClick={() => setDay(shiftDay(day, -1))} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-28 text-center text-sm font-bold text-slate-800">
            {day === today
              ? isBn ? 'আজ' : 'Today'
              : new Date(`${day}T00:00:00Z`).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}
          </span>
          <button type="button" aria-label={isBn ? 'পরের দিন' : 'Next day'} disabled={!inMonth(shiftDay(day, 1))} onClick={() => setDay(shiftDay(day, 1))} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {data.members
          .filter((m) => m.isActive)
          .map((m) => {
            const meals = eaten(m.id);
            const mayEdit = data.isManager || m.id === data.myMemberId;
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5">
                <span className="min-w-0 truncate text-sm font-semibold text-slate-700">{m.name}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {mayEdit && (
                    <button type="button" aria-label={`${m.name}: ${isBn ? 'কমান' : 'less'}`} disabled={busy || meals <= 0} onClick={() => onSet(m.id, day, Math.max(0, meals - 0.5))} className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer">
                      <Minus className="h-4 w-4" />
                    </button>
                  )}
                  <strong className="w-10 text-center tabular-nums text-slate-900">{num(meals)}</strong>
                  {mayEdit && (
                    <button type="button" aria-label={`${m.name}: ${isBn ? 'বাড়ান' : 'more'}`} disabled={busy || meals >= 20} onClick={() => onSet(m.id, day, meals + (meals % 1 === 0 ? 1 : 0.5))} className="rounded-lg border border-teal-200 bg-teal-50 p-2 text-teal-800 hover:bg-teal-100 disabled:opacity-30 cursor-pointer">
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </span>
              </li>
            );
          })}
      </ul>
    </section>
  );
};

const EntryForm: React.FC<{
  data: MessMonth;
  isBn: boolean;
  busy: boolean;
  month: string;
  onAdd: (body: unknown, done: () => void) => void;
}> = ({ data, isBn, busy, month, onAdd }) => {
  const today = dhakaToday();
  const kinds = data.isManager ? KINDS : KINDS.filter((k) => k.id !== 'Deposit');
  const [kind, setKind] = React.useState<EntryKind>('Bazar');
  const [amount, setAmount] = React.useState('');
  const [note, setNote] = React.useState('');
  const [payer, setPayer] = React.useState(data.myMemberId ?? '');
  const [day, setDay] = React.useState('');
  const shownDay = day.startsWith(month) ? day : today.startsWith(month) ? today : `${month}-01`;
  const memberId = kind === 'Deposit' && !payer ? data.myMemberId : payer;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd({ kind, amount: Number(amount), note, day: shownDay, memberId: (data.isManager ? memberId : data.myMemberId) || null }, () => {
          setAmount('');
          setNote('');
        });
      }}
    >
      <div className="flex gap-2" role="radiogroup" aria-label={isBn ? 'ধরন' : 'Kind'}>
        {kinds.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => setKind(k.id)}
            className={cn('flex-1 rounded-xl border px-2 py-2.5 text-sm font-semibold cursor-pointer', kind === k.id ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600')}
          >
            {isBn ? k.bn : k.en}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-600">{KINDS.find((k) => k.id === kind)!.hint[isBn ? 'bn' : 'en']}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="number" min={1} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={isBn ? 'কত টাকা' : 'Amount ৳'} aria-label={isBn ? 'কত টাকা' : 'Amount'} className={field} />
        {data.isManager && (
          <select value={memberId} onChange={(e) => setPayer(e.target.value)} aria-label={isBn ? 'কে দিয়েছেন' : 'Who paid'} className={field}>
            {kind !== 'Deposit' && <option value="">{isBn ? 'জমার টাকা থেকে' : 'From deposits'}</option>}
            {data.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
        <input type="date" value={shownDay} min={`${month}-01`} max={`${month}-31`} onChange={(e) => setDay(e.target.value)} aria-label={isBn ? 'তারিখ' : 'Date'} className={field} />
        <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={isBn ? 'কী কেনা হলো' : 'What for'} aria-label={isBn ? 'নোট' : 'Note'} className={field} />
      </div>
      <Button type="submit" variant="primary" disabled={busy || !(Number(amount) > 0)}>
        <Plus className="h-4 w-4" /> {isBn ? 'যোগ করুন' : 'Add'}
      </Button>
    </form>
  );
};

const AddMember: React.FC<{ isBn: boolean; busy: boolean; onAdd: (name: string) => void }> = ({ isBn, busy, onAdd }) => {
  const [name, setName] = React.useState('');
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(name.trim());
        setName('');
      }}
    >
      <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={isBn ? 'অ্যাকাউন্ট নেই এমন কারও নাম' : 'Somebody without an account'} aria-label={isBn ? 'সদস্যের নাম' : 'Member name'} className={cn(field, 'max-w-xs')} />
      <Button type="submit" variant="outline" className="shrink-0" disabled={busy || name.trim().length < 2}>
        {isBn ? 'যোগ করুন' : 'Add'}
      </Button>
    </form>
  );
};
