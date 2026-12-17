import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { AppTheme } from '../../../core/theme/theme.model';
import { ThemeService } from '../../../core/theme/theme.service';
import { DiapersRepository } from '../../diapers/data/diapers.repository';
import { DiapersService } from '../../diapers/services/diapers.service';
import { DiscomfortsRepository } from '../../discomforts/data/discomforts.repository';
import { DiscomfortsService } from '../../discomforts/services/discomforts.service';
import { NursingRepository } from '../../nursing/data/nursing.repository';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';
import { BackupRepository } from '../data/backup.repository';
import { BackupService } from './backup.service';

describe('BackupService', () => {
  let db: SqlJsTestAdapter;
  let themeService: ThemeService;
  let nursingService: NursingTimerService;
  let diapersService: DiapersService;
  let discomfortsService: DiscomfortsService;
  let backupService: BackupService;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    const settingsRepo = new AppSettingsRepository(db);
    themeService = new ThemeService();
    themeService.attachStorage({
      loadTheme: async () => {
        const saved = await settingsRepo.get('theme');
        return saved === 'night' || saved === 'day' ? (saved as AppTheme) : null;
      },
      saveTheme: async (theme: AppTheme) => {
        await settingsRepo.set('theme', theme);
      },
    });

    nursingService = new NursingTimerService(new NursingRepository(db));
    diapersService = new DiapersService(new DiapersRepository(db), settingsRepo);
    discomfortsService = new DiscomfortsService(new DiscomfortsRepository(db));

    await Promise.all([
      themeService.hydrate(),
      nursingService.initialize(),
      diapersService.initialize(),
      discomfortsService.initialize(),
    ]);

    backupService = new BackupService(
      new BackupRepository(db),
      themeService,
      nursingService,
      diapersService,
      discomfortsService,
    );
  });

  afterEach(async () => {
    nursingService.ngOnDestroy();
    await db.close();
  });

  it('rehydrates theme and all module signals after restoring a JSON backup', async () => {
    await themeService.setTheme('night');
    await diapersService.quickLog('both');

    const { json } = await backupService.createExportJson(new Date(2026, 11, 16, 12, 0).getTime());

    // Mutate local state completely before restoring.
    await themeService.setTheme('day');
    await diapersService.removeChange(diapersService.changes()[0].id);
    expect(themeService.theme()).toBe('day');
    expect(diapersService.changes()).toHaveLength(0);

    const preview = backupService.previewBackup(json);
    expect(preview.valid).toBe(true);

    await backupService.restoreBackup(json);
    expect(themeService.theme()).toBe('night');
    expect(diapersService.changes()).toHaveLength(1);
    expect(diapersService.changes()[0].type).toBe('both');
  });
});
