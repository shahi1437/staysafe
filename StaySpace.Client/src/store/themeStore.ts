import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'custom';

interface ThemeState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'stayspace_theme';

const getInitialTheme = (): ThemeMode => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode;
    if (saved === 'light' || saved === 'dark' || saved === 'custom') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
};

const applyThemeToDOM = (theme: ThemeMode) => {
  const root = document.documentElement;
  root.classList.remove('theme-light', 'theme-dark', 'theme-custom', 'dark');
  
  if (theme === 'dark') {
    root.classList.add('theme-dark', 'dark');
    root.setAttribute('data-theme', 'dark');
  } else if (theme === 'custom') {
    root.classList.add('theme-custom');
    root.setAttribute('data-theme', 'custom');
  } else {
    root.classList.add('theme-light');
    root.setAttribute('data-theme', 'light');
  }
};

export const useThemeStore = create<ThemeState>((set, get) => {
  const initial = getInitialTheme();
  // Apply initially on store load
  if (typeof window !== 'undefined') {
    applyThemeToDOM(initial);
  }

  return {
    theme: initial,
    setTheme: (theme: ThemeMode) => {
      applyThemeToDOM(theme);
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors
      }
      set({ theme });
    },
    toggleTheme: () => {
      const current = get().theme;
      const next: ThemeMode = current === 'light' ? 'dark' : current === 'dark' ? 'custom' : 'light';
      get().setTheme(next);
    },
  };
});
