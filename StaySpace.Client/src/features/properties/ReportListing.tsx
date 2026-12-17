import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CalendarCheck, Flag } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { errorText, postData } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';

const REASONS = [
  { id: 'AlreadyRented', bn: 'বাসাটি আর খালি নেই', en: 'Already rented' },
  { id: 'Fake', bn: 'নকল ছবি বা বাসা', en: 'Fake photos or home' },
  { id: 'AskedAdvance', bn: 'দেখার আগে টাকা চেয়েছে', en: 'Asked for money before a visit' },
  { id: 'Broker', bn: 'দালাল', en: 'A broker' },
  { id: 'WrongPrice', bn: 'ভাড়া বা তথ্য ভুল', en: 'Wrong rent or details' },
  { id: 'Other', bn: 'অন্য কিছু', en: 'Something else' },
];

export const ReportListing: React.FC<{ propertyId: string }> = ({ propertyId }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [details, setDetails] = React.useState('');
  const send = useMutation({
    mutationFn: () => postData('/client/listing-trust/report', { propertyId, reason, details }),
    onSuccess: () => {
      toast.success(isBn ? 'ধন্যবাদ। অ্যাডমিন দেখবেন।' : 'Thank you. An admin will check it.');
      setOpen(false);
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  return (
    <>
      <button
        type="button"
        onClick={() => (isAuthenticated ? setOpen(true) : navigate(`/login?redirect=${encodeURIComponent(`/property/${propertyId}`)}`))}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-rose-700 cursor-pointer"
      >
        <Flag className="h-4 w-4" /> {isBn ? 'বিজ্ঞাপনে সমস্যা আছে?' : 'Report this listing'}
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={isBn ? 'কী সমস্যা?' : 'What is wrong?'}>
        <form
          className="space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
        >
          <fieldset className="space-y-2">
            <legend className="sr-only">{isBn ? 'কারণ' : 'Reason'}</legend>
            {REASONS.map((r) => (
              <label key={r.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700">
                <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} className="accent-teal-600" />
                {isBn ? r.bn : r.en}
              </label>
            ))}
          </fieldset>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={500}
            rows={3}
            aria-label={isBn ? 'বিস্তারিত' : 'Details'}
            placeholder={isBn ? 'চাইলে বিস্তারিত লিখুন' : 'Add details if you like'}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <Button type="submit" variant="primary" className="w-full" loading={send.isPending} disabled={!reason || send.isPending}>
            {isBn ? 'জানান' : 'Send report'}
          </Button>
        </form>
      </Modal>
    </>
  );
};

/** Says nothing when the owner has never confirmed, instead of guessing. */
export const FreshnessNote: React.FC<{ confirmedAt?: string }> = ({ confirmedAt }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  if (!confirmedAt) return null;
  const days = Math.max(0, Math.floor((Date.now() - new Date(confirmedAt).getTime()) / 86_400_000));
  const n = days.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
      <CalendarCheck className="h-4 w-4 shrink-0 text-teal-600" />
      {days === 0
        ? isBn ? 'মালিক আজ জানিয়েছেন বাসাটি খালি আছে' : 'Owner confirmed today that it is available'
        : isBn ? `মালিক ${n} দিন আগে জানিয়েছেন বাসাটি খালি আছে` : `Owner confirmed ${n} day${days === 1 ? '' : 's'} ago that it is available`}
    </p>
  );
};
