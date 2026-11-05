import { Bell } from 'lucide-react'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useLocation } from 'react-router-dom'

const breadcrumbMap: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/kyc': 'Owner KYC',
  '/admin/moderation': 'Property Moderation',
  '/admin/subscriptions': 'Subscriptions',
  '/admin/audit': 'Audit Logs',
}

export function AdminTopbar() {
  const { user } = useAdminAuthStore()
  const { pathname } = useLocation()
  const currentPage = breadcrumbMap[pathname] ?? 'Admin'

  return (
    <header className="fixed right-0 top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-sm" style={{ left: '240px' }}>
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <span className="font-medium text-slate-800">StaySpace Admin</span>
        <span>/</span>
        <span className="text-slate-500">{currentPage}</span>
      </div>
      <div className="flex items-center gap-4">
        <button className="relative rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors">
          <Bell className="h-5 w-5" />
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-1 ring-white" />
        </button>
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
            {user?.fullName?.charAt(0) ?? 'A'}
          </div>
          <span className="text-sm font-medium text-slate-700">{user?.fullName ?? 'Admin'}</span>
        </div>
      </div>
    </header>
  )
}
