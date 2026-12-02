import React from 'react';
import { Globe, Sun, Moon, Sparkles } from 'lucide-react';
import { useI18nStore } from '../../store/i18nStore';
import { useThemeStore } from '../../store/themeStore';

interface PreferencesBarProps {
  compact?: boolean;
  darkSurface?: boolean;
}

export const PreferencesBar: React.FC<PreferencesBarProps> = ({
  compact = false,
  darkSurface = false,
}) => {
  const { lang, toggleLang } = useI18nStore();
  const { theme, setTheme } = useThemeStore();

  const btnBase = darkSurface
    ? 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-teal-500 hover:text-white'
    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50';

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={toggleLang}
        title="Switch Language (বাংলা / English)"
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all ${btnBase}`}
      >
        <Globe className="h-3.5 w-3.5 text-teal-500 shrink-0" />
        <span>{lang === 'bn' ? '🇧🇩 বাংলা' : '🇬🇧 EN'}</span>
      </button>

      <div
        className={`inline-flex items-center rounded-xl border p-0.5 ${
          darkSurface ? 'border-slate-700 bg-slate-800/80' : 'border-slate-200 bg-slate-100'
        }`}
        role="group"
        aria-label="Theme selector"
      >
        <button
          type="button"
          onClick={() => setTheme('light')}
          title="Light Theme (White)"
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
            theme === 'light'
              ? 'bg-teal-600 text-white shadow-2xs'
              : darkSurface
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sun className="h-3 w-3" />
          {!compact && <span className="hidden sm:inline">{lang === 'bn' ? 'সাদা' : 'Light'}</span>}
        </button>

        <button
          type="button"
          onClick={() => setTheme('dark')}
          title="Dark Theme (Black)"
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
            theme === 'dark'
              ? 'bg-teal-600 text-white shadow-2xs'
              : darkSurface
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Moon className="h-3 w-3" />
          {!compact && <span className="hidden sm:inline">{lang === 'bn' ? 'কালো' : 'Dark'}</span>}
        </button>

        <button
          type="button"
          onClick={() => setTheme('custom')}
          title="Custom Emerald Teal Theme"
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
            theme === 'custom'
              ? 'bg-teal-600 text-white shadow-2xs'
              : darkSurface
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          {!compact && <span className="hidden sm:inline">{lang === 'bn' ? 'টিল' : 'Teal'}</span>}
        </button>
      </div>
    </div>
  );
};
