import { NavLink, useNavigate } from 'react-router-dom'
import { LogIn, UserPlus, MapPinned, LayoutDashboard, Users, Building2, CreditCard, ClipboardList, KeyRound, Megaphone, Shield, LogOut, X, DoorOpen, ShieldAlert, Scale } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useAdminUiStore } from '../../store/adminUiStore'

const navItems = [
  { to: '/admin', labelEn: 'Dashboard', labelBn: 'ড্যাশবোর্ড', icon: LayoutDashboard, end: true },
  { to: '/admin/kyc', labelEn: 'Owner KYC', labelBn: 'মালিক KYC', icon: Users, end: false },
  { to: '/admin/police', labelEn: 'Police & NID Trust', labelBn: 'পুলিশ ও এনআইডি', icon: Shield, end: false },
  { to: '/admin/moderation', labelEn: 'Property Moderation', labelBn: 'প্রোপার্টি মডারেশন', icon: Building2, end: false },
  { to: '/admin/ads', labelEn: 'Ads & Refunds', labelBn: 'বিজ্ঞাপন ও রিফান্ড', icon: Megaphone, end: false },
  { to: '/admin/vacate-notices', labelEn: 'Vacate & Re-List', labelBn: 'বাসা ছাড়া ও বিজ্ঞাপন', icon: DoorOpen, end: false },
  { to: '/admin/deposits', labelEn: 'Deposits & Disputes', labelBn: 'ডিপোজিট ও বিরোধ', icon: Scale, end: false },
  { to: '/admin/safety', labelEn: 'Safety & SOS', labelBn: 'সুরক্ষা ও SOS', icon: ShieldAlert, end: false },
  { to: '/admin/subscriptions', labelEn: 'Subscriptions', labelBn: 'সাবস্ক্রিপশন', icon: CreditCard, end: false },
  { to: '/admin/audit', labelEn: 'Audit Logs', labelBn: 'অডিট লগ', icon: ClipboardList, end: false },
  { to: '/admin/sign-ins', labelEn: 'Who Signed In', labelBn: 'কে লগইন করেছে', icon: LogIn, end: false },
  { to: '/admin/team', labelEn: 'Admin Team', labelBn: 'অ্যাডমিন টিম', icon: UserPlus, end: false },
  { to: '/admin/map', labelEn: 'Map key', labelBn: 'ম্যাপের key', icon: MapPinned, end: false },
  { to: '/admin/security', labelEn: 'Account Security', labelBn: 'অ্যাকাউন্টের নিরাপত্তা', icon: KeyRound, end: false },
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
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 36 36" fill="none" className="h-8 w-8 shrink-0" aria-hidden="true">
              <rect width="36" height="36" rx="10" fill="#4f46e5" />
              <path d="M8.5 17L18 9L27.5 17" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M11.5 15.8V25.2C11.5 26.0284 12.1716 26.7 13 26.7H23C23.8284 26.7 24.5 26.0284 24.5 25.2V15.8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M15.6 26.7V21.2C15.6 19.8745 16.6745 18.8 18 18.8C19.3255 18.8 20.4 19.8745 20.4 21.2V26.7" fill="rgba(255,255,255,0.2)" stroke="#c7d2fe" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
            <div className="flex flex-col leading-none">
              <span className="text-base font-black tracking-[-0.03em] text-white">
                Stay<span className="text-indigo-400">Space</span>
              </span>
              <span className="mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-indigo-300">
                Admin Portal
              </span>
            </div>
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
