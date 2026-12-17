import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarClock, CheckCircle2, Inbox, Smartphone } from 'lucide-react';
import { getData } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';
import type { VisitSlot } from '../../types/community.types';

/** What needs the owner now, before any numbers. */
export const TodayPanel: React.FC<{ pendingBookings: number }> = ({ pendingBookings }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const payments = useQuery({ queryKey: ['manual-payments', 'owner'], queryFn: () => getData<unknown[]>('/client/manual-payments/owner') });
  const visits = useQuery({ queryKey: ['visits', 'owner'], queryFn: () => getData<VisitSlot[]>('/client/visits/owner') });
  const count = (list: unknown) => (Array.isArray(list) ? list.length : 0);
  const day = (value: number) => new Date(value + 6 * 3_600_000).toISOString().slice(0, 10);
  const today = count(Array.isArray(visits.data) ? visits.data.filter((v) => v.status === 'Booked' && day(Date.parse(v.startsAt)) === day(Date.now())) : []);
  const n = (value: number) => value.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  const items = [
    { count: count(payments.data), to: '/portal/owner/invoices', Icon: Smartphone, bn: 'টি ভাড়া এসেছে কি না দেখুন', en: ' payment(s) to check' },
    { count: pendingBookings, to: '/portal/owner/bookings', Icon: Inbox, bn: 'টি বুকিংয়ের উত্তর দিন', en: ' booking(s) to answer' },
    { count: today, to: '/portal/owner/visits', Icon: CalendarClock, bn: ' জন আজ বাসা দেখতে আসবেন', en: ' visit(s) today' },
  ].filter((item) => item.count > 0);
  return (
    <section className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
      <h2 className="text-lg font-bold text-slate-900">{isBn ? 'আজ কী করবেন' : 'To do today'}</h2>
      {items.length === 0 ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-slate-700"><CheckCircle2 className="h-5 w-5 text-teal-600" /> {isBn ? 'আজ কোনো কাজ বাকি নেই।' : 'Nothing is waiting for you.'}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map(({ to, Icon, ...item }) => (
            <li key={to}>
              <Link to={to} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 font-semibold text-slate-800 hover:text-teal-700">
                <Icon className="h-5 w-5 shrink-0 text-teal-600" />
                <span className="flex-1">{n(item.count)}{isBn ? item.bn : item.en}</span>
                <ArrowRight className="h-4 w-4 text-teal-600" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
