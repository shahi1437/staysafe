import React from 'react';
import toast from 'react-hot-toast';
import { Mic, Square } from 'lucide-react';
import { useI18nStore } from '../../store/i18nStore';
import { extractSearchSlots } from '../../lib/nlu/queryParser';
import { useVoiceInput } from '../../lib/nlu/useVoiceInput';

export interface SpokenListing {
  title?: string;
  area?: string;
  baseRent?: number;
  totalRooms?: number;
  propertyType?: string;
  genderTarget?: string;
  rentalTarget?: string;
  description?: string;
}

const WORDS: Record<string, number> = { এক: 1, দুই: 2, তিন: 3, চার: 4, পাঁচ: 5, ছয়: 6, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const digits = (text: string) => text.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

/** Reads a spoken sentence with the same rules as the search box. Only what was really said is filled in. */
export function readListing(text: string): SpokenListing {
  const { filter, locationMatch } = extractSearchSlots(text);
  const rooms = digits(text).match(/(\d+|এক|দুই|তিন|চার|পাঁচ|ছয়|one|two|three|four|five|six)\s*(?:টা|টি)?\s*(?:রুম|বেড|কক্ষ|room|bed)/i)?.[1];
  const found: SpokenListing = { title: text.length > 80 ? `${text.slice(0, 77)}...` : text, description: text };
  const rent = filter.maxRent ?? filter.minRent;
  if (rent) found.baseRent = rent;
  if (rooms) found.totalRooms = Number(rooms) || WORDS[rooms.toLowerCase()];
  if (filter.propertyType) found.propertyType = filter.propertyType;
  if (filter.genderTarget) found.genderTarget = filter.genderTarget;
  if (filter.rentalTarget) found.rentalTarget = filter.rentalTarget;
  if (locationMatch?.queryTerm) found.area = locationMatch.queryTerm;
  return found;
}

export const SpeakListing: React.FC<{ onFound: (found: SpokenListing) => void }> = ({ onFound }) => {
  const lang = useI18nStore((s) => s.lang);
  const isBn = lang === 'bn';
  const [heard, setHeard] = React.useState('');
  const { isListening, interimText, isSupported, startListening, stopListening } = useVoiceInput(
    lang,
    (text) => {
      setHeard(text);
      const found = readListing(text);
      onFound(found);
      const count = Object.keys(found).length - 2;
      toast.success(isBn ? `${count.toLocaleString('bn-BD')}টি ঘর পূরণ হয়েছে। মিলিয়ে দেখে নিন।` : `${count} field(s) filled in. Please check them.`);
    },
    (message) => toast.error(message),
  );
  if (!isSupported) return null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-sm text-slate-700">
        <p className="font-bold text-slate-900">{isBn ? 'লিখতে কষ্ট? মুখে বলুন' : 'Rather speak than type?'}</p>
        <p className="break-words">{interimText || heard || (isBn ? 'যেমন: "মিরপুরে দুই রুমের ফ্ল্যাট, ভাড়া ১২ হাজার"' : 'For example: "Two room flat in Mirpur, rent 12 thousand"')}</p>
      </div>
      <button type="button" onClick={isListening ? stopListening : startListening} className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white cursor-pointer ${isListening ? 'bg-rose-600' : 'bg-teal-600 hover:bg-teal-700'}`}>
        {isListening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />} {isListening ? (isBn ? 'থামুন' : 'Stop') : isBn ? 'বলুন' : 'Speak'}
      </button>
    </div>
  );
};
