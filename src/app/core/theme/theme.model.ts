export type AppTheme = 'day' | 'night';

export const THEME_META_COLOR: Record<AppTheme, string> = {
  day: '#fff9f6',
  night: '#181315',
};

export interface ThemeStoragePort {
  loadTheme(): Promise<AppTheme | null>;
  saveTheme(theme: AppTheme): Promise<void>;
}

export interface ThemeDocumentAdapter {
  setThemeAttribute(theme: AppTheme): void;
  setThemeMetaColor(color: string): void;
}
