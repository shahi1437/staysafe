import React from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useI18nStore } from '../../store/i18nStore';

export const InstallAppBanner: React.FC = () => {
  const {
    canInstallDirect,
    isIosSafari,
    isStandalone,
    dismissed,
    dismiss,
    promptInstall,
  } = usePwaInstall();
  const { lang } = useI18nStore();
  const isBn = lang === 'bn';
  const [showIosGuide, setShowIosGuide] = React.useState(false);

  if (isStandalone || dismissed || (!canInstallDirect && !isIosSafari)) {
    return null;
  }

  const handleInstallClick = async () => {
    if (canInstallDirect) {
      const result = await promptInstall();
      if (result === 'accepted') {
        toast.success(
          isBn
            ? 'StaySpace অ্যাপ ইনস্টল সম্পন্ন হয়েছে!'
            : 'StaySpace App installed on your device!',
        );
      }
      return;
    }
    setShowIosGuide((v) => !v);
  };

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-3 sm:left-5 z-40 max-w-[320px] rounded-2xl border border-teal-200 bg-white/95 backdrop-blur-md p-3.5 shadow-xl">
      <div className="flex items-start gap-3">
        <img
          src="/pwa-192x192.png"
          alt="StaySpace App"
          className="h-10 w-10 rounded-xl shrink-0 shadow-xs"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-slate-800">
                {isBn ? 'StaySpace অ্যাপ ইনস্টল করুন' : 'Install StaySpace App'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {isBn
                  ? 'হোম স্ক্রিন থেকে দ্রুত সার্চ ও ম্যাপ ব্যবহার করুন।'
                  : 'Open faster from your Home Screen with full-screen map search.'}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss install banner"
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {showIosGuide ? (
            <div className="mt-2.5 rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-2 text-[11px] text-slate-600 space-y-1">
              <p className="font-bold text-slate-800 flex items-center gap-1">
                <Share className="h-3 w-3 text-teal-600" />
                {isBn ? 'iPhone / iPad-এ ইনস্টল:' : 'Install on iPhone / iPad:'}
              </p>
              <p>
                {isBn
                  ? 'নিচের Safari Share আইকনে ট্যাপ করে "Add to Home Screen" বেছে নিন।'
                  : 'Tap Safari Share icon below, then choose "Add to Home Screen".'}
              </p>
            </div>
          ) : (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 text-[11px] font-bold shadow-xs transition-colors cursor-pointer"
              >
                {canInstallDirect ? (
                  <Download className="h-3.5 w-3.5" />
                ) : (
                  <Smartphone className="h-3.5 w-3.5" />
                )}
                <span>{isBn ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}</span>
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 px-2 py-1 cursor-pointer"
              >
                {isBn ? 'পরে' : 'Not now'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
