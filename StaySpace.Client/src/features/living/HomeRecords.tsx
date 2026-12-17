import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Camera, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import apiClient from '../../lib/apiClient';
import { errorText, formatDateTime, getData, postData, taka } from '../../lib/apiHelpers';
import { uploadPrivate } from '../../lib/uploadPrivate';
import { Field, dayText, dhakaDay, fieldClass, panelClass } from './shared';

const base = '/client/records/homes';

export const REALITY: { key: 'water' | 'power' | 'rain' | 'quiet' | 'network'; bn: string; en: string; levels: [string, string][] }[] = [
  { key: 'water', bn: 'পানি', en: 'Water', levels: [['প্রায়ই থাকে না', 'Often none'], ['মাঝে মাঝে যায়', 'Sometimes none'], ['সব সময় থাকে', 'Always there']] },
  { key: 'power', bn: 'বিদ্যুৎ', en: 'Power', levels: [['অনেক লোডশেডিং', 'Many cuts'], ['মাঝে মাঝে যায়', 'Some cuts'], ['খুব কম যায়', 'Rare cuts']] },
  { key: 'rain', bn: 'বর্ষায়', en: 'In the rains', levels: [['পানি ওঠে', 'It floods'], ['রাস্তায় পানি জমে', 'The street floods'], ['শুকনা থাকে', 'Stays dry']] },
  { key: 'quiet', bn: 'শব্দ', en: 'Noise', levels: [['খুব শব্দ', 'Very noisy'], ['মোটামুটি', 'Average'], ['শান্ত', 'Quiet']] },
  { key: 'network', bn: 'মোবাইল নেটওয়ার্ক', en: 'Mobile signal', levels: [['দুর্বল', 'Weak'], ['মোটামুটি', 'Average'], ['ভালো', 'Good']] },
];

type Reality = Record<(typeof REALITY)[number]['key'], number>;

