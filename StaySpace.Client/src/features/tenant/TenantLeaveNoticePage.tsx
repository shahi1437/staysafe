import React from 'react';
import {
  CalendarClock,
  CheckCircle2,
  DoorOpen,
  FileWarning,
  Home,
  Loader2,
  Megaphone,
  Send,
  ShieldCheck,
  Star,
  Undo2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import apiClient from '../../lib/apiClient';
import { useI18nStore } from '../../store/i18nStore';

export interface VacateNoticeItem {
  id: string;
  tenantId: string;
  tenantName: string;
  propertyId: string;
  propertyTitle: string;
  propertyArea: string;
  roomNumber?: string;
  seatLabel?: string;
  monthlyRent: number;
  requestedMoveOutDate: string;
  submittedAt: string;
  daysUntilMoveOut: number;
  isOneMonthCompliant: boolean;
  isEarlyLeaveException: boolean;
  reason: string;
  comments?: string;
  forwardingPhone?: string;
  status: 'PendingReview' | 'Acknowledged' | 'AdListed' | 'Completed' | 'Withdrawn';
  ownerAcknowledgedAt?: string;
  ownerNote?: string;
  adminNote?: string;
  linkedAdvertisementId?: string;
  adPublishedAt?: string;
}

interface VacateEligibility {
  hasActiveTenancy: boolean;
  hasOpenNotice: boolean;
  propertyId?: string;
  propertyTitle?: string;
  propertyArea?: string;
  roomNumber?: string;
  seatLabel?: string;
  monthlyRent: number;
  minimumStandardDate: string;
  activeNotice?: VacateNoticeItem | null;
  history: VacateNoticeItem[];
}

const REASONS = [
  { value: 'JobTransfer', en: 'Job Transfer / Workplace Move', bn: 'চাকরি স্থানান্তর' },
  { value: 'StudyCompleted', en: 'Graduation / Semester End', bn: 'পড়াশোনা / সেমিস্টার শেষ' },
  { value: 'Upgrading', en: 'Moving to Larger Room / Flat', bn: 'বড় রুম বা ফ্ল্যাটে যাওয়া' },
  { value: 'Relocation', en: 'Area Relocation / Family Move', bn: 'এলাকা পরিবর্তন' },
  { value: 'Financial', en: 'Budget Adjustment', bn: 'বাজেট সমন্বয়' },
  { value: 'Other', en: 'Other Personal Reason', bn: 'অন্যান্য কারণ' },
];

const STATUS_BADGE: Record<string, 'warning' | 'info' | 'success' | 'neutral'> = {
  PendingReview: 'warning',
  Acknowledged: 'info',
  AdListed: 'success',
  Completed: 'success',
  Withdrawn: 'neutral',
};

export const TenantLeaveNoticePage: React.FC = () => {
  const { lang } = useI18nStore();
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [data, setData] = React.useState<VacateEligibility | null>(null);

  const [moveOutDate, setMoveOutDate] = React.useState('');
  const [reason, setReason] = React.useState('Relocation');
  const [forwardingPhone, setForwardingPhone] = React.useState('');
  const [comments, setComments] = React.useState('');
  const [earlyException, setEarlyException] = React.useState(false);

  // Quick verified stay review before move-out
  const [reviewRating, setReviewRating] = React.useState(5);
  const [reviewComment, setReviewComment] = React.useState('');
  const [submittingReview, setSubmittingReview] = React.useState(false);
  const [reviewPosted, setReviewPosted] = React.useState(false);

  const loadStatus = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/client/vacate-notices/me');
      const payload: VacateEligibility = res.data?.data ?? res.data;
      setData(payload);
      if (payload?.minimumStandardDate) {
        setMoveOutDate((prev) => prev || payload.minimumStandardDate.slice(0, 10));
      }
    } catch {
      toast.error(lang === 'bn' ? 'লিভ নোটিশের তথ্য লোড করা যায়নি।' : 'Could not load move-out notice status.');
    } finally {
      setLoading(false);
    }
  }, [lang]);

  React.useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const minStdDateStr = data?.minimumStandardDate ? data.minimumStandardDate.slice(0, 10) : '';
  const isUnder30Days = Boolean(moveOutDate && minStdDateStr && moveOutDate < minStdDateStr);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveOutDate) {
      toast.error(lang === 'bn' ? 'বাসা ছাড়ার তারিখ নির্বাচন করুন।' : 'Please choose a target move-out date.');
      return;
    }
    if (isUnder30Days && !earlyException) {
      toast.error(
        lang === 'bn'
          ? '১ মাসের কম নোটিশের জন্য Emergency Early Leave চেক করুন।'
          : 'Dates under 30 days require selecting Emergency Early Leave with a reason.',
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiClient.post('/client/vacate-notices', {
        requestedMoveOutDate: new Date(`${moveOutDate}T00:00:00Z`).toISOString(),
        reason,
        comments: comments.trim() || undefined,
        forwardingPhone: forwardingPhone.trim() || undefined,
        isEarlyLeaveException: isUnder30Days ? true : earlyException,
      });
      toast.success(
        res.data?.message ||
          (lang === 'bn'
            ? 'বাসা ছাড়ার ফর্ম জমা হয়েছে — মালিক ও অ্যাডমিন নোটিফাই হয়েছেন!'
            : 'Leave notice submitted! Landlord and Admin notified.'),
      );
      setComments('');
      setEarlyException(false);
      await loadStatus();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit move-out notice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (noticeId: string) => {
    try {
      setSubmitting(true);
      await apiClient.post(`/client/vacate-notices/${noticeId}/withdraw`);
      toast.success(lang === 'bn' ? 'লিভ নোটিশ প্রত্যাহার করা হয়েছে।' : 'Leave notice withdrawn.');
      await loadStatus();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not withdraw notice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitStayReview = async (e: React.FormEvent, propertyId: string) => {
    e.preventDefault();
    if (!reviewComment.trim()) {
      toast.error(lang === 'bn' ? 'দয়া করে সংক্ষেপে আপনার অভিজ্ঞতা লিখুন।' : 'Please write a brief review comment.');
      return;
    }
    try {
      setSubmittingReview(true);
      await apiClient.post('/client/engagement/reviews', {
        propertyId,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewPosted(true);
      toast.success(
        lang === 'bn'
          ? 'আপনার Verified Review সফলভাবে প্রকাশিত হয়েছে!'
          : 'Your verified residence review has been published!',
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
        <p className="text-slate-500 font-medium">
          {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading leave notice status...'}
        </p>
      </div>
    );
  }

  const active = data?.activeNotice;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          {lang === 'bn' ? 'বাসা ছাড়ার নোটিশ ফর্ম (১ মাস আগে)' : 'Move-Out Leave Form (1-Month Prior Notice)'}
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          {lang === 'bn'
            ? 'বাসা ছাড়ার অন্তত ১ মাস আগে এই ফর্মটি পূরণ করলে মালিক ও StaySpace Admin নতুন ভাড়াটিয়ার জন্য সাইটে বিজ্ঞাপন প্রকাশ করতে পারবেন।'
            : 'Submit this form at least 30 days before vacating so your landlord and StaySpace Admin can re-list your unit cleanly.'}
        </p>
      </div>

      {!data?.hasActiveTenancy && !active ? (
        <Card>
          <CardBody className="py-14 text-center space-y-3">
            <Home className="h-10 w-10 text-slate-300 mx-auto" />
            <h2 className="text-lg font-bold text-slate-700">
              {lang === 'bn' ? 'কোনো চলমান ভাড়াটিয়া এন্ট্রি পাওয়া যায়নি' : 'No Active Residency Found'}
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {lang === 'bn'
                ? 'শুধুমাত্র বর্তমানে চেক-ইন থাকা ভাড়াটিয়ারাই বাসা ছাড়ার নোটিশ ফর্ম জমা দিতে পারবেন।'
                : 'Only currently checked-in residents can submit a move-out notice.'}
            </p>
            <Link to="/portal/tenant">
              <Button variant="outline">{lang === 'bn' ? 'ড্যাশবোর্ডে ফিরুন' : 'Back to Dashboard'}</Button>
            </Link>
          </CardBody>
        </Card>
      ) : (
        <>
          {/* Current Property Strip */}
          <div className="rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-700 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-teal-100 font-semibold">
                {lang === 'bn' ? 'বর্তমান আবাসন' : 'Current Occupied Unit'}
              </p>
              <h2 className="text-lg font-bold mt-0.5">{data?.propertyTitle}</h2>
              <p className="text-xs text-teal-100 mt-0.5">
                {data?.propertyArea}
                {data?.roomNumber ? ` • Room ${data.roomNumber}` : ''}
                {data?.seatLabel ? ` • ${data.seatLabel}` : ''}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-teal-100">{lang === 'bn' ? 'মাসিক ভাড়া' : 'Monthly Rent'}</p>
              <p className="text-2xl font-black">৳{(data?.monthlyRent ?? 0).toLocaleString()}</p>
            </div>
          </div>

          {active ? (
            <Card>
              <CardBody className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <DoorOpen className="h-5 w-5 text-teal-600" />
                      <h3 className="text-lg font-bold text-slate-800">
                        {lang === 'bn' ? 'সক্রিয় বাসা ছাড়ার নোটিশ' : 'Active Move-Out Notice'}
                      </h3>
                      <Badge variant={STATUS_BADGE[active.status] || 'info'}>{active.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Submitted {new Date(active.submittedAt).toLocaleDateString()} • Scheduled Move-Out:{' '}
                      <strong className="text-slate-800">
                        {new Date(active.requestedMoveOutDate).toLocaleDateString()}
                      </strong>{' '}
                      ({active.daysUntilMoveOut >= 0 ? `${active.daysUntilMoveOut} days remaining` : 'Past move-out date'})
                    </p>
                  </div>

                  {(active.status === 'PendingReview' || active.status === 'Acknowledged') && (
                    <Button variant="outline" size="sm" loading={submitting} onClick={() => handleWithdraw(active.id)}>
                      <Undo2 className="h-4 w-4" />
                      {lang === 'bn' ? 'প্রত্যাহার করুন' : 'Withdraw Notice'}
                    </Button>
                  )}
                </div>

                {/* Progress Timeline */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {[
                    {
                      key: 'PendingReview',
                      title: lang === 'bn' ? '১. ফর্ম জমা' : '1. Form Submitted',
                      desc: 'Landlord & Admin alerted',
                      done: true,
                      icon: Send,
                    },
                    {
                      key: 'Acknowledged',
                      title: lang === 'bn' ? '২. মালিক গ্রহণ' : '2. Owner Acknowledged',
                      desc: active.ownerAcknowledgedAt
                        ? `On ${new Date(active.ownerAcknowledgedAt).toLocaleDateString()}`
                        : 'Awaiting landlord',
                      done: Boolean(active.ownerAcknowledgedAt || active.status === 'AdListed' || active.status === 'Completed'),
                      icon: ShieldCheck,
                    },
                    {
                      key: 'AdListed',
                      title: lang === 'bn' ? '৩. সাইটে বিজ্ঞাপন লাইভ' : '3. Vacancy Ad Live',
                      desc: active.adPublishedAt
                        ? `Published ${new Date(active.adPublishedAt).toLocaleDateString()}`
                        : 'Admin queue ready',
                      done: active.status === 'AdListed' || active.status === 'Completed',
                      icon: Megaphone,
                    },
                    {
                      key: 'Completed',
                      title: lang === 'bn' ? '৪. হ্যান্ডওভার সম্পূর্ণ' : '4. Check-Out Complete',
                      desc: active.status === 'Completed' ? 'Archived cleanly' : 'Pending handover',
                      done: active.status === 'Completed',
                      icon: CheckCircle2,
                    },
                  ].map((step) => (
                    <div
                      key={step.key}
                      className={`rounded-xl border p-3.5 ${
                        step.done ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-100 bg-slate-50/60'
                      }`}
                    >
                      <step.icon className={`h-4 w-4 mb-1.5 ${step.done ? 'text-emerald-700' : 'text-slate-400'}`} />
                      <p className={`text-xs font-bold ${step.done ? 'text-emerald-900' : 'text-slate-600'}`}>
                        {step.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{step.desc}</p>
                    </div>
                  ))}
                </div>

                {active.status === 'AdListed' && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span>
                      {lang === 'bn'
                        ? 'Admin আপনার বাসার আসন্ন খালি সিট/রুমের বিজ্ঞাপনটি ইতিমধ্যে StaySpace সাইটে প্রকাশ করেছেন।'
                        : 'StaySpace Admin has already published your upcoming vacancy advertisement on the site.'}
                    </span>
                    <Link to={`/property/${active.propertyId}`} className="font-bold underline shrink-0">
                      View Property Listing
                    </Link>
                  </div>
                )}

                {active.ownerNote && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
                    <strong>Landlord Note:</strong> {active.ownerNote}
                  </p>
                )}

                {/* Quick Verified Stay Review Prompt */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Star className="h-4 w-4 text-amber-500 fill-amber-400" />
                      <h4 className="text-xs font-extrabold text-slate-800">
                        {lang === 'bn'
                          ? 'বাসা ছাড়ার আগে এই বাসাটিকে রিভিউ দিন (০–৫ স্টার)'
                          : 'Rate Your Stay Before Moving Out (0–5 Stars)'}
                      </h4>
                    </div>
                    <Link
                      to={`/property/${active.propertyId}#reviews`}
                      className="text-[11px] font-bold text-teal-700 hover:underline"
                    >
                      {lang === 'bn' ? 'সব রিভিউ দেখুন' : 'Open Property Reviews'}
                    </Link>
                  </div>

                  {reviewPosted ? (
                    <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      {lang === 'bn'
                        ? 'ধন্যবাদ! আপনার Verified Tenant রিভিউ বাসার পেজে যুক্ত হয়েছে।'
                        : 'Thank you! Your Verified Tenant review is now live on the property page.'}
                    </p>
                  ) : (
                    <form onSubmit={(e) => handleSubmitStayReview(e, active.propertyId)} className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {[0, 1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setReviewRating(starVal)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                              reviewRating === starVal
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
                            }`}
                          >
                            <span>{starVal}</span>
                            <Star className="h-3 w-3 fill-current" />
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder={
                            lang === 'bn'
                              ? 'বাসা ও মালিকের ব্যবহার নিয়ে সংক্ষেপে লিখুন...'
                              : 'Share brief feedback on residence & landlord...'
                          }
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                          required
                        />
                        <Button type="submit" size="sm" loading={submittingReview}>
                          <Send className="h-3.5 w-3.5" />
                          {lang === 'bn' ? 'রিভিউ দিন' : 'Post Review'}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-4 flex items-start gap-3 text-xs text-indigo-900">
                    <CalendarClock className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        {lang === 'bn' ? '১ মাস (৩০ দিন) পূর্ব-নোটিশ নীতিমালা' : '1-Month (30-Day) Standard Notice Policy'}
                      </p>
                      <p className="mt-0.5 text-indigo-800">
                        {lang === 'bn'
                          ? `সাধারণ নিয়মে সর্বনিম্ন সম্ভাব্য তারিখ: ${minStdDateStr}। ফর্ম সাবমিট করলে Admin সাইটে অগ্রিম বিজ্ঞাপন দিতে পারবেন।`
                          : `Earliest standard move-out date is ${minStdDateStr} (30 days from today). Submitting triggers immediate Admin re-listing review.`}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {lang === 'bn' ? 'বাসা ছাড়ার সম্ভাব্য তারিখ' : 'Expected Move-Out Date'}
                      </label>
                      <input
                        type="date"
                        required
                        min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                        value={moveOutDate}
                        onChange={(e) => setMoveOutDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {lang === 'bn' ? 'বাসা ছাড়ার কারণ' : 'Reason for Leaving'}
                      </label>
                      <select
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                      >
                        {REASONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {lang === 'bn' ? `${r.bn} (${r.en})` : r.en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {isUnder30Days && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2">
                      <div className="flex items-start gap-2 text-xs text-amber-900">
                        <FileWarning className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          {lang === 'bn'
                            ? 'আপনি ৩০ দিনের কম সময়ের তারিখ বেছে নিয়েছেন। জরুরি প্রয়োজনে নিচের চেকবক্সে টিক দিয়ে কারণ উল্লেখ করুন।'
                            : 'Selected date is under 30 days away. Check Emergency Early Leave and explain briefly below.'}
                        </span>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={earlyException}
                          onChange={(e) => setEarlyException(e.target.checked)}
                          className="rounded border-amber-400 text-teal-600"
                        />
                        {lang === 'bn'
                          ? 'জরুরি আর্লি লিভ (< ৩০ দিন) হিসেবে অনুরোধ পাঠান'
                          : 'Submit as Emergency Early Leave Request (< 30 days)'}
                      </label>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {lang === 'bn' ? 'যোগাযোগের নম্বর (হ্যান্ডওভারের জন্য)' : 'Forwarding Contact Phone'}
                      </label>
                      <input
                        type="tel"
                        placeholder="017XXXXXXXX"
                        value={forwardingPhone}
                        onChange={(e) => setForwardingPhone(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {lang === 'bn' ? 'মালিক ও অ্যাডমিনের জন্য নোট' : 'Handover / Deposit Note'}
                      </label>
                      <input
                        type="text"
                        required={isUnder30Days}
                        placeholder={
                          isUnder30Days
                            ? 'Required explanation (min 10 chars)...'
                            : 'e.g., Security deposit adjustment & room key handover note'
                        }
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" loading={submitting} size="lg">
                      <Send className="h-4 w-4" />
                      {lang === 'bn' ? 'বাসা ছাড়ার ফর্ম জমা দিন' : 'Submit Move-Out Notice'}
                    </Button>
                  </div>
                </form>
              </CardBody>
            </Card>
          )}
        </>
      )}

      {data && data.history.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide">
            {lang === 'bn' ? 'পূর্ববর্তী নোটিশ ইতিহাস' : 'Notice Submission History'}
          </h3>
          <div className="space-y-2.5">
            {data.history.map((item) => (
              <Card key={item.id}>
                <CardBody className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-800">{item.propertyTitle}</span>
                      <Badge variant={STATUS_BADGE[item.status] || 'neutral'}>{item.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Move-Out Date: {new Date(item.requestedMoveOutDate).toLocaleDateString()} • Reason: {item.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      to={`/property/${item.propertyId}#reviews`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:underline"
                    >
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      {lang === 'bn' ? 'বাসা রিভিউ দিন' : 'Rate Stay'}
                    </Link>
                    <span className="text-xs font-mono text-slate-400">
                      Submitted {new Date(item.submittedAt).toLocaleDateString()}
                    </span>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
