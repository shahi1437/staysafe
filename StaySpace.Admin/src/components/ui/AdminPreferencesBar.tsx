import { Sun, Moon, Sparkles } from 'lucide-react'
import { useAdminUiStore } from '../../store/adminUiStore'

interface AdminPreferencesBarProps {
  compact?: boolean
}

export function AdminPreferencesBar({ compact = false }: AdminPreferencesBarProps) {
  const { lang, toggleLang, theme, setTheme } = useAdminUiStore()
  const isBn = lang === 'bn'

  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      {/* ON/OFF Style Language Switcher */}
      <button
        type="button"
        role="switch"
        aria-checked={isBn}
        aria-label="Toggle language between English and Bangla"
        onClick={toggleLang}
        title={isBn ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
        className="relative inline-grid h-8 w-[84px] grid-cols-2 items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold transition-colors cursor-pointer hover:border-indigo-300"
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 bottom-0.5 w-[39px] rounded-full bg-indigo-600 shadow-xs transition-transform duration-200 ease-out ${
            isBn ? 'translate-x-[41px]' : 'translate-x-0'
          }`}
        />
        <span
          className={`relative z-10 text-center leading-none transition-colors ${
            !isBn ? 'text-white' : 'text-slate-600'
          }`}
        >
          EN
        </span>
        <span
          className={`relative z-10 text-center leading-none transition-colors ${
            isBn ? 'text-white' : 'text-slate-600'
          }`}
        >
          বাং
        </span>
      </button>

      {/* Theme Selector */}
      <div
        className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5"
        role="group"
        aria-label="Theme switcher"
      >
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
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
              theme === id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && <span className="hidden sm:inline">{title}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
