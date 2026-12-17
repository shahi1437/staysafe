import React from 'react';
import { MapPin } from 'lucide-react';
import { Loading } from '../ui/PageParts';
import { useI18nStore } from '../../store/i18nStore';
import type { Pin } from './LocationPicker';

// The map library is large, so it loads only when the owner opens the map.
const LocationPicker = React.lazy(() => import('./LocationPicker'));

export const LocationField: React.FC<{ value: Pin | null; onChange: (pin: Pin) => void; hint?: string; startOpen?: boolean; onUnavailable?: () => void }> = ({ value, onChange, hint, startOpen = false, onUnavailable }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const [open, setOpen] = React.useState(startOpen);
  return (
    <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
            <MapPin className="h-4 w-4 text-teal-600" /> {isBn ? 'ম্যাপে বাসার জায়গা' : 'Where the home is on the map'}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            {isBn ? 'পিন দিলে কাছাকাছি খোঁজার সময় বাসাটি ঠিক জায়গায় আসবে।' : 'With a pin, people searching nearby see the home in the right place.'}
          </p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer">
            {value ? (isBn ? 'পিন বদলান' : 'Change the pin') : isBn ? 'ম্যাপ খুলুন' : 'Open the map'}
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3">
          <React.Suspense fallback={<Loading />}>
            <LocationPicker value={value} onChange={onChange} isBn={isBn} hint={hint} onUnavailable={onUnavailable} />
          </React.Suspense>
        </div>
      )}
    </div>
  );
};
