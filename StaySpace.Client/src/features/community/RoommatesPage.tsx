import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Check, Mail, Phone, Send, Trash2, Users, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { EmptyNote, ErrorNote, Loading, PageIntro, SignInPrompt } from '../../components/ui/PageParts';
import apiClient from '../../lib/apiClient';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useLiveNotifications, type LiveNotification } from '../../lib/liveUpdates';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import type { RoommateMatch, RoommateProfile, RoommateRequest } from '../../types/community.types';

const NEW_PROFILE: RoommateProfile = {
  gender: 'Male',
  sleepSchedule: 2,
  foodHabit: 3,
  smokes: false,
  acceptsSmoker: false,
  studyHabit: 2,
  cleanliness: 3,
  preferredArea: '',
  maxBudget: null,
  bio: '',
  isVisible: true,
};

type Option = { value: string; bn: string; en: string };
const SLEEP: Option[] = [
  { value: '1', bn: 'তাড়াতাড়ি ঘুমাই', en: 'Early sleeper' },
  { value: '2', bn: 'মাঝামাঝি সময়ে', en: 'In between' },
  { value: '3', bn: 'রাত জাগি', en: 'Night owl' },
];
const FOOD: Option[] = [
  { value: '1', bn: 'নিজে রান্না করি', en: 'I cook' },
  { value: '2', bn: 'মেস বা বাইরের খাবার', en: 'Mess or outside food' },
  { value: '3', bn: 'যেকোনোটা চলে', en: 'Either is fine' },
];
const STUDY: Option[] = [
  { value: '1', bn: 'একদম চুপচাপ চাই', en: 'Need silence' },
  { value: '2', bn: 'মোটামুটি শান্ত', en: 'Fairly quiet' },
  { value: '3', bn: 'আড্ডা ও গ্রুপ স্টাডি', en: 'Social, group study' },
];
const CLEAN: Option[] = [
  { value: '1', bn: '১ - বেশি খেয়াল করি না', en: '1 - Relaxed' },
  { value: '2', bn: '২', en: '2' },
  { value: '3', bn: '৩ - মোটামুটি', en: '3 - Average' },
  { value: '4', bn: '৪', en: '4' },
  { value: '5', bn: '৫ - খুব গোছানো', en: '5 - Very tidy' },
];

const canUse = (role?: string) => role === 'Seeker' || role === 'Tenant';

export const RoommatesPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated, user } = useAuthStore();
  usePageMeta(
    isBn ? 'রুমমেট খুঁজুন' : 'Find a roommate',
    isBn ? 'ঘুম, খাবার, পড়াশোনা ও পরিচ্ছন্নতার অভ্যাস মিলিয়ে রুমমেট খুঁজুন।' : 'Find a roommate whose habits match yours.',
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'অভ্যাস মিলিয়ে রুমমেট খুঁজুন' : 'Find a roommate who lives like you'}>
        {isBn
          ? 'কয়েকটি প্রশ্নের উত্তর দিন। ১০০-র মধ্যে কত মিল, তা দেখাবে। দুজন রাজি হলে তবেই ফোন ও ইমেইল দেখা যাবে।'
          : 'Answer a few questions to see a match score out of 100. Phone and email appear only after both people agree.'}
      </PageIntro>
      {!isAuthenticated ? (
        <SignInPrompt>{isBn ? 'রুমমেট খুঁজতে লগইন করুন।' : 'Sign in to find a roommate.'}</SignInPrompt>
      ) : !canUse(user?.role) ? (
        <EmptyNote>
          {isBn ? 'এই সুবিধা শুধু বাসা সন্ধানী ও ভাড়াটিয়াদের জন্য।' : 'This is for seekers and tenants only.'}
        </EmptyNote>
      ) : (
        <Roommates isBn={isBn} />
      )}
    </div>
  );
};

