import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CalendarClock, CalendarPlus, MapPin, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyNote, ErrorNote, Loading, PageIntro, SignInPrompt } from '../../components/ui/PageParts';
import { buildVisitCalendar, downloadFile } from '../../lib/calendar';
import { errorText, formatDateTime, getData, postData } from '../../lib/apiHelpers';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import type { VisitSlot } from '../../types/community.types';

export const addToCalendar = (visit: VisitSlot, isBn: boolean) =>
  downloadFile(
    'stayspace-visit.ics',
    buildVisitCalendar(visit, `${isBn ? 'বাসা দেখা' : 'Home visit'}: ${visit.propertyTitle}`),
    'text/calendar;charset=utf-8',
  );

export const VisitsPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  usePageMeta(isBn ? 'আমার বাসা দেখার সময়' : 'My visits', isBn ? 'বুক করা সময়গুলো' : 'Your booked visits', { noIndex: true });

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'আমার বাসা দেখার সময়' : 'My visits'}>
        {isBn ? 'যেসব বাসা দেখতে যাবেন, তার সময় ও ঠিকানা।' : 'Times and addresses of the homes you plan to see.'}
      </PageIntro>
      {isAuthenticated ? (
        <MyVisits isBn={isBn} />
      ) : (
        <SignInPrompt>{isBn ? 'আপনার সময়গুলো দেখতে লগইন করুন।' : 'Sign in to see your visits.'}</SignInPrompt>
      )}
    </div>
  );
};

const MyVisits: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['visits', 'mine'],
    queryFn: () => getData<VisitSlot[]>('/client/visits/mine'),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => postData(`/client/visits/${id}/cancel`),
    onSuccess: () => {
      toast.success(isBn ? 'বাতিল হয়েছে।' : 'Cancelled.');
      void queryClient.invalidateQueries({ queryKey: ['visits'] });
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  // Uses the timer of the Safety page: no answer in two hours means the trusted contact is told.
  const leave = useMutation({
    mutationFn: async (visit: VisitSlot) => {
      const status = await getData<{ profile?: { trustedContact1Phone?: string; trustedContact1Email?: string } }>('/client/safety/status');
      if (!status?.profile?.trustedContact1Phone && !status?.profile?.trustedContact1Email) return false;
      await postData('/client/safety/check-in/start', { destinationLabel: visit.propertyTitle, durationMinutes: 120, locationConsentGranted: false });
      return true;
    },
    onSuccess: (started) => {
      if (started) toast.success(isBn ? '২ ঘণ্টার মধ্যে "নিরাপদে আছি" চাপুন। না চাপলে পরিচিতজনকে জানানো হবে।' : 'Press "I am safe" within 2 hours, or your contact is told.', { duration: 7000 });
      else toast.error(isBn ? 'আগে একজন পরিচিতজনের নম্বর বা ইমেইল দিন।' : 'Add a trusted contact first.');
      navigate('/portal/tenant/safety');
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  if (isLoading) return <Loading />;
  if (isError) return <ErrorNote error={error} onRetry={() => void refetch()} />;
  if (!data?.length)
    return (
      <EmptyNote>
        {isBn ? 'এখনো কোনো সময় বুক করেননি। ' : 'You have not booked a visit yet. '}
        <Link to="/search" className="font-bold text-teal-700 hover:underline">
          {isBn ? 'বাসা খুঁজুন' : 'Find a home'}
        </Link>
      </EmptyNote>
    );

  return (
    <ul className="space-y-4">
      {data.map((visit) => {
        const isPast = new Date(visit.startsAt).getTime() < Date.now();
        return (
          <li key={visit.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="flex items-center gap-2 font-bold text-teal-700">
              <CalendarClock className="h-5 w-5" /> {formatDateTime(visit.startsAt, isBn)}
            </p>
            <Link to={`/property/${visit.propertyId}`} className="mt-2 block font-semibold text-slate-800 hover:text-teal-700">
              {visit.propertyTitle}
            </Link>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 shrink-0" /> {visit.propertyAddress}
            </p>
            {visit.meetCode && !isPast && (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                {isBn ? 'দরজার কোড' : 'Door code'} <strong className="font-mono text-lg tracking-widest text-slate-900">{visit.meetCode}</strong>
                <span className="block text-xs text-slate-600">
                  {isBn ? 'আসল মালিকের কাছেও একই কোড আছে। আগে তাঁকে প্রথম দুই সংখ্যা বলতে বলুন।' : 'The real owner has the same code. Ask them for the first two digits.'}
                </span>
              </p>
            )}
            {isPast ? (
              <p className="mt-3 text-xs font-semibold text-slate-500">{isBn ? 'সময় পার হয়ে গেছে' : 'Past visit'}</p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => addToCalendar(visit, isBn)}>
                  <CalendarPlus className="h-4 w-4" /> {isBn ? 'ক্যালেন্ডারে রাখুন' : 'Add to calendar'}
                </Button>
                <Button size="sm" variant="outline" disabled={leave.isPending} onClick={() => leave.mutate(visit)}>
                  <ShieldCheck className="h-4 w-4" /> {isBn ? 'দেখতে বের হচ্ছি' : 'I am leaving now'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={cancel.isPending}
                  onClick={() => {
                    if (window.confirm(isBn ? 'এই সময়টি বাতিল করবেন?' : 'Cancel this visit?')) cancel.mutate(visit.id);
                  }}
                >
                  {isBn ? 'বাতিল করুন' : 'Cancel visit'}
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
