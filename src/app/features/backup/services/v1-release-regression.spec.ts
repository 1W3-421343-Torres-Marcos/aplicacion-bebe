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
import { GrowthSleepRepository } from '../../growth-sleep/data/growth-sleep.repository';
import { GrowthSleepService } from '../../growth-sleep/services/growth-sleep.service';
import { MilkBankRepository } from '../../milk-bank/data/milk-bank.repository';
import { MilkBankService } from '../../milk-bank/services/milk-bank.service';
import { NursingRepository } from '../../nursing/data/nursing.repository';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';
import { SummariesService } from '../../summaries/services/summaries.service';
import { SummaryClipboardService } from '../../summaries/services/summary-clipboard.service';
import { BackupRepository } from '../data/backup.repository';
import { BackupService } from './backup.service';

class NoopClipboardService extends SummaryClipboardService {
  override async writeText(): Promise<void> {}
}

function attachThemeSettings(
  themeService: ThemeService,
  settingsRepo: AppSettingsRepository,
): void {
  themeService.attachStorage({
    loadTheme: async () => {
      const saved = await settingsRepo.get('theme');
      return saved === 'night' || saved === 'day' ? (saved as AppTheme) : null;
    },
    saveTheme: async (theme: AppTheme) => {
      await settingsRepo.set('theme', theme);
    },
  });
}

