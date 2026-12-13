import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, Loader2, LogIn } from 'lucide-react';
import { useI18nStore } from '../../store/i18nStore';
import { errorText } from '../../lib/apiHelpers';

export const PageIntro: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="max-w-2xl mb-8">
    <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{title}</h1>
    <p className="mt-2 text-sm sm:text-base text-slate-600">{children}</p>
  </div>
);

export const Loading: React.FC = () => (
  <div className="flex justify-center py-16" role="status">
    <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
  </div>
);

export const EmptyNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-600">
    {children}
  </div>
);

export const ErrorNote: React.FC<{ error: unknown; onRetry: () => void }> = ({ error, onRetry }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
      <AlertCircle className="h-7 w-7 text-amber-500" />
      <p className="text-sm text-slate-600">{errorText(error, isBn)}</p>
      <button type="button" onClick={onRetry} className="text-sm font-bold text-teal-700 hover:underline cursor-pointer">
        {isBn ? 'আবার চেষ্টা করুন' : 'Try again'}
      </button>
    </div>
  );
};

export const SignInPrompt: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { pathname } = useLocation();
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
      <p className="text-sm text-slate-600">{children}</p>
      <Link
        to={`/login?redirect=${encodeURIComponent(pathname)}`}
        className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
      >
        <LogIn className="h-4 w-4" /> {isBn ? 'লগইন করুন' : 'Sign in'}
      </Link>
    </div>
  );
};
