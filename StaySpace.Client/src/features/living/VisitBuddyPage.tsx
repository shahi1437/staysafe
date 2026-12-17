import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Play } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyNote, ErrorNote, Loading, PageIntro, SignInPrompt } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Field, fieldClass, panelClass } from './shared';

interface Buddy {
  id: string;
  propertyId: string;
  title: string;
  area: string;
  reward: number;
  note: string;
  firstName: string;
  status: string;
  buddyName?: string;
  videoUrl: string;
  report: string;
  isMine: boolean;
  iAmBuddy: boolean;
}

const base = '/client/together/buddies';

export const VisitBuddyPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  usePageMeta(isBn ? 'বাসা দেখার সঙ্গী' : 'Visit buddy', isBn ? 'দূরে থাকলে কাছের যাচাই করা কেউ আপনার হয়ে বাসা দেখে ভিডিও পাঠাবেন।' : 'Far away? A verified person nearby looks at the home for you.');
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'বাসা দেখার সঙ্গী' : 'Visit buddy'}>
        {isBn
          ? 'দূরে থাকেন? কাছের কেউ আপনার হয়ে বাসা দেখে ভিডিও পাঠাবেন। যাঁর NID যাচাই করা, শুধু তিনিই সঙ্গী হতে পারেন।'
          : 'Too far to visit? Somebody nearby looks at the home and sends you a film. Only people with a checked NID can help.'}
      </PageIntro>
      <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-slate-700">
        {isBn ? 'সম্মানীর টাকা ভিডিও পাওয়ার পর দিন, আগে নয়। সঙ্গী বাসার মালিককে টাকা দেবেন না, চাবিও নেবেন না।' : 'Pay the reward after you get the film, never before. A buddy does not pay the owner or take keys.'}
      </p>
      {isAuthenticated ? <Board isBn={isBn} /> : <SignInPrompt>{isBn ? 'অনুরোধ দেখতে লগইন করুন।' : 'Sign in to see requests.'}</SignInPrompt>}
    </div>
  );
};

const Board: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['buddies'], queryFn: () => getData<{ canHelp: boolean; requests: Buddy[] }>(base) });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; done: string }) => postData(base + path, body),
    onSuccess: (_, v) => toast.success(v.done),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['buddies'] }),
  });
  const STATUS: Record<string, string> = isBn ? { Open: 'সঙ্গী খোঁজা হচ্ছে', Taken: 'সঙ্গী দেখতে যাবেন', Done: 'দেখা হয়েছে' } : { Open: 'Looking for a buddy', Taken: 'A buddy will visit', Done: 'Visited' };
  if (isLoading) return <Loading />;
  if (isError || !data) return <ErrorNote error={error} onRetry={() => void refetch()} />;
  return (
    <>
      {!data.canHelp && (
        <p className="mb-6 text-sm text-slate-600">
          {isBn ? 'নিজে সঙ্গী হতে চাইলে আগে NID যাচাই করান। ' : 'To help others, have your NID checked first. '}
          <Link to="/portal/tenant/profile" className="font-bold text-teal-700 hover:underline">{isBn ? 'NID জমা দিন' : 'Submit your NID'}</Link>
        </p>
      )}
      {data.requests.length === 0 ? (
        <EmptyNote>{isBn ? 'এখন কোনো অনুরোধ নেই। কোনো বাসার পেজ থেকে "সঙ্গী চাই" চাপলে এখানে আসবে।' : 'No requests now. Press "Ask a buddy" on a home to add one.'}</EmptyNote>
      ) : (
        <ul className="space-y-4">
          {data.requests.map((r) => (
            <li key={r.id} className={panelClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/property/${r.propertyId}`} className="font-bold text-slate-900 hover:text-teal-700">{r.title}</Link>
                  <p className="text-sm text-slate-600">{r.area} · {r.isMine ? (isBn ? 'আপনার অনুরোধ' : 'Your request') : r.firstName} · {STATUS[r.status]}</p>
                  {r.note && <p className="mt-2 break-words text-sm text-slate-700">{r.note}</p>}
                </div>
                <strong className="text-lg text-teal-700">{r.reward > 0 ? taka(r.reward) : isBn ? 'বিনা সম্মানী' : 'No reward'}</strong>
              </div>
              {r.status === 'Done' && (
                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                  <p className="break-words"><strong>{r.buddyName}:</strong> {r.report}</p>
                  {r.videoUrl && <a href={r.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 font-bold text-teal-700 hover:underline"><Play className="h-4 w-4" /> {isBn ? 'ভিডিও দেখুন' : 'Watch the film'}</a>}
                </div>
              )}
              <div className="mt-4">
                {r.status === 'Open' && !r.isMine && data.canHelp && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={act.isPending}
                    onClick={() => {
                      if (window.confirm(isBn ? 'আপনার নাম ও ফোন নম্বর তাঁকে পাঠানো হবে। রাজি?' : 'Your name and phone number will be sent. Agree?')) act.mutate({ path: `/${r.id}/take`, done: isBn ? 'ধন্যবাদ! তাঁকে জানানো হয়েছে।' : 'Thank you. They have been told.' });
                    }}
                  >
                    {isBn ? 'আমি দেখে আসব' : 'I will visit'}
                  </Button>
                )}
                {r.status === 'Taken' && r.iAmBuddy && <ReportForm isBn={isBn} busy={act.isPending} onSend={(body) => act.mutate({ path: `/${r.id}/report`, body, done: isBn ? 'খবর পাঠানো হয়েছে।' : 'Sent.' })} />}
                {r.isMine && r.status !== 'Done' && <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ path: `/${r.id}/close`, done: isBn ? 'বন্ধ হয়েছে।' : 'Closed.' })}>{isBn ? 'অনুরোধ বন্ধ করি' : 'Close request'}</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

const ReportForm: React.FC<{ isBn: boolean; busy: boolean; onSend: (body: unknown) => void }> = ({ isBn, busy, onSend }) => {
  const [report, setReport] = React.useState('');
  const [videoUrl, setVideoUrl] = React.useState('');
  return (
    <form
      className="space-y-3 rounded-xl bg-slate-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSend({ report, videoUrl });
      }}
    >
      <Field label={isBn ? 'কী দেখলেন' : 'What did you see'}><textarea className={fieldClass} rows={3} required minLength={2} maxLength={1000} value={report} onChange={(e) => setReport(e.target.value)} placeholder={isBn ? 'পানি, আলো-বাতাস, রাস্তা, মালিকের ব্যবহার' : 'Water, light, the street, the owner'} /></Field>
      <Field label={isBn ? 'ভিডিওর লিংক (YouTube, Facebook বা Drive)' : 'Link to the film (YouTube, Facebook or Drive)'}><input className={fieldClass} type="url" maxLength={500} value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} /></Field>
      <Button type="submit" size="sm" variant="primary" disabled={busy}>{isBn ? 'খবর পাঠান' : 'Send'}</Button>
    </form>
  );
};
