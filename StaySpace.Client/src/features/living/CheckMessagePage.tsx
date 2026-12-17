import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import { PageIntro } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18nStore } from '../../store/i18nStore';
import { checkMessage } from './scamCheck';
import { Field, fieldClass, panelClass } from './shared';

export const CheckMessagePage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const [text, setText] = React.useState('');
  const { signs, level } = checkMessage(text);
  const ready = text.trim().length >= 10;
  usePageMeta(
    isBn ? 'মেসেজটি কি প্রতারণা?' : 'Is this message a scam?',
    isBn ? 'বাসা ভাড়ার মেসেজ পেস্ট করুন, সন্দেহজনক কথাগুলো দেখে নিন।' : 'Paste a rental message and see the suspicious parts.',
  );
  const look = {
    high: { tone: 'border-rose-300 bg-rose-50', Icon: ShieldAlert, icon: 'text-rose-600', bn: 'টাকা পাঠাবেন না। প্রতারণার বড় লক্ষণ আছে।', en: 'Do not send money. There are strong signs of a scam.' },
    some: { tone: 'border-amber-300 bg-amber-50', Icon: AlertTriangle, icon: 'text-amber-600', bn: 'সাবধান। সন্দেহজনক কথা আছে।', en: 'Be careful. Something looks suspicious.' },
    none: { tone: 'border-slate-200 bg-slate-50', Icon: Info, icon: 'text-slate-500', bn: 'পরিচিত কোনো লক্ষণ মেলেনি। তবু নিজে না দেখে টাকা দেবেন না।', en: 'No known signs found. Still, never pay before you have seen the home.' },
  }[level];
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 sm:py-14">
      <PageIntro title={isBn ? 'মেসেজটি কি প্রতারণা?' : 'Is this message a scam?'}>
        {isBn ? 'মালিক বা দালালের মেসেজ এখানে পেস্ট করুন। লেখাটি আপনার ফোনেই থাকে, কোথাও পাঠানো হয় না।' : 'Paste the message here. It stays on your device and is not sent anywhere.'}
      </PageIntro>
      <Field label={isBn ? 'মেসেজ' : 'Message'}>
        <textarea className={fieldClass} rows={6} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <button
        type="button"
        className="mt-2 text-sm font-semibold text-teal-700 hover:underline cursor-pointer"
        onClick={() => setText('ভাই বাসা খালি আছে, কিন্তু অন্য পার্টিও নিতে চায়। আজকেই ৫০০০ টাকা বিকাশ করুন, তারপর বাসা দেখাবো। আমি দেশের বাইরে আছি।')}
      >
        {isBn ? 'একটি উদাহরণ দেখি' : 'Show me an example'}
      </button>
      {ready && (
        <section className={`mt-6 rounded-2xl border p-5 ${look.tone}`} aria-live="polite">
          <p className="flex items-start gap-2 font-bold text-slate-900">
            <look.Icon className={`h-5 w-5 shrink-0 ${look.icon}`} /> {isBn ? look.bn : look.en}
          </p>
          {signs.length > 0 && (
            <ul className="mt-4 space-y-3">
              {signs.map((s) => (
                <li key={s.id} className="text-sm text-slate-700">
                  <strong className="block text-slate-900">{isBn ? s.bn : s.en}</strong>
                  <span className="break-words">“{s.found}”</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section className={`${panelClass} mt-6`}>
        <h2 className="font-bold text-slate-800">{isBn ? 'টাকা দেওয়ার আগে তিনটি কাজ' : 'Three things before you pay'}</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
          <li>{isBn ? 'বাসাটি নিজে গিয়ে দেখুন, মালিকের সঙ্গে দেখা করুন।' : 'See the home yourself and meet the owner.'}</li>
          <li>{isBn ? 'মালিকের NID আর বিদ্যুৎ বিলের নাম মিলিয়ে নিন।' : "Compare the owner's NID with the name on the electricity bill."}</li>
          <li>{isBn ? 'টাকার রসিদ ও লিখিত চুক্তি নিন।' : 'Get a receipt and a written agreement.'}</li>
        </ol>
        <Link to="/tenant-rights" className="mt-4 inline-block text-sm font-bold text-teal-700 hover:underline">{isBn ? 'ভাড়াটিয়ার অধিকার' : 'Tenant rights'}</Link>
      </section>
    </div>
  );
};
