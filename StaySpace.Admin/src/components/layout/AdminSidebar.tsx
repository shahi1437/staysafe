import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Users, Building2, CreditCard, ClipboardList, LogOut } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useAdminAuthStore } from '../../store/adminAuthStore'

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/kyc', label: 'Owner KYC', icon: Users, end: false },
  { to: '/admin/moderation', label: 'Property Moderation', icon: Building2, end: false },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard, end: false },
  { to: '/admin/audit', label: 'Audit Logs', icon: ClipboardList, end: false },
]

export function AdminSidebar() {
  const { user, clearAuth } = useAdminAuthStore()
  const navigate = useNavigate()

  function handleLogout() {
    clearAuth()
    navigate('/admin/login')
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-slate-900">
      {/* Logo */}
      <div className="flex items-center gap-2 px-5 py-5 border-b border-slate-700/60">
        <span className="text-xl font-bold text-white tracking-tight">StaySpace</span>
        <span className="rounded-md bg-indigo-600 px-1.5 py-0.5 text-xs font-semibold text-white">Admin</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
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
            {label}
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
          Sign out
        </button>
      </div>
    </aside>
  )
}