describe('Release v1.0.0 Full V1..V6 Regression & 12-Table Backup Round-Trip', () => {
  let sourceDb: SqlJsTestAdapter;
  let targetDb: SqlJsTestAdapter;

  beforeEach(async () => {
    sourceDb = new SqlJsTestAdapter();
    targetDb = new SqlJsTestAdapter();
    await sourceDb.open();
    await targetDb.open();
    await new MigrationRunner().run(sourceDb, ALL_MIGRATIONS);
    await new MigrationRunner().run(targetDb, ALL_MIGRATIONS);
  });

  afterEach(async () => {
    await sourceDb.close();
    await targetDb.close();
  });

  it('exports all 12 tables and restores identical live state across all modules into a fresh DB', async () => {
    const now = new Date(2026, 11, 16, 15, 0, 0, 0).getTime();

    const srcSettings = new AppSettingsRepository(sourceDb);
    const srcTheme = new ThemeService();
    attachThemeSettings(srcTheme, srcSettings);

    const srcNursing = new NursingTimerService(new NursingRepository(sourceDb));
    const srcDiapers = new DiapersService(new DiapersRepository(sourceDb), srcSettings);
    const srcDiscomforts = new DiscomfortsService(new DiscomfortsRepository(sourceDb));
    const srcMilk = new MilkBankService(new MilkBankRepository(sourceDb, srcSettings));
    const srcGrowth = new GrowthSleepService(new GrowthSleepRepository(sourceDb));

    srcNursing.setClock(() => now);
    srcDiapers.setClock(() => now);
    srcDiscomforts.setClock(() => now);
    srcMilk.setClock(() => now);
    srcGrowth.setClock(() => now);

    await Promise.all([
      srcTheme.hydrate(),
      srcNursing.initialize(),
      srcDiapers.initialize(),
      srcDiscomforts.initialize(),
      srcMilk.initialize(),
      srcGrowth.initialize(),
    ]);

    await srcTheme.setTheme('night');
    await srcNursing.createManualFeeding({
      notes: 'Toma completa',
      segments: [
        { side: 'left', startedAt: now - 3_600_000, endedAt: now - 3_000_000 },
        { side: 'right', startedAt: now - 3_000_000, endedAt: now - 2_400_000 },
      ],
    });
    await srcDiapers.saveChange({
      changedAt: now - 1_800_000,
      type: 'both',
      amount: 'medium',
      stoolColor: 'mustard_yellow',
      notes: 'Normal',
    });
    await srcDiscomforts.saveRecord({
      recordedAt: now - 1_200_000,
      symptomType: 'latch_pain',
      affectedSide: 'left',
      severity: 'mild',
      note: 'Al inicio',
    });
    await srcMilk.saveExtraction({
      startedAt: now - 2_400_000,
      endedAt: null,
      side: 'both',
      volumeMl: 110,
      storageLocation: 'fridge',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });
    await srcMilk.saveBottleFeeding({
      fedAt: now - 600_000,
      source: 'expressed_milk',
      volumeMl: 70,
      notes: 'FIFO',
    });
    await srcGrowth.saveWeightRecord({
      measuredAt: now - 86_400_000,
      weightGrams: 3200,
      notes: 'Alta',
    });
    await srcGrowth.saveWeightRecord({
      measuredAt: now - 900_000,
      weightGrams: 3350,
      notes: 'Control',
    });
    await srcGrowth.savePediatricVisit({
      visitedAt: now - 900_000,
      doctorName: 'Dra. Gómez',
      notes: 'Buen progreso',
      nextVisitAt: now + 7 * 86_400_000,
    });
    await srcGrowth.saveManualSleep({
      startedAt: now - 7_200_000,
      endedAt: now - 3_600_000,
      notes: 'Siesta',
    });
    await srcGrowth.quickLogPreset('vitamin', 'Vitamina D', '2 gotas');

    const srcBackup = new BackupService(
      new BackupRepository(sourceDb),
      srcTheme,
      srcNursing,
      srcDiapers,
      srcDiscomforts,
      srcMilk,
      srcGrowth,
    );
    const { envelope, json } = await srcBackup.createExportJson(now);
    expect(envelope.schemaVersion).toBe(6);
    expect(envelope.counts).toEqual({
      appSettings: 1,
      nursingSessions: 1,
      nursingSegments: 2,
      diaperChanges: 1,
      maternalDiscomforts: 1,
      milkExtractions: 1,
      bottleFeedings: 1,
      milkLotConsumptions: 1,
      weightRecords: 2,
      pediatricVisits: 1,
      sleepSessions: 1,
      quickLogs: 1,
    });

    // Hydrate target DB from JSON.
    const dstSettings = new AppSettingsRepository(targetDb);
    const dstTheme = new ThemeService();
    attachThemeSettings(dstTheme, dstSettings);

    const dstNursing = new NursingTimerService(new NursingRepository(targetDb));
    const dstDiapers = new DiapersService(new DiapersRepository(targetDb), dstSettings);
    const dstDiscomforts = new DiscomfortsService(new DiscomfortsRepository(targetDb));
    const dstMilk = new MilkBankService(new MilkBankRepository(targetDb, dstSettings));
    const dstGrowth = new GrowthSleepService(new GrowthSleepRepository(targetDb));
    const dstSummaries = new SummariesService(
      dstNursing,
      dstDiapers,
      dstDiscomforts,
      dstMilk,
      new NoopClipboardService(),
    );

    dstNursing.setClock(() => now);
    dstDiapers.setClock(() => now);
    dstDiscomforts.setClock(() => now);
    dstMilk.setClock(() => now);
    dstGrowth.setClock(() => now);

    const dstBackup = new BackupService(
      new BackupRepository(targetDb),
      dstTheme,
      dstNursing,
      dstDiapers,
      dstDiscomforts,
      dstMilk,
      dstGrowth,
    );

    await dstBackup.restoreBackup(json);

    expect(dstTheme.theme()).toBe('night');
    expect(dstSummaries.todaySummary().totals.nursingMinutes).toBe(20);
    expect(dstSummaries.todaySummary().totals.extractedMilkMl).toBe(110);
    expect(dstSummaries.todaySummary().totals.bottleExpressedMilkMl).toBe(70);
    expect(dstSummaries.todaySummary().totals.diapers.total).toBe(1);
    expect(dstSummaries.todaySummary().totals.discomfortsCount).toBe(1);
    expect(dstMilk.inventorySummary().totalAvailableMl).toBe(40);
    expect(dstGrowth.weightSummary().latest?.record.weightGrams).toBe(3350);
    expect(dstGrowth.weightSummary().latest?.deltaFromPreviousGrams).toBe(150);
    expect(dstGrowth.pediatricSummary().lastVisit?.doctorName).toBe('Dra. Gómez');
    expect(dstGrowth.sleepSummary().todaySleepTotalMs).toBe(3_600_000);
    expect(dstGrowth.todayQuickLogs()).toHaveLength(1);

    srcNursing.ngOnDestroy();
    srcGrowth.ngOnDestroy();
    dstNursing.ngOnDestroy();
    dstGrowth.ngOnDestroy();
  });
});
