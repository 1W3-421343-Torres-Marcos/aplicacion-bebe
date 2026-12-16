import { Injectable, computed, signal } from '@angular/core';
import {
  AppTheme,
  THEME_META_COLOR,
  ThemeDocumentAdapter,
  ThemeStoragePort,
} from './theme.model';

function createBrowserDocumentAdapter(): ThemeDocumentAdapter {
  return {
    setThemeAttribute(theme: AppTheme): void {
      if (typeof document === 'undefined') {
        return;
      }
      document.documentElement.dataset['theme'] = theme;
    },
    setThemeMetaColor(color: string): void {
      if (typeof document === 'undefined') {
        return;
      }
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', color);
      }
    },
  };
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private storage: ThemeStoragePort | null = null;
  private docAdapter: ThemeDocumentAdapter = createBrowserDocumentAdapter();

  readonly theme = signal<AppTheme>('day');
  readonly isNight = computed(() => this.theme() === 'night');

  /** Allows replacing the DOM adapter in unit tests without TestBed. */
  setDocumentAdapter(adapter: ThemeDocumentAdapter): void {
    this.docAdapter = adapter;
  }

  /** Connects persistent theme storage backed by SQLite app_settings. */
  attachStorage(storage: ThemeStoragePort): void {
    this.storage = storage;
  }

  /** Loads the saved theme from storage or defaults to 'day'. */
  async hydrate(): Promise<void> {
    const stored = this.storage ? await this.storage.loadTheme() : null;
    const next: AppTheme = stored === 'night' ? 'night' : 'day';
    this.applyTheme(next);
  }

  /** Applies and persists the selected theme. */
  async setTheme(next: AppTheme): Promise<void> {
    this.applyTheme(next);
    if (this.storage) {
      await this.storage.saveTheme(next);
    }
  }

  /** Toggles between Day Pastel and Warm Night modes. */
  async toggleTheme(): Promise<void> {
    const next: AppTheme = this.theme() === 'day' ? 'night' : 'day';
    await this.setTheme(next);
  }

  private applyTheme(theme: AppTheme): void {
    this.theme.set(theme);
    this.docAdapter.setThemeAttribute(theme);
    this.docAdapter.setThemeMetaColor(THEME_META_COLOR[theme]);
  }
}
