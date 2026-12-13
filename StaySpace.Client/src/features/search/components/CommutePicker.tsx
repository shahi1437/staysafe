import React from 'react';
import { GraduationCap, Search, X } from 'lucide-react';
import { errorText, getData } from '../../../lib/apiHelpers';
import type { CommutePlace } from '../../../types/community.types';

const CAMPUSES: (CommutePlace & { short: string })[] = [
  { short: 'DIU', name: 'Daffodil International University', latitude: 23.8791, longitude: 90.3215 },
  { short: 'DU', name: 'University of Dhaka', latitude: 23.7312, longitude: 90.3915 },
  { short: 'BUET', name: 'BUET', latitude: 23.7253, longitude: 90.3912 },
  { short: 'NSU', name: 'North South University', latitude: 23.8154, longitude: 90.4261 },
  { short: 'JU', name: 'Jahangirnagar University', latitude: 23.8825, longitude: 90.267 },
];

interface CommutePickerProps {
  isBn: boolean;
  destination: CommutePlace | null;
  onChange: (place: CommutePlace | null) => void;
}

/** Lets the visitor sort homes by how far they are from a campus or workplace. */
export const CommutePicker: React.FC<CommutePickerProps> = ({ isBn, destination, onChange }) => {
  const [text, setText] = React.useState('');
  const [places, setPlaces] = React.useState<CommutePlace[] | null>(null);
  const [message, setMessage] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const choose = (place: CommutePlace | null) => {
    setText('');
    setPlaces(null);
    setMessage('');
    onChange(place);
  };

  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    setBusy(true);
    setMessage('');
    try {
      const found = await getData<CommutePlace[]>('/client/commute/places', { q: text.trim() });
      setPlaces(found);
      if (found.length === 0) setMessage(isBn ? 'জায়গাটি পাওয়া যায়নি। অন্যভাবে লিখে দেখুন।' : 'Place not found. Try another spelling.');
    } catch (error) {
      setPlaces(null);
      setMessage(errorText(error, isBn));
    } finally {
      setBusy(false);
    }
  };

  if (destination)
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800">
        <GraduationCap className="h-4 w-4" />
        <span className="min-w-0 truncate max-w-full">
          {isBn ? 'দূরত্ব দেখানো হচ্ছে:' : 'Distance to:'} {destination.name}
        </span>
        <button type="button" onClick={() => choose(null)} className="inline-flex items-center gap-1 hover:underline cursor-pointer">
          <X className="h-3.5 w-3.5" /> {isBn ? 'সরান' : 'Remove'}
        </button>
      </div>
    );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
          <GraduationCap className="h-4 w-4 text-teal-600" /> {isBn ? 'ক্যাম্পাস বা অফিস থেকে দূরত্ব:' : 'Distance from campus or work:'}
        </span>
        {CAMPUSES.map((campus) => (
          <button
            key={campus.short}
            type="button"
            title={campus.name}
            onClick={() => choose(campus)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:border-teal-400 hover:text-teal-700 cursor-pointer"
          >
            {campus.short}
          </button>
        ))}
        <form onSubmit={find} className="flex items-center rounded-full border border-slate-200 bg-white pl-3 pr-1 focus-within:border-teal-500">
          <input
            value={text}
            maxLength={100}
            onChange={(e) => setText(e.target.value)}
            aria-label={isBn ? 'অন্য জায়গা' : 'Another place'}
            placeholder={isBn ? 'অন্য জায়গা' : 'Another place'}
            className="w-28 sm:w-36 bg-transparent py-1.5 text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button type="submit" disabled={busy} aria-label={isBn ? 'খুঁজুন' : 'Find'} className="rounded-full p-1.5 text-teal-700 hover:bg-teal-50 disabled:opacity-50 cursor-pointer">
            <Search className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
      {message && <p className="text-xs text-slate-600">{message}</p>}
      {places && places.length > 0 && (
        <ul className="max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white text-xs">
          {places.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button type="button" onClick={() => choose(place)} className="w-full px-4 py-2.5 text-left text-slate-700 hover:bg-teal-50 cursor-pointer">
                {place.name}
              </button>
            </li>
          ))}
          <li className="px-4 py-1.5 text-[11px] text-slate-500">© OpenStreetMap contributors</li>
        </ul>
      )}
    </div>
  );
};
