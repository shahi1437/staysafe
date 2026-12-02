import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Users, Building2, CreditCard, ClipboardList, Megaphone, Shield, LogOut, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useAdminUiStore } from '../../store/adminUiStore'

const navItems = [
  { to: '/admin', labelEn: 'Dashboard', labelBn: 'ড্যাশবোর্ড', icon: LayoutDashboard, end: true },
  { to: '/admin/kyc', labelEn: 'Owner KYC', labelBn: 'মালিক KYC', icon: Users, end: false },
  { to: '/admin/police', labelEn: 'Police & NID Trust', labelBn: 'পুলিশ ও এনআইডি', icon: Shield, end: false },
  { to: '/admin/moderation', labelEn: 'Property Moderation', labelBn: 'প্রোপার্টি মডারেশন', icon: Building2, end: false },
  { to: '/admin/ads', labelEn: 'Ads & Refunds', labelBn: 'বিজ্ঞাপন ও রিফান্ড', icon: Megaphone, end: false },
  { to: '/admin/subscriptions', labelEn: 'Subscriptions', labelBn: 'সাবস্ক্রিপশন', icon: CreditCard, end: false },
  { to: '/admin/audit', labelEn: 'Audit Logs', labelBn: 'অডিট লগ', icon: ClipboardList, end: false },
]

interface AdminSidebarProps {
  mobileOpen?: boolean
  onClose?: () => void
}

export function AdminSidebar({ mobileOpen = false, onClose }: AdminSidebarProps) {
  const { user, clearAuth } = useAdminAuthStore()
  const { lang } = useAdminUiStore()
  const navigate = useNavigate()

  function handleLogout() {
    clearAuth()
    navigate('/admin/login')
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-slate-900 transition-transform duration-200 ease-in-out lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-slate-700/60">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-white tracking-tight">StaySpace</span>
            <span className="rounded-md bg-indigo-600 px-1.5 py-0.5 text-xs font-semibold text-white">Admin</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {navItems.map(({ to, labelEn, labelBn, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                )
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span className="truncate">{lang === 'bn' ? labelBn : labelEn}</span>
            </NavLink>
          ))}
        </nav>

        {/* User + Logout */}
        <div className="border-t border-slate-700/60 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              {user?.fullName?.charAt(0) ?? 'A'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user?.fullName ?? 'Admin'}</p>
              <p className="truncate text-xs text-slate-400">{user?.email ?? ''}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-400 hover:bg-slate-800 hover:text-rose-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            {lang === 'bn' ? 'সাইন আউট' : 'Sign out'}
          </button>
        </div>
      </aside>
    </>
  )
}
