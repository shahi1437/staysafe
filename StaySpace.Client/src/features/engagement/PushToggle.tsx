import React from 'react';
import toast from 'react-hot-toast';
import { BellRing } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { errorText } from '../../lib/apiHelpers';
import { disablePush, enablePush, getPushState, type PushState } from '../../lib/push';
import { useI18nStore } from '../../store/i18nStore';

export const PushToggle: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const [state, setState] = React.useState<PushState | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    getPushState().then(setState, () => setState('unsupported'));
  }, []);

  if (!state || state === 'unsupported') return null;

  const toggle = async () => {
    setBusy(true);
    try {
      if (state === 'on') {
        await disablePush();
        setState('off');
      } else {
        const next = await enablePush();
        setState(next);
        if (next === 'on') toast.success(isBn ? 'এখন থেকে ফোনেই খবর পাবেন।' : 'You will now get alerts on this device.');
      }
    } catch (error) {
      toast.error(errorText(error, isBn));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-slate-800">
        <BellRing className="h-4 w-4 text-teal-600" /> {isBn ? 'এই ডিভাইসে নোটিফিকেশন' : 'Alerts on this device'}
      </p>
      <p className="mt-1 text-xs text-slate-600">
        {state === 'blocked'
          ? isBn ? 'ব্রাউজারের সেটিংসে নোটিফিকেশন বন্ধ করা আছে। সেখান থেকে চালু করুন।' : 'Notifications are blocked in your browser settings.'
          : isBn ? 'সাইট বন্ধ থাকলেও মেসেজ ও বুকিংয়ের খবর পাবেন।' : 'Get messages and booking news even when the site is closed.'}
      </p>
      {state !== 'blocked' && (
        <Button type="button" size="sm" className="mt-3" variant={state === 'on' ? 'secondary' : 'primary'} loading={busy} onClick={() => void toggle()}>
          {state === 'on' ? (isBn ? 'বন্ধ করুন' : 'Turn off') : isBn ? 'চালু করুন' : 'Turn on'}
        </Button>
      )}
    </div>
  );
};
