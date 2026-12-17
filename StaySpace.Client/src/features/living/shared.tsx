import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '../../lib/cn';

export const fieldClass =
  'w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500';
export const panelClass = 'rounded-2xl border border-slate-200 bg-white p-5';

export const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block min-w-0">
    <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
    {children}
  </label>
);

/** Tabs that live in the address, so a notification can open the right one. */
export const Tabs: React.FC<{ tabs: { id: string; label: string }[]; current: string }> = ({ tabs, current }) => {
  const { pathname } = useLocation();
  return (
    <nav className="mb-6 flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          to={`${pathname}?tab=${tab.id}`}
          replace
          aria-current={current === tab.id ? 'page' : undefined}
          className={cn(
            'rounded-full border px-4 py-2 text-sm font-semibold',
            current === tab.id ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
};

/** Bangladesh date, whatever the clock of the device says. */
export const dhakaDay = (plusDays = 0) => new Date(Date.now() + 6 * 3_600_000 + plusDays * 86_400_000).toISOString().slice(0, 10);

export const dayText = (day: string, isBn: boolean) =>
  new Date(`${day.length === 7 ? `${day}-01` : day}T00:00:00Z`).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
    ...(day.length === 7 ? {} : { day: 'numeric' }),
  });
