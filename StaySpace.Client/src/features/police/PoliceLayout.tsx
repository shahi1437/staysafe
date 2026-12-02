import React from 'react';
import { Navigate, Outlet, Link, useNavigate } from 'react-router-dom';
import { Shield, Search, LogOut } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { PreferencesBar } from '../../components/ui/PreferencesBar';

export const PoliceLayout: React.FC = () => {
  const { isAuthenticated, user, clearAuth } = useAuthStore();
  const { lang } = useI18nStore();
  const navigate = useNavigate();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login?redirect=/portal/police" replace />;
  }

  if (user.role !== 'Police' && user.role !== 'SuperAdmin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-rose-200 p-8 text-center shadow-sm space-y-4">
          <Shield className="h-10 w-10 text-rose-600 mx-auto" />
          <h1 className="text-xl font-bold text-slate-800">Police Officer Portal Restricted</h1>
          <p className="text-sm text-slate-500">
            Only verified Bangladesh Police Officer accounts (or Super Admins) may access tenant &amp; landlord verification records.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to="/"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Return Home
            </Link>
            <Link
              to="/login?redirect=/portal/police"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Switch to Police Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800 shadow-sm">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 shadow">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <span className="block truncate text-sm sm:text-base font-bold tracking-tight">StaySpace Police Verification</span>
              <span className="hidden sm:block text-[11px] text-slate-400">
                Bangladesh Tenant &amp; Landlord Identity Audit Console (SRS FR-12)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PreferencesBar compact darkSurface />
            <Link
              to="/search"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
            >
              <Search className="h-3.5 w-3.5" /> {lang === 'bn' ? 'পাবলিক সার্চ' : 'Public Search'}
            </Link>
            <button
              onClick={() => {
                clearAuth();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
};
