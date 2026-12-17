import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Play, UserSearch, Users } from 'lucide-react';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';

const linkClass = 'flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:border-teal-400 hover:text-teal-700 cursor-pointer';

/** Everything that has to be in the pocket in the first month. */
export const FirstMonthCost: React.FC<{ rent: number; gas?: number; water?: number }> = ({ rent, gas = 0, water = 0 }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  // The booking deposit of the server: 30 percent of the rent, at most 2,000 taka.
  const deposit = Math.min(2000, rent * 0.3);
  const rows: [string, number][] = [[isBn ? 'ভাড়া' : 'Rent', rent], [isBn ? 'গ্যাস' : 'Gas', gas], [isBn ? 'পানি' : 'Water', water], [isBn ? 'বুকিং জামানত' : 'Booking deposit', deposit]];
  return (
    <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
      <summary className="flex cursor-pointer items-center justify-between gap-3 font-semibold text-slate-800">
        <span>{isBn ? 'প্রথম মাসে মোট লাগবে' : 'You need in the first month'}</span><span className="text-teal-700">{taka(rent + gas + water + deposit)}</span>
      </summary>
      <dl className="mt-2 space-y-1 text-slate-600">
        {rows.filter(([, v]) => v > 0).map(([label, value]) => <div key={label} className="flex justify-between"><dt>{label}</dt><dd>{taka(value)}</dd></div>)}
      </dl>
      <p className="mt-2 text-xs text-slate-600">{isBn ? 'বিদ্যুৎ বিল বা মালিকের আলাদা অগ্রিম এতে নেই, জেনে নিন।' : 'Electricity and any advance of the owner are not included. Please ask.'}</p>
    </details>
  );
};

export const HomeActions: React.FC<{ propertyId: string; videoUrl?: string }> = ({ propertyId, videoUrl }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated, user } = useAuthStore();
  const isSeeker = isAuthenticated && user?.role !== 'Owner';
  const { data: groups } = useQuery({ queryKey: ['home-groups'], queryFn: () => getData<{ id: string; title: string; isCreator: boolean; status: string }[]>('/client/together/groups'), enabled: isSeeker, staleTime: 60_000, retry: false });
  const mine = Array.isArray(groups) ? groups.find((g) => g.isCreator && g.status === 'Open') : undefined;
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body: unknown; done: string }) => postData(path, body),
    onSuccess: (_, v) => toast.success(v.done),
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  return (
    <div className="space-y-2">
      {videoUrl && <a href={videoUrl} target="_blank" rel="noopener noreferrer" className={linkClass}><Play className="h-4 w-4" /> {isBn ? 'বাসার ভিডিও দেখুন' : 'Watch the film'}</a>}
      {isSeeker && (
        <button
          type="button"
          disabled={act.isPending}
          className={linkClass}
          onClick={() => {
            const reward = window.prompt(isBn ? 'যিনি দেখতে যাবেন তাঁকে কত টাকা সম্মানী দেবেন? (০ হলেও চলবে)' : 'What reward do you offer the visitor? (0 is fine)', '200');
            if (reward !== null) act.mutate({ path: '/client/together/buddies', body: { propertyId, reward: Number(reward) || 0, note: '' }, done: isBn ? 'অনুরোধ হয়েছে। কেউ রাজি হলে জানবেন।' : 'Asked. You will hear when somebody agrees.' });
          }}
        >
          <UserSearch className="h-4 w-4" /> {isBn ? 'দূরে আছি, দেখার সঙ্গী চাই' : 'I am far away, ask a buddy'}
        </button>
      )}
      {mine ? (
        <button type="button" disabled={act.isPending} className={linkClass} onClick={() => act.mutate({ path: `/client/together/groups/${mine.id}/home`, body: { propertyId }, done: isBn ? 'দলের সবাইকে দেখানো হয়েছে।' : 'Your group has been told.' })}>
          <Users className="h-4 w-4" /> {isBn ? 'দলকে দেখাই' : 'Show my group'}
        </button>
      ) : (
        <Link to="/together" className={linkClass}><Users className="h-4 w-4" /> {isBn ? 'দল বেঁধে নিতে চাই' : 'Rent it with others'}</Link>
      )}
    </div>
  );
};
