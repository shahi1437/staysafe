import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  Search,
  LogIn,
  LogOut,
  User,
  UserPlus,
  ChevronDown,
  Menu,
  X,
  Coins,
  Calculator,
  Users,
  Heart,
  Bell,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import apiClient from '../../lib/apiClient';
import { useLiveNotifications } from '../../lib/liveUpdates';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { PreferencesBar } from '../ui/PreferencesBar';
import { cn } from '../../lib/cn';
import { toolLinks } from './toolLinks';

export const Navbar: React.FC = () => {
  const { isAuthenticated, user, clearAuth } = useAuthStore();
  const { lang, t } = useI18nStore();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const loadUnread = useCallback(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }
    apiClient
      .get('/client/engagement/notifications')
      .then((res) => {
        const list = res.data?.data ?? res.data ?? [];
        setUnreadCount(list.filter((n: any) => !n.isRead).length);
      })
      .catch(() => {});
  }, [isAuthenticated]);
  useEffect(loadUnread, [loadUnread]);
  useLiveNotifications(loadUnread);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleLogout = () => {
    setDropOpen(false);
    setMenuOpen(false);
    clearAuth();
    navigate('/');
  };

  const portalHref =
    user?.role === 'Owner'
      ? '/portal/owner'
      : user?.role === 'Seeker'
      ? '/portal/tenant/bookings'
      : '/portal/tenant';

  const navLinks = [
    { to: '/', label: t('nav.home', 'হোম'), icon: Home, end: true },
    { to: '/search', label: t('nav.search', 'বাসা খুঁজুন'), icon: Search, end: false },
    // Owners cannot use the roommate page.
    ...(user?.role === 'Owner'
      ? []
      : [{ to: '/roommates', label: lang === 'bn' ? 'রুমমেট খুঁজুন' : 'Roommates', icon: Users, end: false, pillClass: 'md:hidden xl:flex' }]),
    { to: '/pricing', label: t('nav.pricing', 'ফি ও প্যাকেজ'), icon: Coins, end: false },
    // The pill has no room for more than three links between md and xl; the footer covers that range.
    { to: '/budget', label: t('nav.budget', 'খরচ হিসাব'), icon: Calculator, end: false, pillClass: 'md:hidden xl:flex' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-2xs transition-colors">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex md:grid md:grid-cols-[1fr_auto_1fr] h-16 items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link to="/" className="group shrink-0 md:justify-self-start">
            <BrandLogo subtitle={lang === 'bn' ? 'বাংলাদেশ আবাসন' : 'Verified Living'} />
          </Link>

          {/* Center Segmented Nav Pill (Fixed center column + fixed min-widths prevent Bangla/EN jumping) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex md:justify-self-center items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1"
          >
            {navLinks.map(({ to, label, icon: Icon, end, pillClass }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-center gap-1.5 rounded-full px-2 lg:px-2.5 py-1.5 text-[13px] leading-5 font-semibold transition-all whitespace-nowrap',
                    isActive
                      ? 'bg-white text-teal-700 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60',
                    pillClass,
                  )
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Desktop Right Controls & Auth */}
          <div className="hidden md:flex md:justify-self-end items-center gap-2.5 shrink-0">
            <PreferencesBar compact />

            <div className="h-5 w-px bg-slate-200" aria-hidden="true" />

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                {(user.role === 'Seeker' || user.role === 'Tenant') && (
                  <Link
                    to="/favorites"
                    title={lang === 'bn' ? 'পছন্দের তালিকা' : 'Favorites'}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                  >
                    <Heart className="h-4 w-4" />
                  </Link>
                )}

                <Link
                  to="/notifications"
                  title={lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 transition-colors"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>

                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setDropOpen((p) => !p)}
                    className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-white pl-1.5 pr-3 py-1 text-xs text-slate-700 hover:border-teal-400 hover:bg-teal-50 transition-all cursor-pointer"
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-white font-bold text-xs">
                      {user.fullName?.[0] ?? 'U'}
                    </div>
                    <span className="max-w-28 truncate font-semibold">{user.fullName}</span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 text-slate-400 transition-transform',
                        dropOpen && 'rotate-180',
                      )}
                    />
                  </button>

                  {dropOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200/80 bg-white py-2 shadow-xl z-50">
                      <div className="px-4 py-2 border-b border-slate-100 mb-1">
                        <p className="text-xs font-bold text-slate-800 truncate">{user.fullName}</p>
                        <p className="text-[11px] text-teal-600 font-semibold">{user.role}</p>
                      </div>
                      <Link
                        to={portalHref}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors"
                        onClick={() => setDropOpen(false)}
                      >
                        <User className="h-3.5 w-3.5" /> {t('nav.myPortal', 'আমার পোর্টাল')}
                      </Link>
                      <Link
                        to="/profile"
                        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors"
                        onClick={() => setDropOpen(false)}
                      >
                        <User className="h-3.5 w-3.5" /> {lang === 'bn' ? 'অ্যাকাউন্ট প্রোফাইল' : 'Account Profile'}
                      </Link>
                      {(user.role === 'Seeker' || user.role === 'Tenant') && (
                        <Link
                          to="/roommates"
                          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors"
                          onClick={() => setDropOpen(false)}
                        >
                          <Users className="h-3.5 w-3.5" /> {lang === 'bn' ? 'রুমমেট খুঁজুন' : 'Find a Roommate'}
                        </Link>
                      )}
                      {(user.role === 'Seeker' || user.role === 'Tenant') && (
                        <Link
                          to="/favorites"
                          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          onClick={() => setDropOpen(false)}
                        >
                          <Heart className="h-3.5 w-3.5" /> {lang === 'bn' ? 'পছন্দ ও অ্যালার্ট' : 'Favorites & Alerts'}
                        </Link>
                      )}
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="h-3.5 w-3.5" /> {t('nav.signOut', 'লগআউট')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 shadow-2xs">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 min-w-[84px] rounded-lg border border-slate-200/80 bg-white px-3 py-1.5 text-xs leading-5 font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-all whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                  <span>{t('nav.signIn', 'লগইন')}</span>
                </Link>
                <Link
                  to="/login?tab=register"
                  className="inline-flex items-center justify-center gap-1.5 min-w-[92px] rounded-lg bg-teal-600 hover:bg-teal-700 px-3.5 py-1.5 text-xs leading-5 font-bold text-white shadow-xs transition-all whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>{t('nav.register', 'নিবন্ধন')}</span>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-2">
            <PreferencesBar compact hideThemeOnPhone />
            <button
              type="button"
              onClick={() => setMenuOpen((p) => !p)}
              className="rounded-full border border-slate-200/80 p-2 text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-2 shadow-lg">
          <div className="sm:hidden pb-2">
            <PreferencesBar />
          </div>
          {navLinks.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-700 hover:bg-slate-100',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-1">
            {toolLinks(lang === 'bn').filter((item) => item.to !== '/roommates' || user?.role === 'Owner').map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
              >
                {item.label}
              </Link>
            ))}
          </div>

          {isAuthenticated && user ? (
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <Link
                to={portalHref}
                className="block rounded-xl px-3 py-2 text-sm font-bold text-teal-700 hover:bg-teal-50"
                onClick={() => setMenuOpen(false)}
              >
                {t('nav.myPortal', 'আমার পোর্টাল')}
              </Link>
              {(user.role === 'Seeker' || user.role === 'Tenant') && (
                <Link
                  to="/favorites"
                  className="block rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                  onClick={() => setMenuOpen(false)}
                >
                  {lang === 'bn' ? 'পছন্দের তালিকা' : 'Favorites'}
                </Link>
              )}
              <Link
                to="/notifications"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                <span>{lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to="/profile"
                className="block rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                {lang === 'bn' ? 'একাউন্ট প্রোফাইল' : 'Account Profile'}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="block w-full text-left rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                {t('nav.signOut', 'লগআউট')}
              </button>
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold border border-slate-200/80 rounded-xl bg-white text-slate-700 hover:bg-slate-100 transition-colors"
                onClick={() => setMenuOpen(false)}
              >
                <LogIn className="h-3.5 w-3.5 text-teal-600" />
                <span>{t('nav.signIn', 'লগইন')}</span>
              </Link>
              <Link
                to="/login?tab=register"
                className="inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs transition-colors"
                onClick={() => setMenuOpen(false)}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{t('nav.register', 'নিবন্ধন')}</span>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
