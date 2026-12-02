import { create } from 'zustand'

export type AdminThemeMode = 'light' | 'dark' | 'custom'
export type AdminLang = 'bn' | 'en'

interface AdminUiState {
  theme: AdminThemeMode
  lang: AdminLang
  setTheme: (theme: AdminThemeMode) => void
  toggleLang: () => void
}

const THEME_KEY = 'stayspace_admin_theme'
const LANG_KEY = 'stayspace_admin_lang'

const applyThemeToDom = (theme: AdminThemeMode) => {
  const root = document.documentElement
  root.classList.remove('theme-light', 'theme-dark', 'theme-custom', 'dark')
  if (theme === 'dark') {
    root.classList.add('theme-dark', 'dark')
    root.setAttribute('data-theme', 'dark')
  } else if (theme === 'custom') {
    root.classList.add('theme-custom')
    root.setAttribute('data-theme', 'custom')
  } else {
    root.classList.add('theme-light')
    root.setAttribute('data-theme', 'light')
  }
}

const getInitialTheme = (): AdminThemeMode => {
  try {
    const t = localStorage.getItem(THEME_KEY) as AdminThemeMode
    if (t === 'light' || t === 'dark' || t === 'custom') return t
  } catch { }
  return 'light'
}

const getInitialLang = (): AdminLang => {
  try {
    const l = localStorage.getItem(LANG_KEY) as AdminLang
    if (l === 'bn' || l === 'en') return l
  } catch { }
  return 'en'
}

export const useAdminUiStore = create<AdminUiState>((set, get) => {
  const initialTheme = getInitialTheme()
  if (typeof window !== 'undefined') {
    applyThemeToDom(initialTheme)
  }

  return {
    theme: initialTheme,
    lang: getInitialLang(),
    setTheme: (theme) => {
      applyThemeToDom(theme)
      try {
        localStorage.setItem(THEME_KEY, theme)
      } catch { }
      set({ theme })
    },
    toggleLang: () => {
      const next: AdminLang = get().lang === 'bn' ? 'en' : 'bn'
      try {
        localStorage.setItem(LANG_KEY, next)
      } catch { }
      set({ lang: next })
    },
  }
})
