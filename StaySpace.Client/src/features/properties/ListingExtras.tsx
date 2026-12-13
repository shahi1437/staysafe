import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertTriangle, CalendarClock, Clock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { errorText, formatDateTime, getData, postData, taka } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import type { ListingInsight, VisitSlot } from '../../types/community.types';

export const useListingInsight = (propertyId?: string) =>
  useQuery({
    queryKey: ['insight', propertyId],
    queryFn: () => getData<ListingInsight>(`/client/insights/property/${propertyId}`),
    enabled: Boolean(propertyId),
    staleTime: 5 * 60_000,
  });

export function replyTimeText(minutes: number, isBn: boolean): string {
  if (minutes <= 60) return isBn ? 'মালিক সাধারণত ১ ঘণ্টার মধ্যে উত্তর দেন' : 'Owner usually replies within an hour';
  if (minutes <= 360) return isBn ? 'মালিক সাধারণত কয়েক ঘণ্টার মধ্যে উত্তর দেন' : 'Owner usually replies within a few hours';
  if (minutes <= 1440) return isBn ? 'মালিক সাধারণত এক দিনের মধ্যে উত্তর দেন' : 'Owner usually replies within a day';
  return isBn ? 'মালিকের উত্তর দিতে এক দিনের বেশি লাগে' : 'Owner usually takes more than a day to reply';
}

/** Shown only when the server has enough real data; otherwise nothing is claimed. */
export const ListingInsightNote: React.FC<{ insight?: ListingInsight; rent: number }> = ({ insight, rent }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  if (!insight) return null;
  const { typicalRent, ownerReplyMinutes } = insight;

  return (
    <>
      {insight.isUnusuallyLow && (
        <div className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <p>
            {isBn
              ? 'এই ভাড়া এলাকার সাধারণ ভাড়ার চেয়ে অনেক কম। বাসা নিজে দেখার আগে কোনো টাকা পাঠাবেন না।'
              : 'This rent is far below what is usual here. Do not send money before seeing the home yourself.'}
          </p>
        </div>
      )}
      {typicalRent != null && (
        <p className="text-sm text-slate-600">
          {isBn ? 'এই ধরনের বাসার সাধারণ ভাড়া' : 'Typical rent for similar homes'} ({insight.comparedWith}):{' '}
          <strong className="text-slate-800">{taka(typicalRent)}</strong>
          {rent < typicalRent * 0.95
            ? isBn ? '। এটি তার চেয়ে কম।' : '. This one is lower.'
            : rent > typicalRent * 1.05
            ? isBn ? '। এটি তার চেয়ে বেশি।' : '. This one is higher.'
            : isBn ? '। এটি প্রায় সমান।' : '. This one is about the same.'}
        </p>
      )}
      {ownerReplyMinutes != null && (
        <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <Clock className="h-4 w-4 shrink-0 text-teal-600" /> {replyTimeText(ownerReplyMinutes, isBn)}
        </p>
      )}
    </>
  );
};

export const VisitBooking: React.FC<{ propertyId: string; canBook: boolean }> = ({ propertyId, canBook }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['visits', 'property', propertyId, isAuthenticated],
    queryFn: () => getData<VisitSlot[]>(`/client/visits/property/${propertyId}`),
  });
  const book = useMutation({
    mutationFn: (id: string) => postData(`/client/visits/${id}/book`),
    onSuccess: () => {
      toast.success(isBn ? 'সময় বুক হয়েছে।' : 'Visit booked.');
      navigate('/visits');
    },
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['visits'] }),
  });

  if (!data?.length) return null;

  return (
    <section>
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-slate-800">
        <CalendarClock className="h-5 w-5 text-teal-600" /> {isBn ? 'বাসা দেখতে যাওয়ার সময়' : 'Book a visit'}
      </h2>
      <p className="mb-4 text-sm text-slate-600">
        {isBn ? 'যে সময়ে সুবিধা, সেটি বেছে নিন।' : 'Pick a time that suits you.'}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {data.map((slot) => (
          <div key={slot.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <span className="text-sm font-medium text-slate-700">{formatDateTime(slot.startsAt, isBn)}</span>
            {slot.isMine ? (
              <span className="text-xs font-bold text-teal-700">{isBn ? 'আপনার বুকিং' : 'Yours'}</span>
            ) : canBook ? (
              <Button
                size="sm"
                variant="outline"
                disabled={book.isPending}
                onClick={() =>
                  isAuthenticated
                    ? book.mutate(slot.id)
                    : navigate(`/login?redirect=${encodeURIComponent(`/property/${propertyId}`)}`)
                }
              >
                {isBn ? 'বুক করুন' : 'Book'}
              </Button>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
};
