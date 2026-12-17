import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlDatabasePort, SqlParam } from '../../../core/database/sql-database.port';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { serializeBackupEnvelope } from '../../../domain/backup/backup.validator';
import { DiapersRepository } from '../../diapers/data/diapers.repository';
import { DiscomfortsRepository } from '../../discomforts/data/discomforts.repository';
import { GrowthSleepRepository } from '../../growth-sleep/data/growth-sleep.repository';
import { MilkBankRepository } from '../../milk-bank/data/milk-bank.repository';
import { NursingRepository } from '../../nursing/data/nursing.repository';
import { BackupRepository } from './backup.repository';

describe('BackupRepository (V6 SQLite round-trip & atomic rollback)', () => {
  let db: SqlJsTestAdapter;
  let backupRepo: BackupRepository;
  let settingsRepo: AppSettingsRepository;
  let nursingRepo: NursingRepository;
  let diapersRepo: DiapersRepository;
  let discomfortsRepo: DiscomfortsRepository;
  let milkBankRepo: MilkBankRepository;
  let growthSleepRepo: GrowthSleepRepository;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    backupRepo = new BackupRepository(db);
    settingsRepo = new AppSettingsRepository(db);
    nursingRepo = new NursingRepository(db);
    diapersRepo = new DiapersRepository(db);
    discomfortsRepo = new DiscomfortsRepository(db);
    milkBankRepo = new MilkBankRepository(db, settingsRepo);
    growthSleepRepo = new GrowthSleepRepository(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('exports all V6 raw tables and restores an exact replica into a clean database', async () => {
    const t0 = 1_700_000_000_000;
    await settingsRepo.set('theme', 'night', t0);
    await nursingRepo.saveManualSession({
      notes: 'Toma completa',
      segments: [
        { side: 'left', startedAt: t0, endedAt: t0 + 600_000 },
        { side: 'right', startedAt: t0 + 600_000, endedAt: t0 + 1_200_000 },
      ],
    });
    await diapersRepo.save({
      changedAt: t0 + 200_000,
      type: 'both',
      amount: 'medium',
      stoolColor: 'mustard_yellow',
      notes: 'Normal',
    });
    await discomfortsRepo.save({
      recordedAt: t0 + 300_000,
      symptomType: 'latch_pain',
      affectedSide: 'left',
      severity: 'mild',
      note: 'Al inicio',
    });
    await milkBankRepo.saveExtraction({
      startedAt: t0,
      endedAt: null,
      side: 'both',
      volumeMl: 100,
      storageLocation: 'fridge',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });
    await milkBankRepo.saveBottleFeeding(
      {
        fedAt: t0 + 400_000,
        source: 'expressed_milk',
        volumeMl: 60,
        notes: 'FIFO',
      },
      undefined,
      t0 + 400_000,
    );
    await growthSleepRepo.saveWeightRecord({
      measuredAt: t0 + 150_000,
      weightGrams: 3280,
      notes: 'Control neonatal',
    });
    await growthSleepRepo.savePediatricVisit({
      visitedAt: t0 + 250_000,
      doctorName: 'Dra. Gómez',
      notes: 'Reflejos normales',
      nextVisitAt: t0 + 604_800_000,
    });
    await growthSleepRepo.startLiveSleep(t0 + 350_000, 'Siesta');
    await growthSleepRepo.stopLiveSleep(t0 + 3_950_000);
    await growthSleepRepo.saveQuickLog({
      loggedAt: t0 + 450_000,
      category: 'vitamin',
      label: 'Vitamina D',
      notes: '2 gotas',
    });

    const exported = await backupRepo.exportDatabase(t0 + 500_000);
    expect(exported.schemaVersion).toBe(6);
    expect(exported.counts.milkExtractions).toBe(1);
    expect(exported.counts.bottleFeedings).toBe(1);
    expect(exported.counts.milkLotConsumptions).toBe(1);
    expect(exported.counts.weightRecords).toBe(1);
    expect(exported.counts.pediatricVisits).toBe(1);
    expect(exported.counts.sleepSessions).toBe(1);
    expect(exported.counts.quickLogs).toBe(1);

    const json = serializeBackupEnvelope(exported);

    const cleanDb = new SqlJsTestAdapter();
    await cleanDb.open();
    await new MigrationRunner().run(cleanDb, ALL_MIGRATIONS);

    const targetBackupRepo = new BackupRepository(cleanDb);
    await targetBackupRepo.restoreDatabase(json);

    const reExported = await targetBackupRepo.exportDatabase(t0 + 500_000);
    expect(reExported).toEqual(exported);
    await cleanDb.close();
  });

  it('rejects invalid backup JSON without touching existing records', async () => {
    await settingsRepo.set('theme', 'day', 1000);
    await diapersRepo.quickCreate('wet', 2000);

    await expect(backupRepo.restoreDatabase('{"app":"wrong"}')).rejects.toThrow();

    expect(await settingsRepo.get('theme')).toBe('day');
    expect(await diapersRepo.listChanges()).toHaveLength(1);
  });

  it('rolls back completely when an SQL error occurs mid-restore after deletes', async () => {
    const t0 = 1_700_000_000_000;
    await settingsRepo.set('theme', 'night', t0);
    await diapersRepo.quickCreate('wet', t0 + 1000);

    const validPayload = await backupRepo.exportDatabase(t0);
    const incomingJson = serializeBackupEnvelope({
      ...validPayload,
      counts: {
        ...validPayload.counts,
        appSettings: 1,
        diaperChanges: 0,
        maternalDiscomforts: 1,
      },
      data: {
        ...validPayload.data,
        appSettings: [{ key: 'theme', value: 'day', updatedAt: t0 + 9000 }],
        diaperChanges: [],
        maternalDiscomforts: [
          {
            id: 'm-fail',
            recordedAt: t0 + 5000,
            symptomType: 'cracks',
            affectedSide: 'left',
            severity: 'high',
            note: null,
          },
        ],
      },
    });

    const failingDb: SqlDatabasePort = {
      open: () => db.open(),
      execute: (sql: string) => db.execute(sql),
      run: async (sql: string, params?: readonly SqlParam[]) => {
        if (sql.includes('INSERT INTO maternal_discomforts')) {
          throw new Error('Simulated mid-restore disk write failure');
        }
        return db.run(sql, params);
      },
      query: <T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) =>
        db.query<T>(sql, params),
      beginTransaction: () => db.beginTransaction(),
      commitTransaction: () => db.commitTransaction(),
      rollbackTransaction: () => db.rollbackTransaction(),
      close: () => db.close(),
    };

    const failingRepo = new BackupRepository(failingDb);
    await expect(failingRepo.restoreDatabase(incomingJson)).rejects.toThrow(/Simulated/);

    expect(await settingsRepo.get('theme')).toBe('night');
    expect(await diapersRepo.listChanges()).toHaveLength(1);
    expect(await discomfortsRepo.listAll()).toHaveLength(0);
  });
});
