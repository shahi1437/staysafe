import React from 'react';
import { BellRing, CalendarClock, CreditCard, AlertTriangle, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Button } from '../ui/Button';

export interface RentCycleAlertStatus {
  hasActiveTenancy: boolean;
  cycleMonth: number;
  cycleYear: number;
  cycleLabel: string;
  localDayOfMonth: number;
  isInDueWindow: boolean;
  isOverdueWindow: boolean;
  isSimulatedDemoAlert: boolean;
  daysRemainingInWindow: number;
  totalDueAmount: number;
  currentInvoiceId?: string;
  propertyTitle?: string;
  dueDate?: string;
}

interface RentAlertBannerProps {
  onPayNow?: (invoiceId?: string) => void;
}

export const RentAlertBanner: React.FC<RentAlertBannerProps> = ({ onPayNow }) => {
  const { user } = useAuthStore();
  const { lang } = useI18nStore();
  const [status, setStatus] = React.useState<RentCycleAlertStatus | null>(null);

  React.useEffect(() => {
    if (!user?.id || (user.role !== 'Tenant' && user.role !== 'Seeker')) return;
    let mounted = true;
    apiClient
      .get(`/client/billing/tenant/${user.id}/rent-alert-status`)
      .then((res) => {
        if (!mounted) return;
        const data: RentCycleAlertStatus = res.data?.data ?? res.data;
        setStatus(data);

        if (
          data &&
          data.totalDueAmount > 0 &&
          (data.isInDueWindow || data.isSimulatedDemoAlert) &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          const storageKey = `stayspace_rent_notif_${data.cycleYear}_${data.cycleMonth}_${data.localDayOfMonth}`;
          if (!sessionStorage.getItem(storageKey)) {
            sessionStorage.setItem(storageKey, '1');
            new Notification('StaySpace Rent Reminder (1st–5th)', {
              body: `${data.propertyTitle || 'Residence'}: ৳${data.totalDueAmount.toLocaleString()} due for ${data.cycleLabel}.`,
              icon: '/pwa-192x192.png',
            });
          }
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [user?.id, user?.role]);

  if (!status || !status.hasActiveTenancy || status.totalDueAmount <= 0) {
    return null;
  }

  const showDueBanner = status.isInDueWindow || status.isSimulatedDemoAlert;
  const showOverdueBanner = !showDueBanner && status.isOverdueWindow;
  if (!showDueBanner && !showOverdueBanner) {
    return null;
  }

  // Someone who moved in after the 5th has their own due date for the first bill.
  const ownDueDate =
    status.localDayOfMonth > 5 && status.isInDueWindow && status.dueDate
      ? new Date(status.dueDate).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
      : null;
  const payHint = showOverdueBanner
    ? lang === 'bn' ? 'ভাড়া দেওয়ার তারিখ পার হয়েছে, এখনই পরিশোধ করুন।' : 'The due date has passed, please pay now.'
    : lang === 'bn' ? `${ownDueDate ?? '৫ তারিখ'}-এর মধ্যে পরিশোধ করুন।` : `Please pay by ${ownDueDate ?? 'the 5th'}.`;

  const targetHref = status.currentInvoiceId
    ? `/portal/tenant/invoices?inv=${status.currentInvoiceId}&pay=1`
    : '/portal/tenant/invoices';

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
        showOverdueBanner
          ? 'bg-rose-50 border-rose-200 text-rose-900'
          : 'bg-amber-50 border-amber-200 text-slate-900'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            showOverdueBanner ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'
          }`}
        >
          {showOverdueBanner ? <AlertTriangle className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold">
              {showOverdueBanner
                ? lang === 'bn'
                  ? 'বকেয়া ভাড়ার সতর্কতা (সময় পার হয়েছে)'
                  : 'Overdue Rent Notice (Past Due Date)'
                : ownDueDate
                  ? lang === 'bn'
                    ? `ভাড়া দেওয়ার শেষ তারিখ ${ownDueDate}`
                    : `Rent due by ${ownDueDate}`
                : lang === 'bn'
                  ? 'মাসিক বাসা ভাড়া প্রদানের সময় (১–৫ তারিখ)'
                  : 'Monthly Rent Window Open (1st–5th)'}
            </span>
            {status.isInDueWindow && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                <CalendarClock className="h-3 w-3" />
                {status.daysRemainingInWindow === 0
                  ? lang === 'bn'
                    ? 'আজই শেষ দিন'
                    : 'Due Today'
                  : lang === 'bn'
                    ? `${status.daysRemainingInWindow} দিন বাকি`
                    : `${status.daysRemainingInWindow} day(s) left`}
              </span>
            )}
            {status.isSimulatedDemoAlert && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                <Sparkles className="h-3 w-3" /> Reminder Active
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-700">
            {lang === 'bn'
              ? `${status.propertyTitle || 'আপনার বাসা'} — ${status.cycleLabel} মাসের বকেয়া ভাড়া ৳${status.totalDueAmount.toLocaleString()}। ${payHint}`
              : `${status.propertyTitle || 'Residence'} — ${status.cycleLabel} unpaid balance: ৳${status.totalDueAmount.toLocaleString()}. ${payHint}`}
          </p>
        </div>
      </div>

      <div className="shrink-0">
        {onPayNow ? (
          <Button
            variant="primary"
            onClick={() => onPayNow(status.currentInvoiceId)}
            className={showOverdueBanner ? 'bg-rose-600 hover:bg-rose-700' : 'bg-teal-700 hover:bg-teal-800'}
          >
            <CreditCard className="h-4 w-4" />
            {lang === 'bn' ? 'এখনই ভাড়া দিন' : 'Pay Rent Now'}
          </Button>
        ) : (
          <Link to={targetHref}>
            <Button
              variant="primary"
              className={showOverdueBanner ? 'bg-rose-600 hover:bg-rose-700' : 'bg-teal-700 hover:bg-teal-800'}
            >
              <CreditCard className="h-4 w-4" />
              {lang === 'bn' ? 'এখনই ভাড়া দিন' : 'Pay Rent Now'}
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
};
