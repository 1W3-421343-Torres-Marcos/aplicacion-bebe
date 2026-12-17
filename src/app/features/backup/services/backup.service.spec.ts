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
import { MilkBankRepository } from '../../milk-bank/data/milk-bank.repository';
import { MilkBankService } from '../../milk-bank/services/milk-bank.service';
import { NursingRepository } from '../../nursing/data/nursing.repository';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';
import { BackupRepository } from '../data/backup.repository';
import { BackupService } from './backup.service';

describe('BackupService (V5)', () => {
  let db: SqlJsTestAdapter;
  let themeService: ThemeService;
  let nursingService: NursingTimerService;
  let diapersService: DiapersService;
  let discomfortsService: DiscomfortsService;
  let milkBankService: MilkBankService;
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
    milkBankService = new MilkBankService(new MilkBankRepository(db, settingsRepo));

    await Promise.all([
      themeService.hydrate(),
      nursingService.initialize(),
      diapersService.initialize(),
      discomfortsService.initialize(),
      milkBankService.initialize(),
    ]);

    backupService = new BackupService(
      new BackupRepository(db),
      themeService,
      nursingService,
      diapersService,
      discomfortsService,
      milkBankService,
    );
  });

  afterEach(async () => {
    nursingService.ngOnDestroy();
    await db.close();
  });

  it('rehydrates theme, milk-bank inventory, and all module signals after restoring a JSON backup', async () => {
    const now = new Date(2026, 11, 16, 12, 0).getTime();
    milkBankService.setClock(() => now);

    await themeService.setTheme('night');
    await diapersService.quickLog('both');
    await milkBankService.saveExtraction({
      startedAt: now - 3_600_000,
      endedAt: null,
      side: 'both',
      volumeMl: 90,
      storageLocation: 'fridge',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });
    await milkBankService.saveBottleFeeding({
      fedAt: now,
      source: 'expressed_milk',
      volumeMl: 40,
      notes: null,
    });

    const { json } = await backupService.createExportJson(now);

    // Mutate local state completely before restoring.
    await themeService.setTheme('day');
    await diapersService.removeChange(diapersService.changes()[0].id);
    await milkBankService.removeBottleFeeding(milkBankService.bottleFeedings()[0].id);
    await milkBankService.removeExtraction(milkBankService.extractions()[0].id);
    expect(milkBankService.inventorySummary().totalAvailableMl).toBe(0);

    const preview = backupService.previewBackup(json);
    expect(preview.valid).toBe(true);

    await backupService.restoreBackup(json);
    expect(themeService.theme()).toBe('night');
    expect(diapersService.changes()).toHaveLength(1);
    expect(milkBankService.inventorySummary().totalAvailableMl).toBe(50);
  });
});
