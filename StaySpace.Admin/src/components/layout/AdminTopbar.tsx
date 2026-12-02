import { Bell, Globe, Sun, Moon, Sparkles, Menu } from 'lucide-react'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useAdminUiStore } from '../../store/adminUiStore'
import { Link, useLocation } from 'react-router-dom'

const breadcrumbMap: Record<string, { en: string; bn: string }> = {
  '/admin': { en: 'Dashboard', bn: 'ড্যাশবোর্ড' },
  '/admin/kyc': { en: 'Owner KYC', bn: 'মালিক KYC' },
  '/admin/police': { en: 'Police & NID Trust', bn: 'পুলিশ ও এনআইডি যাচাই' },
  '/admin/moderation': { en: 'Property Moderation', bn: 'প্রোপার্টি মডারেশন' },
  '/admin/ads': { en: 'Ads & Refunds', bn: 'বিজ্ঞাপন ও রিফান্ড' },
  '/admin/subscriptions': { en: 'Subscriptions', bn: 'সাবস্ক্রিপশন' },
  '/admin/audit': { en: 'Audit Logs', bn: 'অডিট লগ' },
}

interface AdminTopbarProps {
  onMenuClick?: () => void
}

export function AdminTopbar({ onMenuClick }: AdminTopbarProps) {
  const { user } = useAdminAuthStore()
  const { lang, toggleLang, theme, setTheme } = useAdminUiStore()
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
        <button
          type="button"
          onClick={toggleLang}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 sm:px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-indigo-300"
        >
          <Globe className="h-3.5 w-3.5 text-indigo-600" />
          {lang === 'bn' ? '🇧🇩 বাংলা' : '🇬🇧 EN'}
        </button>

        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {[
            { id: 'light' as const, icon: Sun, title: 'Light' },
            { id: 'dark' as const, icon: Moon, title: 'Dark' },
            { id: 'custom' as const, icon: Sparkles, title: 'Teal' },
          ].map(({ id, icon: Icon, title }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              title={title}
              className={`rounded-md p-1 transition-all ${
                theme === id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>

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
