import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { BookOpen, Heart, Megaphone, ScrollText, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import apiClient from '../../lib/apiClient';
import { errorText, formatDateTime, getData, postData, taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';
import { HandoverPhotos, MeterSection, RealityForm } from './HomeRecords';
import { MyTenantCard } from './TenantCard';
import { RULES, RulesList, type HouseRules } from './HomeFacts';
import { Field, dayText, dhakaDay, fieldClass, panelClass } from './shared';

interface MyHome {
  id: string;
  title: string;
  address: string;
  isOwner: boolean;
}

interface Board {
  notices: { id: string; title: string; body: string; createdAt: string; canDelete: boolean }[];
  log: { id: string; day: string; title: string; cost: number; paidBy: string; authorName: string; canDelete: boolean }[];
  rules: HouseRules | null;
}

const base = '/client/home-life';
const PAID_BY: Record<string, [string, string]> = { Owner: ['মালিক দিয়েছেন', 'Owner paid'], Tenant: ['ভাড়াটিয়া দিয়েছেন', 'Tenant paid'], Shared: ['ভাগ করে দেওয়া', 'Shared'] };

/** One page for owner and residents: notices, the repair book and the house rules of a home. */
export const HomeBoardPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const [chosen, setChosen] = React.useState('');
  const { data: homes, isLoading, isError, error, refetch } = useQuery({ queryKey: ['my-homes'], queryFn: () => getData<MyHome[]>(`${base}/homes`) });
  const home = homes?.find((h) => h.id === chosen) ?? homes?.[0];
  return (
    <div className="max-w-4xl">
      <PageIntro title={isBn ? 'আমার বাসা' : 'My home'}>
        {isBn ? 'বাসার নোটিশ, মেরামতের খাতা ও নিয়ম এক জায়গায়।' : 'Notices, the repair book and the rules in one place.'}
      </PageIntro>
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : !home ? (
        <EmptyNote>{isBn ? 'আপনার নামে এখনো কোনো বাসা নেই। বাসায় ওঠার পর এখানে সব দেখবেন।' : 'No home is connected to you yet. It appears here after you move in.'}</EmptyNote>
      ) : (
        <>
          {homes!.length > 1 ? (
            <div className="mb-6 max-w-md">
              <Field label={isBn ? 'কোন বাসা' : 'Which home'}>
                <select className={fieldClass} value={home.id} onChange={(e) => setChosen(e.target.value)}>
                  {homes!.map((h) => <option key={h.id} value={h.id}>{h.title}</option>)}
                </select>
              </Field>
            </div>
          ) : (
            <p className="mb-6 text-sm text-slate-600"><strong className="text-slate-800">{home.title}</strong>, {home.address}</p>
          )}
          <HomeBoard key={home.id} home={home} isBn={isBn} />
        </>
      )}
    </div>
  );
};

