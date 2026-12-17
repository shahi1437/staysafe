import React from 'react';
import { Link } from 'react-router-dom';
import { useI18nStore } from '../../store/i18nStore';

export const ConsentCheck: React.FC<{ checked: boolean; onChange: (value: boolean) => void }> = ({ checked, onChange }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-teal-600" />
      <span>
        {isBn
          ? 'পরিচয় যাচাইয়ের জন্য আমার NID রাখতে সম্মতি দিচ্ছি। অ্যাডমিন ও অনুমোদিত পুলিশ কর্মকর্তা এটি দেখতে পারেন। '
          : 'I agree that my NID is kept to check my identity. Administrators and approved police officers can see it. '}
        <Link to="/privacy" target="_blank" className="font-semibold text-teal-700 underline">
          {isBn ? 'গোপনীয়তা নীতি' : 'Privacy policy'}
        </Link>
      </span>
    </label>
  );
};
