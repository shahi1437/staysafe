import { BottomNav } from './BottomNav';
import React, { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  FileText,
  Wrench,
  LogOut,
  Building2,
  CreditCard,
  ShieldCheck,
  Search,
  Users,
  Heart,
  Home,
  ShieldAlert,
  User,
  Menu,
  X,
  DoorOpen,
  MessageSquare,
  ShieldAlert as SafetyShield,
  Scale,
  UtensilsCrossed,
} from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { PreferencesBar } from '../ui/PreferencesBar';
import { BrandLogo } from '../ui/BrandLogo';
import { cn } from '../../lib/cn';

export const TenantLayout: React.FC = () => {
  const { isAuthenticated, user, setAuth, clearAuth } = useAuthStore();
  const { lang } = useI18nStore();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Sync live role & JWT (e.g., automatic Seeker -> Tenant promotion after Owner Check-In)
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    let mounted = true;
    apiClient
      .get('/client/engagement/profile')
      .then((res) => {
        if (!mounted) return;
        const payload = res.data?.data ?? res.data;
        if (payload?.user && payload?.token) {
          const fresh = payload.user;
          if (
            fresh.role !== user.role ||
            fresh.fullName !== user.fullName ||
            fresh.phone !== user.phone ||
            fresh.avatarUrl !== user.avatarUrl
          ) {
            setAuth(fresh, payload.token);
          }
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user?.id, user?.role, user?.fullName, user?.phone, user?.avatarUrl, setAuth]);

  if (!isAuthenticated || !user) {
    return <Navigate to="/login?redirect=/portal/tenant" replace />;
  }

  if (user.role === 'Owner') {
    const dest = '/portal/owner';
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-rose-200 p-8 text-center shadow-sm space-y-4">
          <ShieldAlert className="h-10 w-10 text-rose-600 mx-auto" />
          <h1 className="text-xl font-bold text-slate-800">
            {lang === 'bn' ? 'ভাড়াটিয়া পোর্টাল সংরক্ষিত' : 'Resident / Seeker Portal Restricted'}
          </h1>
          <p className="text-sm text-slate-500">
            {lang === 'bn'
              ? `আপনি "${user.role}" হিসেবে লগইন আছেন। এই পোর্টাল শুধুমাত্র ভাড়াটিয়া ও বাসা সন্ধানীদের জন্য।`
              : `This workspace is for Seekers and Tenants only. You are signed in as "${user.role}".`}
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to={dest}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              {lang === 'bn' ? 'আমার পোর্টালে যান' : 'Open My Portal'}
            </Link>
            <Link
              to="/"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              {lang === 'bn' ? 'হোম' : 'Home'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isSeekerOnly = user.role === 'Seeker';

  const roommates = { to: '/roommates', label: lang === 'bn' ? 'রুমমেট খুঁজুন' : 'Find a Roommate', icon: Users, end: false };
  const mess = { to: '/mess', label: lang === 'bn' ? 'মেসের হিসাব' : 'Mess Manager', icon: UtensilsCrossed, end: false };
  const navItems = isSeekerOnly
    ? [
        { to: '/portal/tenant/bookings', label: lang === 'bn' ? 'আমার বুকিং' : 'My Bookings', icon: CalendarCheck, end: false },
        { to: '/portal/tenant/messages', label: lang === 'bn' ? 'মেসেজ ও চ্যাট' : 'Messages', icon: MessageSquare, end: false },
        { to: '/portal/tenant/safety', label: lang === 'bn' ? 'সুরক্ষা ও SOS' : 'Safety & SOS', icon: SafetyShield, end: false },
        { to: '/portal/tenant/profile', label: lang === 'bn' ? 'প্রোফাইল ও এনআইডি' : 'My Profile & NID', icon: ShieldCheck, end: false },
        { to: '/search', label: lang === 'bn' ? 'বাসা / সিট খুঁজুন' : 'Search Properties', icon: Search, end: false },
        roommates,
        mess,
        { to: '/favorites', label: lang === 'bn' ? 'পছন্দ ও অ্যালার্ট' : 'Favorites & Alerts', icon: Heart, end: false },
      ]
    : [
        { to: '/portal/tenant', label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/portal/tenant/profile', label: lang === 'bn' ? 'প্রোফাইল ও এনআইডি' : 'My Profile & NID', icon: ShieldCheck, end: false },
        { to: '/portal/tenant/bookings', label: lang === 'bn' ? 'আমার বুকিং' : 'My Bookings', icon: CalendarCheck, end: false },
        { to: '/portal/tenant/messages', label: lang === 'bn' ? 'মেসেজ ও চ্যাট' : 'Messages', icon: MessageSquare, end: false },
        roommates,
        mess,
        { to: '/portal/tenant/invoices', label: lang === 'bn' ? 'ভাড়া ও বিল' : 'Rent & Invoices', icon: CreditCard, end: false },
        { to: '/portal/tenant/deposits', label: lang === 'bn' ? 'ডিপোজিট ও বিরোধ' : 'Deposits & Disputes', icon: Scale, end: false },
        { to: '/portal/tenant/leave-notice', label: lang === 'bn' ? 'বাসা ছাড়ার ফর্ম' : 'Leave Notice Form', icon: DoorOpen, end: false },
        { to: '/portal/tenant/safety', label: lang === 'bn' ? 'সুরক্ষা ও SOS' : 'Safety & SOS', icon: SafetyShield, end: false },
        { to: '/portal/tenant/agreement', label: lang === 'bn' ? 'চুক্তিপত্র' : 'Agreement', icon: FileText, end: false },
        { to: '/portal/tenant/home', label: lang === 'bn' ? 'আমার বাসা ও নোটিশ' : 'My Home & Notices', icon: Home, end: false },
        { to: '/portal/tenant/complaints', label: lang === 'bn' ? 'মেইনটেন্যান্স' : 'Maintenance', icon: Wrench, end: false },
      ];

  const handleLogout = () => {
    clearAuth();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-60 bg-white border-r border-slate-100 shadow-sm flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-slate-100">
          <BrandLogo size="sm" subtitle={lang === 'bn' ? 'ভাড়াটিয়া পোর্টাল' : 'Resident Portal'} />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700 font-bold">
              {user.fullName?.[0] ?? 'T'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800 truncate">{user.fullName}</p>
              <p className="text-xs text-teal-600 font-medium">
                {isSeekerOnly ? (lang === 'bn' ? 'বাসা সন্ধানী' : 'Seeker') : (lang === 'bn' ? 'ভাড়াটিয়া' : 'Tenant')}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-white' : 'text-slate-400')} />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-slate-100">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-all"
          >
            <LogOut className="h-4 w-4" />
            {lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}
          </button>
        </div>
      </aside>

      <div className="lg:ml-60 flex-1 flex flex-col min-h-screen min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 sm:px-6 shadow-2xs">
          <div className="flex items-center gap-2 sm:gap-3 text-xs font-semibold text-slate-600 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg p-1.5 -ml-1 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="inline-flex items-center gap-1 hover:text-teal-600 whitespace-nowrap">
              <Home className="h-3.5 w-3.5" /> {lang === 'bn' ? 'হোম' : 'Home'}
            </Link>
            <span className="hidden sm:inline">/</span>
            <Link to="/search" className="hidden sm:inline-flex items-center gap-1 hover:text-teal-600 whitespace-nowrap">
              <Search className="h-3.5 w-3.5" /> {lang === 'bn' ? 'বাসা খুঁজুন' : 'Search'}
            </Link>
            <span className="hidden sm:inline">/</span>
            <Link to="/profile" className="hidden sm:inline-flex items-center gap-1 hover:text-teal-600 whitespace-nowrap">
              <User className="h-3.5 w-3.5" /> {lang === 'bn' ? 'প্রোফাইল' : 'Account Profile'}
            </Link>
          </div>
          <PreferencesBar compact />
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  );
};
