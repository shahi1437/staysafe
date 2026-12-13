import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building, Compass, Loader2, UserCheck, Zap } from 'lucide-react';
import apiClient from '../../../lib/apiClient';
import { useI18nStore } from '../../../store/i18nStore';

const ROLES = [
  { id: 'Seeker', en: 'Home seeker', bn: 'বাসা সন্ধানী', icon: Compass },
  { id: 'Tenant', en: 'Tenant', bn: 'ভাড়াটিয়া', icon: UserCheck },
  { id: 'Owner', en: 'Owner', bn: 'বাড়ির মালিক', icon: Building },
] as const;

interface DemoLoginPanelProps {
  mode: 'signin' | 'register';
  onSignedIn: (user: any, token: string) => void;
  onError: (err: unknown) => void;
}

/** One-click demo accounts. Stays hidden when the server does not offer them. */
export const DemoLoginPanel: React.FC<DemoLoginPanelProps> = ({ mode, onSignedIn, onError }) => {
  const bn = useI18nStore((s) => s.lang) === 'bn';
  const [busyRole, setBusyRole] = React.useState<string | null>(null);
  const { data: enabled } = useQuery({
    queryKey: ['demo-login'],
    queryFn: async () => Boolean((await apiClient.get('/client/auth/demo')).data.data),
    staleTime: 10 * 60_000,
    retry: false,
  });
  if (!enabled) return null;

  const open = async (role: string) => {
    setBusyRole(role);
    try {
      const { user, token } = (await apiClient.post(`/client/auth/demo/${role}`)).data.data;
      onSignedIn(user, token);
    } catch (err) {
      onError(err);
    } finally {
      setBusyRole(null);
    }
  };

  return (
    <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
        <Zap className="h-3.5 w-3.5" />
        {mode === 'signin'
          ? bn ? 'এক ক্লিকে ডেমো লগইন' : 'One-click demo login'
          : bn ? 'এক ক্লিকে ডেমো রেজিস্ট্রেশন' : 'One-click demo registration'}
      </p>
      <p className="mt-0.5 mb-2.5 text-[11px] text-slate-600">
        {mode === 'signin'
          ? bn ? 'ইমেইল বা পাসওয়ার্ড লাগবে না।' : 'No email or password needed.'
          : bn ? 'ফর্ম পূরণ বা OTP ছাড়াই তৈরি ডেমো অ্যাকাউন্টে ঢুকুন।' : 'Use a ready demo account, without the form or OTP.'}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {ROLES.map((r) => {
          const Icon = busyRole === r.id ? Loader2 : r.icon;
          return (
            <button
              key={r.id}
              type="button"
              disabled={busyRole !== null}
              onClick={() => open(r.id)}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-bold text-slate-700 transition-colors hover:border-teal-300 disabled:opacity-60"
            >
              <Icon className={`h-4 w-4 text-teal-600 ${busyRole === r.id ? 'animate-spin' : ''}`} />
              {bn ? r.bn : r.en}
            </button>
          );
        })}
      </div>
    </div>
  );
};
