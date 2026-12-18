import { Bell, Menu } from 'lucide-react'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useAdminUiStore } from '../../store/adminUiStore'
import { AdminPreferencesBar } from '../ui/AdminPreferencesBar'
import { Link, useLocation } from 'react-router-dom'

const breadcrumbMap: Record<string, { en: string; bn: string }> = {
  '/admin': { en: 'Dashboard', bn: 'ড্যাশবোর্ড' },
  '/admin/kyc': { en: 'Owner KYC', bn: 'মালিক KYC' },
  '/admin/police': { en: 'Police & NID Trust', bn: 'পুলিশ ও এনআইডি যাচাই' },
  '/admin/moderation': { en: 'Property Moderation', bn: 'প্রোপার্টি মডারেশন' },
  '/admin/ads': { en: 'Ads & Refunds', bn: 'বিজ্ঞাপন ও রিফান্ড' },
  '/admin/subscriptions': { en: 'Subscriptions', bn: 'সাবস্ক্রিপশন' },
  '/admin/audit': { en: 'Audit Logs', bn: 'অডিট লগ' },
  '/admin/sign-ins': { en: 'Who Signed In', bn: 'কে লগইন করেছে' },
  '/admin/team': { en: 'Admin Team', bn: 'অ্যাডমিন টিম' },
  '/admin/map': { en: 'Map key', bn: 'ম্যাপের key' },
  '/admin/security': { en: 'Account Security', bn: 'অ্যাকাউন্টের নিরাপত্তা' },
}

interface AdminTopbarProps {
  onMenuClick?: () => void
}

export function AdminTopbar({ onMenuClick }: AdminTopbarProps) {
  const { user } = useAdminAuthStore()
  const { lang } = useAdminUiStore()
  const { pathname } = useLocation()
  const crumbs = breadcrumbMap[pathname] ?? { en: 'Admin', bn: 'অ্যাডমিন' }

  return (
    <header className="fixed left-0 lg:left-60 right-0 top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 sm:px-6 shadow-sm">
      <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden rounded-lg p-1.5 -ml-1 text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="hidden sm:inline font-medium text-slate-800 whitespace-nowrap">{lang === 'bn' ? 'StaySpace অ্যাডমিন' : 'StaySpace Admin'}</span>
        <span className="hidden sm:inline">/</span>
        <span className="text-slate-700 sm:text-slate-500 font-medium sm:font-normal truncate">{lang === 'bn' ? crumbs.bn : crumbs.en}</span>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <AdminPreferencesBar compact />

        <Link
          to="/admin/audit"
          title={lang === 'bn' ? 'অডিট লগ দেখুন' : 'View audit activity'}
          className="relative rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-1 ring-white" />
        </Link>
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
            {user?.fullName?.charAt(0) ?? 'A'}
          </div>
          <span className="hidden sm:inline text-sm font-medium text-slate-700">{user?.fullName ?? 'Admin'}</span>
        </div>
      </div>
    </header>
  )
}
