export type AppThemeId = 'light' | 'dark' | 'indigo_dark' | 'emerald_light';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
}

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'light',
    name: 'Classic Light',
    subtitle: 'Crisp White & Slate Indigo',
    isDark: false,
    previewBg: '#f1f5f9',
    previewCard: '#ffffff',
    previewAccent: '#4f46e5'
  },
  {
    id: 'dark',
    name: 'Midnight Dark',
    subtitle: 'Deep Slate High-Contrast',
    isDark: true,
    previewBg: '#020617',
    previewCard: '#162032',
    previewAccent: '#6366f1'
  },
  {
    id: 'indigo_dark',
    name: 'Obsidian Indigo',
    subtitle: 'Royal Violet Dark Mode',
    isDark: true,
    previewBg: '#09081a',
    previewCard: '#161533',
    previewAccent: '#818cf8'
  },
  {
    id: 'emerald_light',
    name: 'Sovereign Emerald',
    subtitle: 'Clean Ledger Light Mode',
    isDark: false,
    previewBg: '#f0f5f2',
    previewCard: '#ffffff',
    previewAccent: '#059669'
  }
];

const THEME_STORAGE_KEY = 'taxmax_theme';

export function getSavedTheme(): AppThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as AppThemeId | null;
    if (saved && APP_THEMES.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage read error
  }
  return 'light';
}

export function applyTheme(themeId: AppThemeId): void {
  const theme = APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme.id);
  } catch {
    // ignore storage write error
  }
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = theme.id;
    if (theme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }
}