const Roommates: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const queryClient = useQueryClient();
  const profile = useQuery({
    queryKey: ['roommates', 'profile'],
    queryFn: async () => (await getData<RoommateProfile | null>('/client/roommates/profile')) ?? null,
  });
  const hasProfile = Boolean(profile.data);
  const matches = useQuery({
    queryKey: ['roommates', 'matches'],
    queryFn: () => getData<RoommateMatch[]>('/client/roommates/matches'),
    enabled: hasProfile,
  });
  const requests = useQuery({
    queryKey: ['roommates', 'requests'],
    queryFn: () => getData<RoommateRequest[]>('/client/roommates/requests'),
    enabled: hasProfile,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['roommates'] });
  // A new match or request shows up on an open page without a refresh.
  useLiveNotifications(
    React.useCallback(
      (item: LiveNotification) => {
        if (item.url?.startsWith('/roommates')) void queryClient.invalidateQueries({ queryKey: ['roommates'] });
      },
      [queryClient],
    ),
  );
  const fail = (error: unknown) => toast.error(errorText(error, isBn));

  const send = useMutation({
    mutationFn: (toUserId: string) => postData('/client/roommates/requests', { toUserId }),
    onSuccess: () => {
      toast.success(isBn ? 'অনুরোধ পাঠানো হয়েছে।' : 'Request sent.');
      void refresh();
    },
    onError: fail,
  });
  const respond = useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: 'accept' | 'decline' }) =>
      postData(`/client/roommates/requests/${id}/${answer}`),
    onSuccess: refresh,
    onError: fail,
  });

  if (profile.isLoading) return <Loading />;
  if (profile.isError) return <ErrorNote error={profile.error} onRetry={() => void profile.refetch()} />;

  return (
    <div className="grid gap-6 lg:grid-cols-5 items-start">
      <ProfileForm key={String(hasProfile)} isBn={isBn} saved={profile.data ?? null} onChanged={refresh} />

      <div className="lg:col-span-3 space-y-6">
        {(requests.data?.length ?? 0) > 0 && (
          <Card>
            <CardHeader>
              <h2 className="font-bold text-slate-800">{isBn ? 'অনুরোধ' : 'Requests'}</h2>
            </CardHeader>
            <CardBody className="space-y-3">
              {requests.data!.map((request) => (
                <div key={request.id} className="rounded-xl border border-slate-200 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-slate-700">
                      <strong>{request.otherName}</strong>{' '}
                      {request.isIncoming
                        ? isBn ? 'আপনার সাথে থাকতে চান' : 'wants to share with you'
                        : isBn ? '-কে আপনি অনুরোধ করেছেন' : 'received your request'}
                    </p>
                    {request.status === 'Pending' && request.isIncoming ? (
                      <div className="flex gap-2">
                        <Button size="sm" disabled={respond.isPending} onClick={() => respond.mutate({ id: request.id, answer: 'accept' })}>
                          <Check className="h-4 w-4" /> {isBn ? 'রাজি' : 'Accept'}
                        </Button>
                        <Button size="sm" variant="secondary" disabled={respond.isPending} onClick={() => respond.mutate({ id: request.id, answer: 'decline' })}>
                          <X className="h-4 w-4" /> {isBn ? 'না' : 'Decline'}
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500">
                        {request.status === 'Accepted'
                          ? isBn ? 'দুজনই রাজি' : 'Accepted'
                          : request.status === 'Declined'
                          ? isBn ? 'রাজি হননি' : 'Declined'
                          : isBn ? 'উত্তরের অপেক্ষায়' : 'Waiting'}
                      </span>
                    )}
                  </div>
                  {request.message && <p className="mt-2 text-slate-600">{request.message}</p>}
                  {request.otherPhone && (
                    <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-teal-700">
                      <a href={`tel:${request.otherPhone}`} className="inline-flex items-center gap-1.5 hover:underline">
                        <Phone className="h-4 w-4" /> {request.otherPhone}
                      </a>
                      {request.otherEmail && (
                        <a href={`mailto:${request.otherEmail}`} className="inline-flex items-center gap-1.5 hover:underline">
                          <Mail className="h-4 w-4" /> {request.otherEmail}
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </CardBody>
          </Card>
        )}

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-bold text-slate-800">
            <Users className="h-5 w-5 text-teal-600" /> {isBn ? 'যাদের সাথে মিল আছে' : 'Your matches'}
          </h2>
          {!hasProfile ? (
            <EmptyNote>{isBn ? 'আগে নিজের অভ্যাসগুলো সেভ করুন, তারপর মিল দেখাবে।' : 'Save your habits first to see matches.'}</EmptyNote>
          ) : matches.isLoading ? (
            <Loading />
          ) : matches.isError ? (
            <ErrorNote error={matches.error} onRetry={() => void matches.refetch()} />
          ) : matches.data?.length === 0 ? (
            <EmptyNote>
              {isBn
                ? 'আপনার তথ্য সেভ আছে। মিল আছে এমন কেউ যোগ দিলে নোটিফিকেশন (🔔) দিয়ে আপনাকে জানানো হবে।'
                : 'Your habits are saved. We will send you a notification (🔔) when someone who fits you joins.'}
            </EmptyNote>
          ) : (
            matches.data?.map((match) => (
              <MatchCard key={match.userId} isBn={isBn} match={match} busy={send.isPending} onSend={() => send.mutate(match.userId)} />
            ))
          )}
        </section>
      </div>
    </div>
  );
};

const labelOf = (options: Option[], value: number, isBn: boolean) => {
  const option = options.find((o) => o.value === String(value));
  return option ? (isBn ? option.bn : option.en) : '';
};

const MatchCard: React.FC<{ isBn: boolean; match: RoommateMatch; busy: boolean; onSend: () => void }> = ({ isBn, match, busy, onSend }) => {
  const { profile } = match;
  const habits = [
    labelOf(SLEEP, profile.sleepSchedule, isBn),
    labelOf(FOOD, profile.foodHabit, isBn),
    labelOf(STUDY, profile.studyHabit, isBn),
    profile.smokes ? (isBn ? 'ধূমপান করেন' : 'Smokes') : isBn ? 'ধূমপান করেন না' : 'Does not smoke',
  ];
  const status = {
    Sent: isBn ? 'অনুরোধ পাঠানো হয়েছে' : 'Request sent',
    Received: isBn ? 'তিনি অনুরোধ করেছেন, উপরে দেখুন' : 'Sent you a request, see above',
    Accepted: isBn ? 'দুজনই রাজি' : 'Accepted',
    Declined: isBn ? 'রাজি হননি' : 'Declined',
    None: '',
  }[match.requestStatus];

  return (
    <div className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-teal-50 text-teal-700">
        <span className="text-2xl font-extrabold leading-none">{match.score}</span>
        <span className="text-[11px] font-semibold">/ 100</span>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-bold text-slate-800">{match.firstName}</p>
        <p className="text-sm text-slate-600">{habits.filter(Boolean).join(' · ')}</p>
        {(profile.preferredArea || profile.maxBudget) && (
          <p className="text-sm text-slate-600">
            {profile.preferredArea}
            {profile.preferredArea && profile.maxBudget ? ' · ' : ''}
            {profile.maxBudget ? `${isBn ? 'বাজেট' : 'Budget'} ${taka(profile.maxBudget)}` : ''}
          </p>
        )}
        {profile.bio && <p className="text-sm text-slate-700 break-words">{profile.bio}</p>}
      </div>
      <div className="shrink-0 self-start">
        {match.requestStatus === 'None' ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={onSend}>
            <Send className="h-4 w-4" /> {isBn ? 'অনুরোধ পাঠান' : 'Send request'}
          </Button>
        ) : (
          <span className="text-xs font-semibold text-slate-500">{status}</span>
        )}
      </div>
    </div>
  );
};

const ProfileForm: React.FC<{ isBn: boolean; saved: RoommateProfile | null; onChanged: () => void }> = ({ isBn, saved, onChanged }) => {
  const [form, setForm] = React.useState<RoommateProfile>(saved ?? NEW_PROFILE);
  const set = (change: Partial<RoommateProfile>) => setForm((current) => ({ ...current, ...change }));
  const options = (list: Option[]) => list.map((o) => ({ value: o.value, label: isBn ? o.bn : o.en }));

  const save = useMutation({
    mutationFn: () => apiClient.put('/client/roommates/profile', form),
    onSuccess: () => {
      toast.success(isBn ? 'সেভ হয়েছে। রুমমেট মিললে আপনাকে জানানো হবে।' : 'Saved. We will tell you when a roommate matches.');
      onChanged();
    },
    onError: (error) => toast.error(errorText(error, isBn)),
  });
  const remove = useMutation({
    mutationFn: () => apiClient.delete('/client/roommates/profile'),
    onSuccess: onChanged,
    onError: (error) => toast.error(errorText(error, isBn)),
  });

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <h2 className="font-bold text-slate-800">{isBn ? 'আপনার অভ্যাস' : 'Your habits'}</h2>
      </CardHeader>
      <CardBody>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          {saved && (
            <p className="flex items-center gap-2 rounded-xl bg-teal-50 px-4 py-2.5 text-sm font-medium text-teal-700">
              <Check className="h-4 w-4 shrink-0" />
              {isBn ? 'আপনার তথ্য সেভ আছে। চাইলে বদলে আবার সেভ করুন।' : 'Your habits are saved. You can change them and save again.'}
            </p>
          )}
          <p className="text-sm text-slate-600">
            {isBn ? 'তীর চিহ্নের ঘরগুলোতে চাপ দিয়ে তালিকা থেকে বেছে নিন।' : 'Tap a box with an arrow and choose from the list.'}
          </p>
          <Select
            id="rm-gender"
            label={isBn ? 'আপনি (শুধু একই লিঙ্গের মানুষ দেখাবে)' : 'You are (only the same gender is shown)'}
            value={form.gender}
            onChange={(e) => set({ gender: e.target.value as RoommateProfile['gender'] })}
            options={[
              { value: 'Male', label: isBn ? 'পুরুষ' : 'Male' },
              { value: 'Female', label: isBn ? 'নারী' : 'Female' },
            ]}
          />
          <Select id="rm-sleep" label={isBn ? 'ঘুমের সময়' : 'Sleep'} value={String(form.sleepSchedule)} onChange={(e) => set({ sleepSchedule: Number(e.target.value) })} options={options(SLEEP)} />
          <Select id="rm-food" label={isBn ? 'খাবার' : 'Food'} value={String(form.foodHabit)} onChange={(e) => set({ foodHabit: Number(e.target.value) })} options={options(FOOD)} />
          <Select id="rm-study" label={isBn ? 'পড়াশোনা ও শব্দ' : 'Study and noise'} value={String(form.studyHabit)} onChange={(e) => set({ studyHabit: Number(e.target.value) })} options={options(STUDY)} />
          <Select id="rm-clean" label={isBn ? 'পরিচ্ছন্নতা' : 'Cleanliness'} value={String(form.cleanliness)} onChange={(e) => set({ cleanliness: Number(e.target.value) })} options={options(CLEAN)} />
          <div className="space-y-2 text-sm text-slate-700">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-teal-600" checked={form.smokes} onChange={(e) => set({ smokes: e.target.checked })} />
              {isBn ? 'আমি ধূমপান করি' : 'I smoke'}
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-teal-600" checked={form.acceptsSmoker} onChange={(e) => set({ acceptsSmoker: e.target.checked })} />
              {isBn ? 'রুমমেট ধূমপান করলে সমস্যা নেই' : 'A roommate who smokes is fine'}
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-teal-600" checked={form.isVisible} onChange={(e) => set({ isVisible: e.target.checked })} />
              {isBn ? 'অন্যরা আমাকে দেখতে পাবে' : 'Show me to others'}
            </label>
          </div>
          <Input id="rm-area" label={isBn ? 'পছন্দের এলাকা' : 'Preferred area'} maxLength={100} value={form.preferredArea} onChange={(e) => set({ preferredArea: e.target.value })} />
          <Input
            id="rm-budget"
            type="number"
            min={0}
            label={isBn ? 'মাসিক বাজেট (টাকা)' : 'Monthly budget (BDT)'}
            value={form.maxBudget ?? ''}
            onChange={(e) => set({ maxBudget: e.target.value ? Number(e.target.value) : null })}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rm-bio" className="text-sm font-medium text-slate-700">
              {isBn ? 'নিজের সম্পর্কে (ফোন নম্বর দেবেন না)' : 'About you (no phone numbers)'}
            </label>
            <textarea
              id="rm-bio"
              rows={3}
              maxLength={300}
              value={form.bio}
              onChange={(e) => set({ bio: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <Button type="submit" className="w-full" loading={save.isPending}>
            {saved ? (isBn ? 'পরিবর্তন সেভ করুন' : 'Save changes') : isBn ? 'সেভ করে মিল দেখুন' : 'Save and see matches'}
          </Button>
          {saved && (
            <Button type="button" variant="ghost" className="w-full" loading={remove.isPending} onClick={() => remove.mutate()}>
              <Trash2 className="h-4 w-4" /> {isBn ? 'রুমমেট প্রোফাইল মুছুন' : 'Delete roommate profile'}
            </Button>
          )}
        </form>
      </CardBody>
    </Card>
  );
};