/** The tenant's answers. Owners see only averages, and only when two or more people have answered. */
export const RealityForm: React.FC<{ homeId: string; isBn: boolean }> = ({ homeId, isBn }) => {
  const key = ['my-reality', homeId];
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: key, queryFn: async () => (await getData<Reality | null>(`${base}/${homeId}/reality/mine`)) ?? null });
  const [edit, setEdit] = React.useState<Partial<Reality>>({});
  const answers = { ...(data ?? {}), ...edit } as Partial<Reality>;
  const save = useMutation({
    mutationFn: () => apiClient.put(`${base}/${homeId}/reality`, answers),
    onSuccess: () => {
      toast.success(isBn ? 'ধন্যবাদ, নতুনরা উপকৃত হবেন।' : 'Thank you, this helps newcomers.');
      setEdit({});
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  return (
    <section className={panelClass}>
      <h2 className="font-bold text-slate-900">{isBn ? 'এই বাসা আসলে কেমন?' : 'What is this home really like?'}</h2>
      <p className="mt-1 text-sm text-slate-600">{isBn ? 'আপনার নাম কোথাও দেখানো হয় না। অন্তত দুজন জানালে গড় ফল বিজ্ঞাপনে দেখায়।' : 'Your name is never shown. The average appears once two people have answered.'}</p>
      <div className="mt-4 space-y-4">
        {REALITY.map((q) => (
          <div key={q.key} role="radiogroup" aria-label={isBn ? q.bn : q.en}>
            <p className="mb-1.5 text-sm font-medium text-slate-700">{isBn ? q.bn : q.en}</p>
            <div className="grid grid-cols-3 gap-2">
              {q.levels.map((label, i) => (
                <button
                  key={label[1]}
                  type="button"
                  role="radio"
                  aria-checked={answers[q.key] === i + 1}
                  onClick={() => setEdit({ ...edit, [q.key]: i + 1 })}
                  className={`rounded-xl border px-2 py-2.5 text-sm cursor-pointer ${answers[q.key] === i + 1 ? 'border-teal-600 bg-teal-50 font-bold text-teal-800' : 'border-slate-200 text-slate-700'}`}
                >
                  {label[isBn ? 0 : 1]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Button className="mt-4" variant="primary" disabled={save.isPending || Object.keys(edit).length === 0 || REALITY.some((q) => !answers[q.key])} onClick={() => save.mutate()}>{isBn ? 'জানিয়ে দিন' : 'Save'}</Button>
    </section>
  );
};

export const RealitySummary: React.FC<{ homeId: string; isBn: boolean }> = ({ homeId, isBn }) => {
  const { data } = useQuery({ queryKey: ['reality', homeId], queryFn: () => getData<Partial<Reality> & { people: number }>(`${base}/${homeId}/reality`), retry: false, staleTime: 5 * 60_000 });
  if (!data || data.water == null) return null;
  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-800">{isBn ? 'যাঁরা থাকেন তাঁরা যা বলেন' : 'What residents say'}</h2>
      <p className="text-sm text-slate-600">{isBn ? `${data.people.toLocaleString('bn-BD')} জন ভাড়াটিয়ার উত্তর` : `Answers of ${data.people} residents`}</p>
      <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
        {REALITY.map((q) => {
          const level = Math.min(3, Math.max(1, Math.round(data[q.key] ?? 2)));
          return (
            <li key={q.key} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 text-sm">
              <span className="text-slate-700">{isBn ? q.bn : q.en}</span>
              <strong className={['text-rose-700', 'text-amber-700', 'text-emerald-700'][level - 1]}>{q.levels[level - 1][isBn ? 0 : 1]}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

interface Photo {
  id: string;
  tenantId: string;
  stage: 'In' | 'Out';
  room: string;
  url: string;
  authorName: string;
  createdAt: string;
  canDelete: boolean;
}

interface MeterBoard {
  residents: { id: string; name: string }[];
  readings: { id: string; tenantId: string; tenantName: string; month: string; previous: number; current: number; unitPrice: number; amount: number; inBill: boolean }[];
}

/** The same room on the first and the last day, side by side. */
export const HandoverPhotos: React.FC<{ homeId: string; isOwner: boolean; isBn: boolean }> = ({ homeId, isOwner, isBn }) => {
  const queryClient = useQueryClient();
  const key = ['handover', homeId];
  const { data } = useQuery({ queryKey: key, queryFn: () => getData<Photo[]>(`${base}/${homeId}/photos`) });
  const { data: meter } = useQuery({ queryKey: ['meter', homeId], queryFn: () => getData<MeterBoard>(`${base}/${homeId}/meter`), enabled: isOwner });
  const residents = meter?.residents ?? [];
  const [chosen, setChosen] = React.useState('');
  const [room, setRoom] = React.useState('');
  const [stage, setStage] = React.useState<'In' | 'Out'>('In');
  const tenantId = isOwner ? chosen || residents[0]?.id : undefined;
  const act = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work(),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const photos = (data ?? []).filter((p) => !isOwner || p.tenantId === tenantId);
  const rooms = [...new Set(photos.map((p) => p.room))];
  const column = (name: string, which: 'In' | 'Out') => (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-600">{which === 'In' ? (isBn ? 'ওঠার দিন' : 'Moving in') : isBn ? 'ছাড়ার দিন' : 'Moving out'}</p>
      {photos.filter((p) => p.room === name && p.stage === which).map((p) => (
        <figure key={p.id} className="relative">
          <a href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt={name} loading="lazy" className="aspect-[4/3] w-full rounded-xl border border-slate-200 bg-slate-100 object-cover" /></a>
          <figcaption className="mt-1 text-xs text-slate-500">{formatDateTime(p.createdAt, isBn)}, {p.authorName}</figcaption>
          {p.canDelete && Date.now() - Date.parse(p.createdAt) < 86_400_000 && (
            <button type="button" aria-label={isBn ? 'মুছুন' : 'Delete'} className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-rose-700 cursor-pointer" onClick={() => act.mutate(() => apiClient.delete(`/client/records/photos/${p.id}`))}><Trash2 className="h-4 w-4" /></button>
          )}
        </figure>
      ))}
      {!photos.some((p) => p.room === name && p.stage === which) && <p className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">{isBn ? 'ছবি নেই' : 'No photo'}</p>}
    </div>
  );
  return (
    <section className={panelClass}>
      <h2 className="flex items-center gap-2 font-bold text-slate-900"><Camera className="h-5 w-5 text-teal-600" /> {isBn ? 'ওঠা ও ছাড়ার দিনের ছবি' : 'Photos of moving in and out'}</h2>
      <p className="mt-1 text-sm text-slate-600">{isBn ? 'মালিক ও ভাড়াটিয়া দুজনেই দেখেন, অন্য কেউ নয়। ২৪ ঘণ্টা পর ছবি মোছা যায় না, তাই অগ্রিম ফেরতের সময় প্রমাণ থাকে।' : 'Only the owner and the tenant see these. After 24 hours they cannot be deleted, so they count as proof.'}</p>
      {isOwner && residents.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">{isBn ? 'এই বাসায় এখন কোনো ভাড়াটিয়া নেই।' : 'No tenant lives here now.'}</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {isOwner && <Field label={isBn ? 'ভাড়াটিয়া' : 'Tenant'}><select className={fieldClass} value={tenantId} onChange={(e) => setChosen(e.target.value)}>{residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>}
          <Field label={isBn ? 'কোন দিনের' : 'Which day'}>
            <select className={fieldClass} value={stage} onChange={(e) => setStage(e.target.value as 'In' | 'Out')}><option value="In">{isBn ? 'ওঠার দিন' : 'Moving in'}</option><option value="Out">{isBn ? 'ছাড়ার দিন' : 'Moving out'}</option></select>
          </Field>
          <Field label={isBn ? 'কোন ঘর' : 'Which room'}><input className={fieldClass} list="handover-rooms" maxLength={80} value={room} onChange={(e) => setRoom(e.target.value)} placeholder={isBn ? 'যেমন রান্নাঘর' : 'e.g. kitchen'} /></Field>
          <datalist id="handover-rooms">{rooms.map((r) => <option key={r} value={r} />)}</datalist>
          <label className={`flex items-center justify-center gap-2 self-end rounded-xl px-4 py-2.5 text-sm font-semibold ${room.trim().length < 2 || act.isPending ? 'bg-slate-100 text-slate-500' : 'cursor-pointer bg-teal-600 text-white hover:bg-teal-700'}`}>
            <Camera className="h-4 w-4" /> {act.isPending ? (isBn ? 'আপলোড হচ্ছে' : 'Uploading') : isBn ? 'ছবি দিন' : 'Add photo'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={room.trim().length < 2 || act.isPending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) act.mutate(async () => postData(`${base}/${homeId}/photos`, { tenantId, stage, room: room.trim(), url: await uploadPrivate(file) }));
              }}
            />
          </label>
        </div>
      )}
      <div className="mt-5 space-y-6">
        {rooms.map((name) => (
          <div key={name}><h3 className="mb-2 font-semibold text-slate-800">{name}</h3><div className="grid grid-cols-2 gap-3">{column(name, 'In')}{column(name, 'Out')}</div></div>
        ))}
      </div>
    </section>
  );
};

export const MeterSection: React.FC<{ homeId: string; isOwner: boolean; isBn: boolean }> = ({ homeId, isOwner, isBn }) => {
  const queryClient = useQueryClient();
  const key = ['meter', homeId];
  const { data } = useQuery({ queryKey: key, queryFn: () => getData<MeterBoard>(`${base}/${homeId}/meter`) });
  const [form, setForm] = React.useState({ tenantId: '', month: dhakaDay().slice(0, 7), previous: '', current: '', unitPrice: '8' });
  const tenantId = form.tenantId || data?.residents[0]?.id || '';
  const last = data?.readings.find((r) => r.tenantId === tenantId && r.month < form.month);
  const previous = form.previous || (last ? String(last.current) : '');
  const amount = (Number(form.current) - Number(previous)) * Number(form.unitPrice);
  const save = useMutation({
    mutationFn: () => postData<boolean>(`${base}/${homeId}/meter`, { tenantId, month: form.month, previous: Number(previous), current: Number(form.current), unitPrice: Number(form.unitPrice) }),
    onSuccess: (inBill) => {
      if (inBill) toast.success(isBn ? 'মাসের বিলে যোগ হয়েছে।' : 'Added to the bill.');
      else toast(isBn ? 'রিডিং রাখা হয়েছে, তবে বিলে যোগ হয়নি। এ মাসের বিল এখনো হয়নি বা টাকা দেওয়া হয়ে গেছে।' : 'Saved, but not in a bill: there is none yet, or it already has a payment.', { duration: 7000 });
      setForm({ ...form, previous: '', current: '' });
    },
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  if (!data || (!isOwner && data.readings.length === 0)) return null;
  const n = (v: number) => v.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  return (
    <section className={panelClass}>
      <h2 className="font-bold text-slate-900">{isBn ? 'সাব-মিটারের বিদ্যুৎ' : 'Sub-meter electricity'}</h2>
      {isOwner && data.residents.length > 0 && (
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <Field label={isBn ? 'ভাড়াটিয়া' : 'Tenant'}><select className={fieldClass} value={tenantId} onChange={(e) => setForm({ ...form, tenantId: e.target.value })}>{data.residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <Field label={isBn ? 'মাস' : 'Month'}><input className={fieldClass} type="month" required value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} /></Field>
          <Field label={isBn ? 'আগের রিডিং' : 'Last reading'}><input className={fieldClass} type="number" required min={0} step="0.01" value={previous} onChange={(e) => setForm({ ...form, previous: e.target.value })} /></Field>
          <Field label={isBn ? 'এখনকার রিডিং' : 'Reading now'}><input className={fieldClass} type="number" required min={previous || 0} step="0.01" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} /></Field>
          <Field label={isBn ? 'প্রতি ইউনিট (টাকা)' : 'Per unit (৳)'}><input className={fieldClass} type="number" required min={0.1} max={50} step="0.01" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></Field>
          <Button type="submit" variant="primary" className="self-end" disabled={save.isPending || !(amount >= 0) || !form.current}>{amount > 0 ? `${taka(amount)} ${isBn ? 'বিলে যোগ করুন' : 'add to bill'}` : isBn ? 'বিলে যোগ করুন' : 'Add to bill'}</Button>
        </form>
      )}
      <ul className="mt-4 divide-y divide-slate-100 text-sm">
        {data.readings.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
            <span className="min-w-0 text-slate-700">{isOwner && <strong className="text-slate-900">{r.tenantName}, </strong>}{dayText(r.month, isBn)}<span className="block text-xs text-slate-500">{n(r.previous)} → {n(r.current)}, {isBn ? 'ইউনিট' : 'unit'} ৳{n(r.unitPrice)}{!r.inBill && (isBn ? ' · বিলে যোগ হয়নি' : ' · not in a bill')}</span></span>
            <strong className="text-slate-900">{taka(r.amount)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
};
