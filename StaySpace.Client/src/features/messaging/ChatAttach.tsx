import React from 'react';
import toast from 'react-hot-toast';
import { ImagePlus, Loader2, Mic, Square } from 'lucide-react';
import { errorText } from '../../lib/apiHelpers';
import { uploadPrivate } from '../../lib/uploadPrivate';
import { useI18nStore } from '../../store/i18nStore';

const MAX_SECONDS = 60;
const button = 'shrink-0 rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:border-teal-400 hover:text-teal-700 disabled:opacity-50 cursor-pointer';

/** Photo and voice buttons beside the message box. */
export const ChatAttach: React.FC<{ onSend: (url: string) => Promise<void> }> = ({ onSend }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const [busy, setBusy] = React.useState(false);
  const [seconds, setSeconds] = React.useState<number | null>(null);
  const recorder = React.useRef<MediaRecorder | null>(null);

  React.useEffect(() => {
    if (seconds === null) return;
    if (seconds >= MAX_SECONDS) {
      recorder.current?.stop();
      return;
    }
    const timer = setTimeout(() => setSeconds(seconds + 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  // Leaving the page must not leave the microphone on.
  React.useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), []);

  const send = async (file: File | Blob, name?: string) => {
    setBusy(true);
    try {
      await onSend(await uploadPrivate(file, name));
    } catch (error) {
      toast.error(errorText(error, isBn));
    } finally {
      setBusy(false);
    }
  };

  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tool = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 });
      const parts: Blob[] = [];
      tool.ondataavailable = (e) => parts.push(e.data);
      tool.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setSeconds(null);
        const type = (tool.mimeType || 'audio/webm').split(';')[0];
        const voice = new Blob(parts, { type });
        if (voice.size > 500) void send(voice, 'voice');
      };
      recorder.current = tool;
      tool.start();
      setSeconds(0);
    } catch {
      toast.error(isBn ? 'মাইক্রোফোনের অনুমতি পাওয়া যায়নি।' : 'The microphone is not available.');
    }
  };

  return (
    <>
      <label className={button} title={isBn ? 'ছবি পাঠান' : 'Send a photo'}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        <span className="sr-only">{isBn ? 'ছবি পাঠান' : 'Send a photo'}</span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void send(file);
          }}
        />
      </label>
      {'MediaRecorder' in window && (
        <button type="button" disabled={busy} className={seconds === null ? button : `${button} border-rose-300 bg-rose-50 text-rose-700`} aria-label={seconds === null ? (isBn ? 'ভয়েস রেকর্ড করুন' : 'Record voice') : isBn ? 'থামিয়ে পাঠান' : 'Stop and send'} onClick={() => (seconds === null ? void record() : recorder.current?.stop())}>
          {seconds === null ? <Mic className="h-4 w-4" /> : <span className="flex items-center gap-1 text-xs font-bold"><Square className="h-4 w-4" /> {seconds}s</span>}
        </button>
      )}
    </>
  );
};

export const ChatAttachment: React.FC<{ url: string }> = ({ url }) =>
  /\.(webm|ogg|m4a)(\?|$)/i.test(url) ? (
    <audio controls preload="none" src={url} className="h-10 w-56 max-w-full" />
  ) : (
    <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="" loading="lazy" className="max-h-64 rounded-xl" /></a>
  );