const HomeBoard: React.FC<{ home: MyHome; isBn: boolean }> = ({ home, isBn }) => {
  const queryClient = useQueryClient();
  const key = ['home-board', home.id];
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: key, queryFn: () => getData<Board>(`${base}/homes/${home.id}`) });
  const act = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work(),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const [notice, setNotice] = React.useState({ title: '', body: '', days: '1' });
  const [entry, setEntry] = React.useState({ title: '', day: dhakaDay(), cost: '', paidBy: home.isOwner ? 'Owner' : 'Tenant' });
  if (isLoading) return <Loading />;
  if (isError || !data) return <ErrorNote error={error} onRetry={() => void refetch()} />;
  const spent = data.log.reduce((sum, l) => sum + l.cost, 0);
  const trash = (path: string) => (
    <button
      type="button"
      aria-label={isBn ? 'মুছুন' : 'Delete'}
      className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
      onClick={() => {
        if (window.confirm(isBn ? 'এটি মুছবেন?' : 'Delete this?')) act.mutate(() => apiClient.delete(base + path));
      }}
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
  return (
    <div className="space-y-6">
      <section className={panelClass}>
        <h2 className="flex items-center gap-2 font-bold text-slate-900"><Megaphone className="h-5 w-5 text-amber-600" /> {isBn ? 'নোটিশ' : 'Notices'}</h2>
        {data.notices.length === 0 && <p className="mt-3 text-sm text-slate-600">{isBn ? 'এখন কোনো নোটিশ নেই।' : 'No notices now.'}</p>}
        <ul className="mt-3 space-y-3">
          {data.notices.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="min-w-0 break-words text-sm text-slate-700">
                <strong className="block text-slate-900">{n.title}</strong>
                {n.body}
                <span className="block text-xs text-slate-600">{formatDateTime(n.createdAt, isBn)}</span>
              </div>
              {n.canDelete && trash(`/notices/${n.id}`)}
            </li>
          ))}
        </ul>
        {home.isOwner && (
          <form
            className="mt-5 space-y-3 border-t border-slate-100 pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              act.mutate(() =>
                postData(`${base}/homes/${home.id}/notices`, { ...notice, days: Number(notice.days) }).then(() => {
                  setNotice({ title: '', body: '', days: '1' });
                  toast.success(isBn ? 'সব ভাড়াটিয়াকে জানানো হয়েছে।' : 'All tenants have been told.');
                }),
              );
            }}
          >
            <Field label={isBn ? 'নতুন নোটিশ' : 'New notice'}>
              <input className={fieldClass} required minLength={2} maxLength={120} value={notice.title} onChange={(e) => setNotice({ ...notice, title: e.target.value })} placeholder={isBn ? 'যেমন: আজ ৩টা থেকে পানি থাকবে না' : 'e.g. No water from 3 pm today'} />
            </Field>
            <textarea className={fieldClass} rows={2} maxLength={500} aria-label={isBn ? 'বিস্তারিত' : 'Details'} placeholder={isBn ? 'বিস্তারিত (ইচ্ছা হলে)' : 'Details (optional)'} value={notice.body} onChange={(e) => setNotice({ ...notice, body: e.target.value })} />
            <div className="flex flex-wrap items-center gap-3">
              <select className={`${fieldClass} max-w-40`} aria-label={isBn ? 'কত দিন থাকবে' : 'How long'} value={notice.days} onChange={(e) => setNotice({ ...notice, days: e.target.value })}>
                {[1, 3, 7, 30].map((d) => <option key={d} value={d}>{isBn ? `${d.toLocaleString('bn-BD')} দিন থাকবে` : `For ${d} day${d === 1 ? '' : 's'}`}</option>)}
              </select>
              <Button type="submit" variant="primary" disabled={act.isPending}>{isBn ? 'সবাইকে জানান' : 'Tell everyone'}</Button>
            </div>
          </form>
        )}
      </section>

      <section className={panelClass}>
        <h2 className="flex items-center gap-2 font-bold text-slate-900"><BookOpen className="h-5 w-5 text-teal-600" /> {isBn ? 'বাসার খাতা' : 'Repair book'}</h2>
        <p className="mt-1 text-sm text-slate-600">
          {isBn ? 'কী ঠিক হলো, কত লাগল, কে দিলেন। মালিক ও ভাড়াটিয়া দুজনেই দেখেন।' : 'What was repaired, the cost and who paid. Owner and tenants both see it.'}
          {spent > 0 && <strong className="text-slate-800"> {isBn ? 'মোট' : 'Total'} {taka(spent)}</strong>}
        </p>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate(() => postData(`${base}/homes/${home.id}/log`, { ...entry, cost: Number(entry.cost) || 0 }).then(() => setEntry({ ...entry, title: '', cost: '' })));
          }}
        >
          <input className={fieldClass} required minLength={2} maxLength={200} aria-label={isBn ? 'কী কাজ' : 'What'} placeholder={isBn ? 'কী কাজ হলো, যেমন পানির মোটর মেরামত' : 'What was done'} value={entry.title} onChange={(e) => setEntry({ ...entry, title: e.target.value })} />
          <input className={fieldClass} type="number" min={0} aria-label={isBn ? 'খরচ' : 'Cost'} placeholder={isBn ? 'খরচ (টাকা)' : 'Cost (৳)'} value={entry.cost} onChange={(e) => setEntry({ ...entry, cost: e.target.value })} />
          <input className={fieldClass} type="date" required max={dhakaDay()} aria-label={isBn ? 'তারিখ' : 'Date'} value={entry.day} onChange={(e) => setEntry({ ...entry, day: e.target.value })} />
          <select className={fieldClass} aria-label={isBn ? 'কে দিলেন' : 'Who paid'} value={entry.paidBy} onChange={(e) => setEntry({ ...entry, paidBy: e.target.value })}>
            {Object.entries(PAID_BY).map(([id, name]) => <option key={id} value={id}>{name[isBn ? 0 : 1]}</option>)}
          </select>
          <div><Button type="submit" variant="primary" disabled={act.isPending}>{isBn ? 'খাতায় লিখুন' : 'Write it down'}</Button></div>
        </form>
        <ul className="mt-4 divide-y divide-slate-100">
          {data.log.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="break-words font-semibold text-slate-800">{l.title}</p>
                <p className="text-xs text-slate-500">{dayText(l.day, isBn)}, {PAID_BY[l.paidBy]?.[isBn ? 0 : 1]} ({isBn ? 'লিখেছেন' : 'by'} {l.authorName})</p>
              </div>
              <span className="flex shrink-0 items-center gap-1"><strong className="text-slate-900">{taka(l.cost)}</strong>{l.canDelete && trash(`/log/${l.id}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={panelClass}>
        <h2 className="flex items-center gap-2 font-bold text-slate-900"><ScrollText className="h-5 w-5 text-teal-600" /> {isBn ? 'বাসার নিয়ম' : 'House rules'}</h2>
        {home.isOwner ? (
          <RulesForm key={JSON.stringify(data.rules)} rules={data.rules} isBn={isBn} busy={act.isPending} onSave={(rules) => act.mutate(() => apiClient.put(`${base}/homes/${home.id}/rules`, rules).then(() => toast.success(isBn ? 'নিয়ম সেভ হয়েছে।' : 'Rules saved.')))} />
        ) : data.rules ? (
          <RulesList rules={data.rules} isBn={isBn} />
        ) : (
          <p className="mt-3 text-sm text-slate-600">{isBn ? 'মালিক এখনো নিয়ম লেখেননি।' : 'The owner has not written the rules yet.'}</p>
        )}
      </section>

      <MeterSection homeId={home.id} isOwner={home.isOwner} isBn={isBn} />
      <HandoverPhotos homeId={home.id} isOwner={home.isOwner} isBn={isBn} />
      {!home.isOwner && (
        <>
          <RealityForm homeId={home.id} isBn={isBn} />
          <MyTenantCard isBn={isBn} />
          <FamilyLink isBn={isBn} />
        </>
      )}
    </div>
  );
};

const RulesForm: React.FC<{ rules: HouseRules | null; isBn: boolean; busy: boolean; onSave: (rules: HouseRules) => void }> = ({ rules, isBn, busy, onSave }) => {
  const [form, setForm] = React.useState<HouseRules>(rules ?? { bachelors: 'Ask', guests: 'Ask', cooking: 'Ask', pets: 'Ask', smoking: 'Ask', gateClosesAt: '', note: '' });
  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
    >
      <p className="text-sm text-slate-600">{isBn ? 'এগুলো বিজ্ঞাপনে দেখানো হয়, তাই অকারণ ফোন কমে।' : 'Shown on your listing, so you get fewer needless calls.'}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {RULES.map((r) => (
          <Field key={r.key} label={isBn ? r.bn : r.en}>
            <select className={fieldClass} value={form[r.key]} onChange={(e) => setForm({ ...form, [r.key]: e.target.value })}>
              <option value="Ask">{isBn ? 'কথা বলে ঠিক হবে' : 'Ask me'}</option>
              <option value="Yes">{isBn ? 'হ্যাঁ' : 'Yes'}</option>
              <option value="No">{isBn ? 'না' : 'No'}</option>
            </select>
          </Field>
        ))}
        <Field label={isBn ? 'গেট বন্ধ হয় (খোলা থাকলে ফাঁকা রাখুন)' : 'Gate closes at (empty if always open)'}>
          <input className={fieldClass} type="time" value={form.gateClosesAt ?? ''} onChange={(e) => setForm({ ...form, gateClosesAt: e.target.value })} />
        </Field>
      </div>
      <Field label={isBn ? 'আর কোনো নিয়ম' : 'Other rules'}>
        <input className={fieldClass} maxLength={300} value={form.note ?? ''} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </Field>
      <Button type="submit" variant="primary" disabled={busy}>{isBn ? 'নিয়ম সেভ করুন' : 'Save rules'}</Button>
    </form>
  );
};

const FamilyLink: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const queryClient = useQueryClient();
  const { data: token } = useQuery({ queryKey: ['family-link'], queryFn: async () => (await getData<string | null>(`${base}/family-link`)) ?? null });
  const act = useMutation({
    mutationFn: (stop: boolean) => (stop ? apiClient.delete(`${base}/family-link`) : postData(`${base}/family-link`)),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['family-link'] }),
  });
  const url = `${window.location.origin}/family/${token}`;
  return (
    <section className={panelClass}>
      <h2 className="flex items-center gap-2 font-bold text-slate-900"><Heart className="h-5 w-5 text-rose-600" /> {isBn ? 'পরিবারের জন্য লিংক' : 'A link for your family'}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {isBn
          ? 'মা-বাবা লগইন ছাড়াই দেখবেন আপনি কোন এলাকায় আছেন, মালিক যাচাই করা কি না আর এ মাসের ভাড়া দেওয়া হয়েছে কি না। ঠিকানা, ফোন ও টাকার পরিমাণ দেখাবে না।'
          : 'Without signing in they see your area, whether the owner is verified and whether this month is paid. No address, phone or amounts.'}
      </p>
      {token && <p className="mt-3 break-all rounded-xl bg-slate-50 p-3 font-mono text-xs text-slate-700">{url}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {token ? (
          <>
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                void navigator.clipboard
                  .writeText(url)
                  .then(() => toast.success(isBn ? 'লিংক কপি হয়েছে।' : 'Link copied.'))
                  .catch(() => toast.error(isBn ? 'কপি করা যায়নি।' : 'Could not copy.'))
              }
            >
              {isBn ? 'লিংক কপি করুন' : 'Copy link'}
            </Button>
            <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate(true)}>{isBn ? 'লিংক বন্ধ করুন' : 'Stop the link'}</Button>
          </>
        ) : (
          <Button size="sm" variant="primary" disabled={act.isPending} onClick={() => act.mutate(false)}>{isBn ? 'লিংক তৈরি করুন' : 'Make a link'}</Button>
        )}
      </div>
    </section>
  );
};
