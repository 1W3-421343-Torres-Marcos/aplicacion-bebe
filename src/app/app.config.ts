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
import { BackupRepository } from './features/backup/data/backup.repository';
import { DiapersRepository } from './features/diapers/data/diapers.repository';
import { DiapersService } from './features/diapers/services/diapers.service';
import { DiscomfortsRepository } from './features/discomforts/data/discomforts.repository';
import { DiscomfortsService } from './features/discomforts/services/discomforts.service';
import { GrowthSleepRepository } from './features/growth-sleep/data/growth-sleep.repository';
import { GrowthSleepService } from './features/growth-sleep/services/growth-sleep.service';
import { MilkBankRepository } from './features/milk-bank/data/milk-bank.repository';
import { MilkBankService } from './features/milk-bank/services/milk-bank.service';
import { NursingRepository } from './features/nursing/data/nursing.repository';
import { NursingTimerService } from './features/nursing/services/nursing-timer.service';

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
    {
      provide: NursingRepository,
      useFactory: (db: SqlDatabasePort) => new NursingRepository(db),
      deps: [SQL_DATABASE_PORT],
    },
    {
      provide: DiapersRepository,
      useFactory: (db: SqlDatabasePort) => new DiapersRepository(db),
      deps: [SQL_DATABASE_PORT],
    },
    {
      provide: DiscomfortsRepository,
      useFactory: (db: SqlDatabasePort) => new DiscomfortsRepository(db),
      deps: [SQL_DATABASE_PORT],
    },
    {
      provide: MilkBankRepository,
      useFactory: (db: SqlDatabasePort, settingsRepo: AppSettingsRepository) =>
        new MilkBankRepository(db, settingsRepo),
      deps: [SQL_DATABASE_PORT, AppSettingsRepository],
    },
    {
      provide: GrowthSleepRepository,
      useFactory: (db: SqlDatabasePort) => new GrowthSleepRepository(db),
      deps: [SQL_DATABASE_PORT],
    },
    {
      provide: BackupRepository,
      useFactory: (db: SqlDatabasePort) => new BackupRepository(db),
      deps: [SQL_DATABASE_PORT],
    },
    provideAppInitializer(async () => {
      const sqlite = inject(SqliteService);
      const settingsRepo = inject(AppSettingsRepository);
      const themeService = inject(ThemeService);
      const nursingTimer = inject(NursingTimerService);
      const diapersService = inject(DiapersService);
      const discomfortsService = inject(DiscomfortsService);
      const milkBankService = inject(MilkBankService);
      const growthSleepService = inject(GrowthSleepService);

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
      await Promise.all([
        nursingTimer.initialize(),
        diapersService.initialize(),
        discomfortsService.initialize(),
        milkBankService.initialize(),
        growthSleepService.initialize(),
      ]);
    }),
  ],
};
