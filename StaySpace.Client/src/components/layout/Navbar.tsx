import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Home,
  Search,
  Building2,
  LogOut,
  User,
  ChevronDown,
  Menu,
  X,
  Sun,
  Moon,
  Sparkles,
  Layers,
  Coins,
  Globe,
  Heart,
  Bell,
} from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { useThemeStore } from '../../store/themeStore';

export const Navbar: React.FC = () => {
  const { isAuthenticated, user, clearAuth } = useAuthStore();
  const { lang, toggleLang, t } = useI18nStore();
  const { theme, setTheme } = useThemeStore();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [dropOpen, setDropOpen] = React.useState(false);
  const [themeDrop, setThemeDrop] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);

  React.useEffect(() => {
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

  const handleLogout = () => {
    clearAuth();
    navigate('/');
  };

  const portalHref =
    user?.role === 'Police'
      ? '/portal/police'
      : user?.role === 'Owner'
      ? '/portal/owner'
      : user?.role === 'Seeker'
      ? '/portal/tenant/bookings'
      : '/portal/tenant';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-100 shadow-xs transition-colors">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 shadow-xs">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-slate-800 tracking-tight">
              Stay<span className="text-teal-600">Space</span>
            </span>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden lg:flex items-center gap-1">
            <Link
              to="/"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-teal-600 hover:bg-teal-50 transition-colors"
            >
              <Home className="h-4 w-4" /> {t('nav.home', 'হোম')}
            </Link>
            <Link
              to="/search"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-teal-600 hover:bg-teal-50 transition-colors"
            >
              <Search className="h-4 w-4" /> {t('nav.search', 'বাসা খুঁজুন')}
            </Link>
            <Link
              to="/command-center"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <Layers className="h-4 w-4" /> {t('nav.commandCenter', 'কমান্ড সেন্টার')}
            </Link>
            <Link
              to="/pricing"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-teal-600 hover:bg-teal-50 transition-colors"
            >
              <Coins className="h-4 w-4" /> {t('nav.pricing', 'SaaS প্যাকেজ')}
            </Link>
          </nav>

          {/* Controls: Language Toggle + Theme Selector + Auth */}
          <div className="hidden md:flex items-center gap-2.5">
            {/* Language Switcher */}
            <button
              onClick={toggleLang}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50 transition-all"
              title="Toggle language (বাংলা / English)"
            >
              <Globe className="h-3.5 w-3.5 text-teal-600" />
              <span>{lang === 'bn' ? '🇧🇩 বাংলা' : '🇬🇧 EN'}</span>
            </button>

            {/* Theme Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setThemeDrop((p) => !p)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 p-2 text-xs text-slate-700 hover:border-teal-300 hover:bg-teal-50 transition-all"
                title="Change theme"
              >
                {theme === 'light' && <Sun className="h-4 w-4 text-amber-500" />}
                {theme === 'dark' && <Moon className="h-4 w-4 text-indigo-400" />}
                {theme === 'custom' && <Sparkles className="h-4 w-4 text-teal-400" />}
              </button>

              {themeDrop && (
                <div className="absolute right-0 mt-2 w-36 rounded-xl border border-slate-100 bg-white py-1.5 shadow-xl z-50">
                  <button
                    onClick={() => {
                      setTheme('light');
                      setThemeDrop(false);
                    }}
                    className={`flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold ${
                      theme === 'light' ? 'text-teal-600 bg-teal-50' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5 text-amber-500" /> Light (সাদা)
                  </button>

                  <button
                    onClick={() => {
                      setTheme('dark');
                      setThemeDrop(false);
                    }}
                    className={`flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold ${
                      theme === 'dark' ? 'text-teal-600 bg-teal-50' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5 text-indigo-400" /> Dark (কালো)
                  </button>

                  <button
                    onClick={() => {
                      setTheme('custom');
                      setThemeDrop(false);
                    }}
                    className={`flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold ${
                      theme === 'custom' ? 'text-teal-600 bg-teal-50' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-teal-500" /> Custom Teal
                  </button>
                </div>
              )}
            </div>

            {/* Auth area */}
            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                {(user.role === 'Seeker' || user.role === 'Tenant') && (
                  <Link
                    to="/favorites"
                    title={lang === 'bn' ? 'পছন্দের তালিকা' : 'Favorites'}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:border-rose-300 hover:text-rose-500 transition-colors"
                  >
                    <Heart className="h-4 w-4" />
                  </Link>
                )}
                <Link
                  to="/notifications"
                  title={lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:border-teal-300 hover:text-teal-600 transition-colors"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <div className="relative">
                  <button
                    onClick={() => setDropOpen((p) => !p)}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:border-teal-300 hover:bg-teal-50 transition-all"
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-teal-700 font-bold text-xs">
                      {user.fullName[0]}
                    </div>
                    <span className="max-w-28 truncate font-medium">{user.fullName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>

                  {dropOpen && (
                    <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-100 bg-white py-1.5 shadow-xl z-50">
                      <Link
                        to={portalHref}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-700"
                        onClick={() => setDropOpen(false)}
                      >
                        <User className="h-3.5 w-3.5" /> {t('nav.myPortal', 'আমার পোর্টাল')}
                      </Link>
                      <Link
                        to="/profile"
                        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-700"
                        onClick={() => setDropOpen(false)}
                      >
                        <User className="h-3.5 w-3.5" /> {lang === 'bn' ? 'অ্যাকাউন্ট প্রোফাইল' : 'Account Profile'}
                      </Link>
                      {(user.role === 'Seeker' || user.role === 'Tenant') && (
                        <Link
                          to="/favorites"
                          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-600"
                          onClick={() => setDropOpen(false)}
                        >
                          <Heart className="h-3.5 w-3.5" /> {lang === 'bn' ? 'পছন্দ ও অ্যালার্ট' : 'Favorites & Alerts'}
                        </Link>
                      )}
                      <Link
                        to="/command-center"
                        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                        onClick={() => setDropOpen(false)}
                      >
                        <Layers className="h-3.5 w-3.5" /> {t('nav.commandCenter', 'কমান্ড সেন্টার')}
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-3.5 w-3.5" /> {t('nav.signOut', 'লগআউট')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:text-teal-600 transition-colors"
                >
                  {t('nav.signIn', 'লগইন')}
                </Link>
                <Link
                  to="/login?tab=register"
                  className="px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors shadow-xs"
                >
                  {t('nav.register', 'রেজিস্টার')}
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={toggleLang}
              className="px-2 py-1 text-xs font-bold border rounded-lg"
            >
              {lang === 'bn' ? 'বাংলা' : 'EN'}
            </button>
            <button
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              onClick={() => setMenuOpen((p) => !p)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-2">
          <Link to="/" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>
            {t('nav.home', 'হোম')}
          </Link>
          <Link to="/search" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>
            {t('nav.search', 'বাসা খুঁজুন')}
          </Link>
          <Link to="/command-center" className="block py-2 text-sm text-indigo-600 font-semibold" onClick={() => setMenuOpen(false)}>
            {t('nav.commandCenter', 'কমান্ড সেন্টার')}
          </Link>
          <Link to="/pricing" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>
            {t('nav.pricing', 'SaaS প্যাকেজ')}
          </Link>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">Theme:</span>
            <div className="flex gap-1.5">
              <button
                onClick={() => setTheme('light')}
                className={`p-1.5 rounded-lg border text-xs ${theme === 'light' ? 'bg-amber-100 border-amber-300' : ''}`}
              >
                <Sun className="h-3.5 w-3.5 text-amber-600" />
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`p-1.5 rounded-lg border text-xs ${theme === 'dark' ? 'bg-indigo-100 border-indigo-300' : ''}`}
              >
                <Moon className="h-3.5 w-3.5 text-indigo-600" />
              </button>
              <button
                onClick={() => setTheme('custom')}
                className={`p-1.5 rounded-lg border text-xs ${theme === 'custom' ? 'bg-teal-100 border-teal-300' : ''}`}
              >
                <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              </button>
            </div>
          </div>

          {isAuthenticated ? (
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <Link to={portalHref} className="block py-2 text-sm font-semibold text-teal-700" onClick={() => setMenuOpen(false)}>
                {t('nav.myPortal', 'আমার পোর্টাল')}
              </Link>
              {(user?.role === 'Seeker' || user?.role === 'Tenant') && (
                <Link to="/favorites" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>
                  {lang === 'bn' ? 'পছন্দের তালিকা' : 'Favorites'}
                </Link>
              )}
              <Link to="/notifications" className="flex items-center justify-between py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>
                <span>{lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link to="/profile" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>
                {lang === 'bn' ? 'একাউন্ট প্রোফাইল' : 'Account Profile'}
              </Link>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  handleLogout();
                }}
                className="block w-full text-left py-2 text-sm text-rose-600"
              >
                {t('nav.signOut', 'লগআউট')}
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <Link to="/login" className="flex-1 text-center py-2 text-xs font-bold border rounded-xl" onClick={() => setMenuOpen(false)}>
                {t('nav.signIn', 'লগইন')}
              </Link>
              <Link to="/login?tab=register" className="flex-1 text-center py-2 text-xs font-bold text-white bg-teal-600 rounded-xl" onClick={() => setMenuOpen(false)}>
                {t('nav.register', 'রেজিস্টার')}
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
