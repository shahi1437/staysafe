import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronRight, Users, UtensilsCrossed } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ErrorNote, Loading, PageIntro, SignInPrompt } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { errorText, getData, postData } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { MessBook } from './MessBook';
import type { MessListItem } from './messApi';

export const MessPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  usePageMeta(
    isBn ? 'মেসের হিসাব' : 'Mess manager',
    isBn ? 'মেসের মিল, বাজার ও মাস শেষের হিসাব বিনামূল্যে রাখুন। মিল রেট নিজে নিজে বের হয়।' : 'Keep meals, shopping and the month-end settlement of your mess for free.',
  );
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {isAuthenticated ? (
        <MyMesses isBn={isBn} />
      ) : (
        <>
          <Intro isBn={isBn} />
          <SignInPrompt>{isBn ? 'মেসের হিসাব রাখতে লগইন করুন। বিনামূল্যে।' : 'Sign in to keep your mess accounts. It is free.'}</SignInPrompt>
        </>
      )}
    </div>
  );
};

const Intro: React.FC<{ isBn: boolean }> = ({ isBn }) => (
  <PageIntro title={isBn ? 'মেসের হিসাব' : 'Mess manager'}>
    {isBn ? 'মিল, বাজার আর অন্য খরচ লিখুন। কে কত পাবে বা দেবে, মাস শেষে নিজে নিজে বের হবে।' : 'Write down meals, shopping and other costs. Who owes what is worked out for you.'}
  </PageIntro>
);

const MyMesses: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const [params, setParams] = useSearchParams();
  const openId = params.get('id');
  const queryClient = useQueryClient();
  const [name, setName] = React.useState('');
  // A shared link such as /mess?code=ABCD2345 fills the box.
  const [code, setCode] = React.useState(params.get('code') ?? '');
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['messes'], queryFn: () => getData<MessListItem[]>('/client/messes') });

  const open = (id: string) => setParams({ id });
  const start = useMutation({
    mutationFn: (join: boolean) => (join ? postData<string>('/client/messes/join', { code }) : postData<string>('/client/messes', { name })),
    onSuccess: (id) => {
      setName('');
      setCode('');
      void queryClient.invalidateQueries({ queryKey: ['messes'] });
      open(id);
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  if (openId) return <MessBook key={openId} id={openId} isBn={isBn} onBack={() => setParams({})} />;

  return (
    <>
      <Intro isBn={isBn} />
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : (
        (data?.length ?? 0) > 0 && (
          <ul className="mb-8 space-y-3">
            {data!.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => open(m.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left hover:border-teal-400 cursor-pointer"
                >
                  <span className="min-w-0">
                    <strong className="block truncate text-slate-800">{m.name}</strong>
                    <span className="text-sm text-slate-600">
                      {isBn ? `${m.memberCount.toLocaleString('bn-BD')} জন` : `${m.memberCount} people`}
                      {m.isManager && (isBn ? ', আপনি ম্যানেজার' : ', you manage it')}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-teal-600" />
                </button>
              </li>
            ))}
          </ul>
        )
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <form
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          onSubmit={(e) => {
            e.preventDefault();
            start.mutate(false);
          }}
        >
          <h2 className="flex items-center gap-2 font-bold text-slate-800">
            <UtensilsCrossed className="h-5 w-5 text-teal-600" /> {isBn ? 'নতুন মেস খুলুন' : 'Start a mess'}
          </h2>
          <Input label={isBn ? 'মেসের নাম' : 'Mess name'} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required />
          <Button type="submit" variant="primary" disabled={start.isPending || name.trim().length < 2}>
            {isBn ? 'শুরু করুন' : 'Start'}
          </Button>
        </form>
        <form
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          onSubmit={(e) => {
            e.preventDefault();
            start.mutate(true);
          }}
        >
          <h2 className="flex items-center gap-2 font-bold text-slate-800">
            <Users className="h-5 w-5 text-teal-600" /> {isBn ? 'কোড দিয়ে যোগ দিন' : 'Join with a code'}
          </h2>
          <Input
            label={isBn ? 'ম্যানেজারের দেওয়া কোড' : 'Code from the manager'}
            value={code}
            maxLength={12}
            autoComplete="off"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
          />
          <Button type="submit" variant="outline" disabled={start.isPending || code.trim().length < 8}>
            {isBn ? 'যোগ দিন' : 'Join'}
          </Button>
        </form>
      </div>
    </>
  );
};
