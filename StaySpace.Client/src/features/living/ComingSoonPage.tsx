import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { BellRing, CalendarCheck, MapPin } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ListingPhoto } from '../../components/ui/ListingPhoto';
import { EmptyNote, ErrorNote, Loading, PageIntro } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { dayText } from './shared';

interface ComingHome {
  propertyId: string;
  title: string;
  area: string;
  city: string;
  rent: number;
  photo?: string;
  freeFrom: string;
  freeNow: boolean;
  waiting: number;
  iWait: boolean;
}

export const ComingSoonPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  usePageMeta(
    isBn ? 'শিগগির খালি হবে এমন বাসা' : 'Homes that will be free soon',
    isBn ? 'ভাড়াটিয়া নোটিশ দিয়েছেন এমন বাসা আগে থেকেই দেখুন, খালি হলে খবর পান।' : 'See homes before they are empty and get told when they are.',
  );
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['coming'], queryFn: () => getData<ComingHome[]>('/client/market/coming') });
  const wait = useMutation({
    mutationFn: (id: string) => postData<boolean>(`/client/market/coming/${id}/wait`),
    onSuccess: (waiting) =>
      toast.success(waiting ? (isBn ? 'খালি হলেই আপনাকে জানানো হবে।' : 'We will tell you when it is free.') : isBn ? 'তালিকা থেকে নাম সরানো হয়েছে।' : 'Removed from the list.'),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['coming'] }),
  });
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'শিগগির খালি হবে' : 'Free soon'}>
        {isBn ? 'এসব বাসার ভাড়াটিয়া ছাড়ার নোটিশ দিয়েছেন। নাম লিখিয়ে রাখলে খালি হওয়ার পর সবার সঙ্গে আপনিও খবর পাবেন।' : 'The tenants of these homes have given notice. Put your name down to be told when one is free.'}
      </PageIntro>
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorNote error={error} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyNote>
          {isBn ? 'এখন এমন কোনো বাসা নেই। ' : 'Nothing at the moment. '}
          <Link to="/wanted" className="font-bold text-teal-700 hover:underline">{isBn ? 'নিজের চাহিদা লিখে রাখুন' : 'Write down what you need'}</Link>
        </EmptyNote>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((h) => (
            <li key={h.propertyId} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <ListingPhoto src={h.photo} alt={h.title} className="h-40 w-full object-cover" />
              <div className="flex flex-1 flex-col p-4">
                <p className="flex items-center gap-1.5 text-sm font-bold text-amber-700">
                  <CalendarCheck className="h-4 w-4" /> {isBn ? `${dayText(h.freeFrom, true)} থেকে` : `From ${dayText(h.freeFrom, false)}`}
                </p>
                <p className="mt-1 truncate font-bold text-slate-800">{h.title}</p>
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-600"><MapPin className="h-4 w-4 shrink-0" /> {h.area}, {h.city}</p>
                <p className="mt-2 text-lg font-extrabold text-teal-700">{taka(h.rent)}</p>
                <p className="mb-4 text-xs text-slate-500">
                  {h.waiting > 0 && (isBn ? `${h.waiting.toLocaleString('bn-BD')} জন অপেক্ষায়` : `${h.waiting} waiting`)}
                </p>
                <div className="mt-auto">
                  {h.freeNow ? (
                    <Button variant="primary" className="w-full" onClick={() => navigate(`/property/${h.propertyId}`)}>
                      {isBn ? 'এখনই জায়গা আছে, দেখুন' : 'A place is free now, see it'}
                    </Button>
                  ) : (
                    <Button
                      variant={h.iWait ? 'outline' : 'primary'}
                      className="w-full"
                      disabled={wait.isPending}
                      onClick={() => (isAuthenticated ? wait.mutate(h.propertyId) : navigate('/login?redirect=/coming-soon'))}
                    >
                      <BellRing className="h-4 w-4" /> {h.iWait ? (isBn ? 'নাম সরান' : 'Remove my name') : isBn ? 'খালি হলে জানান' : 'Tell me when free'}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
