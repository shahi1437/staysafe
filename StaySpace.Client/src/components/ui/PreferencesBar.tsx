import React from 'react';
import { Sun, Moon, Sparkles } from 'lucide-react';
import { useI18nStore } from '../../store/i18nStore';
import { useThemeStore } from '../../store/themeStore';

interface PreferencesBarProps {
  compact?: boolean;
  darkSurface?: boolean;
  /** Leaves out the theme buttons on phones, where the header has no room for them. */
  hideThemeOnPhone?: boolean;
}

export const PreferencesBar: React.FC<PreferencesBarProps> = ({
  compact = false,
  darkSurface = false,
  hideThemeOnPhone = false,
}) => {
  const { lang, toggleLang } = useI18nStore();
  const { theme, setTheme } = useThemeStore();
  const isBn = lang === 'bn';

  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      {/* ON/OFF Style Language Switcher (Fixed width — zero horizontal shift) */}
      <button
        type="button"
        role="switch"
        aria-checked={isBn}
        aria-label="Switch language between English and Bangla"
        onClick={toggleLang}
        title={isBn ? 'Switch to English' : 'বাংলা ভাষায় দেখুন'}
        className={`relative inline-grid h-8 w-[84px] grid-cols-2 items-center rounded-full border p-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
          darkSurface
            ? 'border-slate-700 bg-slate-800 hover:border-teal-500'
            : 'border-slate-200/90 bg-slate-100 hover:border-teal-400'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 bottom-0.5 w-[39px] rounded-full bg-teal-600 shadow-xs transition-transform duration-200 ease-out ${
            isBn ? 'translate-x-[41px]' : 'translate-x-0'
          }`}
        />
        <span
          className={`relative z-10 text-center leading-none transition-colors ${
            !isBn ? 'text-white' : darkSurface ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          EN
        </span>
        <span
          className={`relative z-10 text-center leading-none transition-colors ${
            isBn ? 'text-white' : darkSurface ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          বাং
        </span>
      </button>

      {/* Theme Selector */}
      <div
        className={`${hideThemeOnPhone ? 'hidden sm:inline-flex' : 'inline-flex'} items-center rounded-full border p-0.5 ${
          darkSurface ? 'border-slate-700 bg-slate-800/80' : 'border-slate-200/80 bg-slate-100/80'
        }`}
        role="group"
        aria-label="Theme selector"
      >
        {[
          { id: 'light' as const, icon: Sun, title: 'Light', bnLabel: 'সাদা', enLabel: 'Light' },
          { id: 'dark' as const, icon: Moon, title: 'Dark', bnLabel: 'কালো', enLabel: 'Dark' },
          { id: 'custom' as const, icon: Sparkles, title: 'Teal', bnLabel: 'টিল', enLabel: 'Teal' },
        ].map(({ id, icon: Icon, title, bnLabel, enLabel }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            title={title}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
              theme === id
                ? 'bg-teal-600 text-white shadow-2xs'
                : darkSurface
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="h-3 w-3 shrink-0" />
            {!compact && <span className="hidden sm:inline">{isBn ? bnLabel : enLabel}</span>}
          </button>
        ))}
      </div>
    </div>
  );
};
