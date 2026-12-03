import { useState } from 'react'
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { Shield, Search, History, BadgeCheck, LogOut, Menu, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useAdminUiStore } from '../../store/adminUiStore'
import { AdminPreferencesBar } from '../../components/ui/AdminPreferencesBar'

export function PolicePortalLayout() {
  const { isAuthenticated, user, clearAuth } = useAdminAuthStore()
  const { lang } = useAdminUiStore()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const navigate = useNavigate()

  if (!isAuthenticated || !user) {
    return <Navigate to="/admin/login?actor=police" replace />
  }

  if (user.role === 'SuperAdmin') {
    return <Navigate to="/admin" replace />
  }

  if (user.role !== 'Police') {
    return <Navigate to="/admin/login?actor=police" replace />
  }

  const navItems = [
    { to: '/police', labelEn: 'Verify Resident & Property', labelBn: 'নাগরিক ও বাসা যাচাই', icon: Search, end: true },
    { to: '/police/logs', labelEn: 'Verification Audit Logs', labelBn: 'তদন্ত ও যাচাই লগ', icon: History, end: false },
    { to: '/police/badge', labelEn: 'Officer Credentials', labelBn: 'অফিসার পরিচয়পত্র', icon: BadgeCheck, end: false },
  ]

  function handleLogout() {
    clearAuth()
    navigate('/admin/login?actor=police')
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-950 border-r border-slate-800 transition-transform duration-200 ease-in-out lg:translate-x-0',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 ring-1 ring-white/15">
              <Shield className="h-4.5 w-4.5 text-white" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-base font-black tracking-[-0.03em] text-white">
                Stay<span className="text-indigo-400">Space</span>
              </span>
              <span className="mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-indigo-300">
                {lang === 'bn' ? 'পুলিশ ভেরিফিকেশন' : 'Police Verification'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ to, labelEn, labelBn, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{lang === 'bn' ? labelBn : labelEn}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              {user.fullName?.charAt(0) ?? 'P'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user.fullName}</p>
              <p className="truncate text-xs text-indigo-300">Police Officer</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-slate-800 hover:text-rose-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            {lang === 'bn' ? 'সাইন আউট' : 'Sign out'}
          </button>
        </div>
      </aside>

      <header className="fixed left-0 lg:left-64 right-0 top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 sm:px-6 shadow-sm">
        <div className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden rounded-lg p-1.5 -ml-1 text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-slate-800 truncate">
            {lang === 'bn' ? 'বাংলাদেশ পুলিশ যাচাইকরণ কনসোল' : 'Law Enforcement Verification Console'}
          </span>
        </div>
        <AdminPreferencesBar compact />
      </header>

      <main className="min-h-screen pt-14 lg:pl-64">
        <div className="p-4 sm:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
