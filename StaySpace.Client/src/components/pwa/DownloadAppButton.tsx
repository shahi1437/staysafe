import React from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '../ui/Modal';
import { usePwaInstall } from '../../hooks/usePwaInstall';

type Device = 'android' | 'ios' | 'computer';

const currentDevice = (): Device => {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  // An iPad reports itself as a Mac, but a Mac has no touch screen.
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return 'computer';
};

const guides = (isBn: boolean): { device: Device; title: string; steps: string[] }[] => [
  {
    device: 'android',
    title: isBn ? 'অ্যান্ড্রয়েড ফোন' : 'Android phone',
    steps: isBn
      ? [
          `Chrome-এ ${window.location.host} খুলুন (Facebook বা Messenger-এর ভেতর থেকে নয়)।`,
          'উপরে ডান পাশের তিন ডট (⋮) চাপুন।',
          '"Install app" বা "Add to Home screen" চাপুন, তারপর "Install" দিন।',
        ]
      : [
          `Open ${window.location.host} in Chrome (not inside Facebook or Messenger).`,
          'Tap the three dots (⋮) at the top right.',
          'Tap "Install app" or "Add to Home screen", then "Install".',
        ],
  },
  {
    device: 'ios',
    title: isBn ? 'আইফোন ও আইপ্যাড' : 'iPhone and iPad',
    steps: isBn
      ? [
          `Safari-তে ${window.location.host} খুলুন।`,
          'Share আইকন চাপুন (চারকোনা ঘর থেকে উপরে তীর)।',
          '"Add to Home Screen" চাপুন, তারপর "Add" দিন।',
        ]
      : [
          `Open ${window.location.host} in Safari.`,
          'Tap the Share icon (a square with an arrow pointing up).',
          'Tap "Add to Home Screen", then "Add".',
        ],
  },
  {
    device: 'computer',
    title: isBn ? 'কম্পিউটার ও ল্যাপটপ' : 'Computer and laptop',
    steps: isBn
      ? [
          `Chrome বা Edge-এ ${window.location.host} খুলুন।`,
          'উপরে ঠিকানা লেখার ঘরের ডান পাশে Install আইকন চাপুন।',
          '"Open in app" লেখা দেখলে অ্যাপটা আগে থেকেই ইনস্টল করা আছে।',
        ]
      : [
          `Open ${window.location.host} in Chrome or Edge.`,
          'Click the Install icon at the right end of the address bar.',
          'If it says "Open in app", the app is already installed.',
        ],
  },
];

/** Installs the app in one tap where the browser allows it, and otherwise shows the steps for each device. */
export const DownloadAppButton: React.FC<{ isBn: boolean }> = ({ isBn }) => {
  const { canInstallDirect, isStandalone, promptInstall } = usePwaInstall();
  const [guideOpen, setGuideOpen] = React.useState(false);
  const closeGuide = React.useCallback(() => setGuideOpen(false), []);

  // Already running as the installed app
  if (isStandalone) return null;

  const handleClick = async () => {
    const result = canInstallDirect ? await promptInstall() : 'unavailable';
    if (result === 'accepted') toast.success(isBn ? 'অ্যাপ ইনস্টল হচ্ছে।' : 'The app is being installed.');
    if (result === 'unavailable') setGuideOpen(true);
  };

  const device = currentDevice();
  const ordered = guides(isBn).sort((a, b) => Number(b.device === device) - Number(a.device === device));

  return (
    <>
      <div className="mt-8 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-2.5 rounded-2xl bg-teal-600 px-7 py-3.5 text-base font-bold text-white shadow-lg hover:bg-teal-700 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Download className="h-5 w-5" />
          {isBn ? 'অ্যাপ ডাউনলোড করুন' : 'Download the app'}
        </button>
        <p className="text-xs text-slate-300">
          {isBn ? 'ফ্রি। মোবাইল, ট্যাব ও কম্পিউটারে চলে।' : 'Free. Works on phones, tablets and computers.'}
        </p>
      </div>

      <Modal isOpen={guideOpen} onClose={closeGuide} title={isBn ? 'অ্যাপ ডাউনলোড করুন' : 'Download the app'}>
        <div className="space-y-5 px-6 py-5 text-left">
          {ordered.map((guide) => (
            <section key={guide.device}>
              <h3 className="font-bold text-slate-800">
                {guide.title}
                {guide.device === device && (
                  <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">
                    {isBn ? 'আপনার ডিভাইস' : 'Your device'}
                  </span>
                )}
              </h3>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </Modal>
    </>
  );
};
