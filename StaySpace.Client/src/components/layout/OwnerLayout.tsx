import { BottomNav } from './BottomNav';
import React, { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  CalendarCheck,
  BedDouble,
  ReceiptText,
  Wrench,
  LogOut,
  PlusCircle,
  Megaphone,
  Users,
  Home,
  ShieldAlert,
  User,
  Menu,
  X,
  MessageSquare,
  Scale,
  CalendarClock,
  Code2,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { PreferencesBar } from '../ui/PreferencesBar';
import { BrandLogo } from '../ui/BrandLogo';
import { cn } from '../../lib/cn';

export const OwnerLayout: React.FC = () => {
  const { isAuthenticated, user, clearAuth } = useAuthStore();
  const { lang } = useI18nStore();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (!isAuthenticated || !user) {
    return <Navigate to="/login?redirect=/portal/owner" replace />;
  }

  if (user.role !== 'Owner' && user.role !== 'SuperAdmin') {
    const homeRoute = '/portal/tenant';
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-rose-200 p-8 text-center shadow-sm space-y-4">
          <ShieldAlert className="h-10 w-10 text-rose-600 mx-auto" />
          <h1 className="text-xl font-bold text-slate-800">
            {lang === 'bn' ? 'মালিক পোর্টাল সংরক্ষিত' : 'Owner Portal Access Restricted'}
          </h1>
          <p className="text-sm text-slate-500">
            {lang === 'bn'
              ? `আপনি বর্তমানে "${user.role}" হিসেবে লগইন আছেন। এই পোর্টাল শুধুমাত্র প্রোপার্টি মালিকদের জন্য।`
              : `This workspace is restricted to Property Owners. You are signed in as "${user.role}".`}
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to={homeRoute}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              {lang === 'bn' ? 'আমার পোর্টালে যান' : 'Go to My Portal'}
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

  const navItems = [
    { to: '/portal/owner', label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/portal/owner/properties', label: lang === 'bn' ? 'আমার প্রোপার্টি' : 'My Properties', icon: Building2 },
    { to: '/portal/owner/properties/new', label: lang === 'bn' ? 'নতুন প্রোপার্টি যোগ' : 'Add Property', icon: PlusCircle },
    { to: '/portal/owner/ads', label: lang === 'bn' ? 'বিজ্ঞাপন ও বুস্ট' : 'Advertisements', icon: Megaphone },
    { to: '/portal/owner/bookings', label: lang === 'bn' ? 'বুকিং অনুরোধ' : 'Booking Requests', icon: CalendarCheck },
    { to: '/portal/owner/visits', label: lang === 'bn' ? 'বাসা দেখানোর সময়' : 'Visit Times', icon: CalendarClock },
    { to: '/portal/owner/messages', label: lang === 'bn' ? 'মেসেজ ও চ্যাট' : 'Messages', icon: MessageSquare },
    { to: '/portal/owner/tenants', label: lang === 'bn' ? 'ভাড়াটিয়া ও হিস্ট্রি' : 'Tenants & History', icon: Users },
    { to: '/portal/owner/allocations', label: lang === 'bn' ? 'রুম ও সিট বরাদ্দ' : 'Room Allocations', icon: BedDouble },
    { to: '/portal/owner/invoices', label: lang === 'bn' ? 'ভাড়া লেজার' : 'Rent Ledger', icon: ReceiptText },
    { to: '/portal/owner/deposits', label: lang === 'bn' ? 'ডিপোজিট ট্র্যাকার' : 'Deposits & Disputes', icon: Scale },
    { to: '/portal/owner/money', label: lang === 'bn' ? 'আয়-ব্যয়' : 'Income & Costs', icon: Scale },
    { to: '/portal/owner/home', label: lang === 'bn' ? 'নোটিশ, খাতা ও নিয়ম' : 'Notices, Book & Rules', icon: Megaphone },
    { to: '/wanted', label: lang === 'bn' ? 'কারা বাসা চান' : 'Who Needs a Home', icon: Users },
    { to: '/portal/owner/complaints', label: lang === 'bn' ? 'মেইনটেন্যান্স' : 'Maintenance', icon: Wrench },
    { to: '/portal/owner/verification', label: lang === 'bn' ? 'NID যাচাই' : 'NID Verification', icon: ShieldCheck },
    { to: '/portal/owner/widget', label: lang === 'bn' ? 'ওয়েবসাইট উইজেট' : 'Website Widget', icon: Code2 },
  ];

  const handleLogout = () => {
    clearAuth();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-60 bg-slate-900 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-slate-800">
          <BrandLogo
            surface="dark"
            size="sm"
            subtitle={lang === 'bn' ? 'মালিক পোর্টাল' : 'Owner Portal'}
          />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white font-bold">
              {user.fullName?.[0] ?? 'O'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
              <p className="text-xs text-teal-400 font-medium">{lang === 'bn' ? 'প্রোপার্টি মালিক' : 'Property Owner'}</p>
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
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white',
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

        <div className="px-3 py-4 border-t border-slate-800">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-rose-900/50 hover:text-rose-400 transition-all"
          >
            <LogOut className="h-4 w-4" />
            {lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}
          </button>
        </div>
      </aside>

      {/* Main Content with Persistent Top Utility Header */}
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
              <Home className="h-3.5 w-3.5" /> <span className="hidden xs:inline sm:inline">{lang === 'bn' ? 'পাবলিক হোম' : 'Public Home'}</span>
            </Link>
            <span className="hidden sm:inline">/</span>
            <Link to="/profile" className="hidden sm:inline-flex items-center gap-1 hover:text-teal-600 whitespace-nowrap">
              <User className="h-3.5 w-3.5" /> {lang === 'bn' ? 'একাউন্ট প্রোফাইল' : 'Account Profile'}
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
