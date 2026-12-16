import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { AppSettingsRepository } from './core/database/app-settings.repository';
import { SQL_DATABASE_PORT, SqlDatabasePort } from './core/database/sql-database.port';
import { SqliteService } from './core/database/sqlite.service';
import { AppTheme } from './core/theme/theme.model';
import { ThemeService } from './core/theme/theme.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: SQL_DATABASE_PORT, useExisting: SqliteService },
    {
      provide: AppSettingsRepository,
      useFactory: (db: SqlDatabasePort) => new AppSettingsRepository(db),
      deps: [SQL_DATABASE_PORT],
    },
    provideAppInitializer(async () => {
      const sqlite = inject(SqliteService);
      const settingsRepo = inject(AppSettingsRepository);
      const themeService = inject(ThemeService);

      await sqlite.initialize();
      themeService.attachStorage({
        loadTheme: async () => {
          const saved = await settingsRepo.get('theme');
          return saved === 'night' || saved === 'day' ? (saved as AppTheme) : null;
        },
        saveTheme: async (theme: AppTheme) => {
          await settingsRepo.set('theme', theme);
        },
      });
      await themeService.hydrate();
    }),
  ],
};
