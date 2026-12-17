import React from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18nStore } from '../../store/i18nStore';

export const NotFoundPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  usePageMeta(isBn ? 'পেজটি পাওয়া যায়নি' : 'Page not found', isBn ? 'এই ঠিকানায় কিছু নেই।' : 'Nothing is at this address.', { noIndex: true });
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{isBn ? 'পেজটি পাওয়া যায়নি' : 'Page not found'}</h1>
      <p className="mt-3 text-slate-600">{isBn ? 'লিংকটি ভুল, অথবা পেজটি সরানো হয়েছে।' : 'The link is wrong, or the page was removed.'}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/search" className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700">
          {isBn ? 'বাসা খুঁজুন' : 'Find a home'}
        </Link>
        <Link to="/" className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-teal-400">
          {isBn ? 'হোম পেজ' : 'Home page'}
        </Link>
      </div>
    </div>
  );
};
