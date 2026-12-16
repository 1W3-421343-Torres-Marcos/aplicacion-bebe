import { describe, expect, it } from 'vitest';
import { AppTheme, ThemeDocumentAdapter, ThemeStoragePort } from './theme.model';
import { ThemeService } from './theme.service';

function createMemoryDocumentAdapter(): {
  adapter: ThemeDocumentAdapter;
  lastTheme: AppTheme | null;
  lastColor: string | null;
} {
  const state = {
    lastTheme: null as AppTheme | null,
    lastColor: null as string | null,
    adapter: {
      setThemeAttribute(theme: AppTheme): void {
        state.lastTheme = theme;
      },
      setThemeMetaColor(color: string): void {
        state.lastColor = color;
      },
    },
  };
  return state;
}

describe('ThemeService', () => {
  it('defaults to day theme and toggles back and forth', async () => {
    const service = new ThemeService();
    const doc = createMemoryDocumentAdapter();
    service.setDocumentAdapter(doc.adapter);

    expect(service.theme()).toBe('day');
    expect(service.isNight()).toBe(false);

    await service.toggleTheme();
    expect(service.theme()).toBe('night');
    expect(service.isNight()).toBe(true);
    expect(doc.lastTheme).toBe('night');
    expect(doc.lastColor).toBe('#181315');

    await service.toggleTheme();
    expect(service.theme()).toBe('day');
    expect(service.isNight()).toBe(false);
    expect(doc.lastTheme).toBe('day');
    expect(doc.lastColor).toBe('#fff9f6');
  });

  it('hydrates and persists theme via attached storage port', async () => {
    let saved: AppTheme | null = 'night';
    const storage: ThemeStoragePort = {
      async loadTheme(): Promise<AppTheme | null> {
        return saved;
      },
      async saveTheme(theme: AppTheme): Promise<void> {
        saved = theme;
      },
    };

    const service = new ThemeService();
    const doc = createMemoryDocumentAdapter();
    service.setDocumentAdapter(doc.adapter);
    service.attachStorage(storage);

    await service.hydrate();
    expect(service.theme()).toBe('night');
    expect(doc.lastTheme).toBe('night');

    await service.setTheme('day');
    expect(saved).toBe('day');
    expect(doc.lastColor).toBe('#fff9f6');
  });
});
