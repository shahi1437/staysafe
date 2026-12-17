import React from 'react';
import { KeyRound } from 'lucide-react';
import { useI18nStore } from '../../store/i18nStore';

const STEPS = [
  { bn: 'আবেদন', en: 'Applied' },
  { bn: 'অনুমোদন', en: 'Approved' },
  { bn: 'অগ্রিম', en: 'Deposit' },
  { bn: 'চাবি হাতে', en: 'Keys' },
];

/** From the first request to the keys. A cancelled or refused request has no way forward, so nothing is drawn. */
export const KeyProgress: React.FC<{ status: string; depositPaid: boolean }> = ({ status, depositPaid }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const reached = status === 'CheckedIn' || status === 'Completed' ? 4 : status === 'Approved' ? (depositPaid ? 3 : 2) : status === 'Pending' ? 1 : 0;
  if (!reached) return null;
  return (
    <ol className="mt-4 flex items-start" aria-label={isBn ? 'বুকিংয়ের ধাপ' : 'Booking steps'}>
      {STEPS.map((step, i) => {
        const done = i < reached;
        const last = i === STEPS.length - 1;
        return (
          <li key={step.en} className={last ? 'shrink-0' : 'flex-1'} aria-current={i === reached - 1 ? 'step' : undefined}>
            <span className="flex items-center">
              <span className={`flex shrink-0 items-center justify-center rounded-full ${last ? 'h-9 w-9' : 'h-6 w-6'} ${done ? 'bg-teal-600 text-white' : 'border-2 border-slate-200 bg-white text-slate-400'}`}>
                {last ? <KeyRound className="h-4 w-4" /> : <span className="text-[11px] font-bold">{(i + 1).toLocaleString(isBn ? 'bn-BD' : 'en-US')}</span>}
              </span>
              {!last && <span className={`mx-1 h-1 flex-1 rounded-full ${i + 1 < reached ? 'bg-teal-600' : 'bg-slate-200'}`} />}
            </span>
            <span className={`mt-1 block text-xs ${done ? 'font-semibold text-slate-800' : 'text-slate-500'}`}>{isBn ? step.bn : step.en}</span>
          </li>
        );
      })}
    </ol>
  );
};
