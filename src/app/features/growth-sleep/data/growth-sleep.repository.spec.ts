import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { GrowthSleepRepository } from './growth-sleep.repository';

describe('GrowthSleepRepository (SQLite V6 CRUD)', () => {
  let db: SqlJsTestAdapter;
  let repo: GrowthSleepRepository;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);
    repo = new GrowthSleepRepository(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('persists weight records in integer grams and pediatric visits with full CRUD', async () => {
    const t0 = 1_700_000_000_000;
    const w1 = await repo.saveWeightRecord({
      measuredAt: t0,
      weightGrams: 3250,
      notes: 'Control posparto',
    });
    const w2 = await repo.saveWeightRecord({
      measuredAt: t0 + 86_400_000,
      weightGrams: 3320,
      notes: null,
    });

    await repo.saveWeightRecord(
      { measuredAt: w1.measuredAt, weightGrams: 3260, notes: 'Ajustado' },
      w1.id,
    );
    const weights = await repo.listWeightRecords();
    expect(weights).toHaveLength(2);
    expect(weights[1].weightGrams).toBe(3260);
    await repo.deleteWeightRecord(w2.id);
    expect(await repo.listWeightRecords()).toHaveLength(1);

    const visit = await repo.savePediatricVisit({
      visitedAt: t0,
      doctorName: 'Dra. Gómez',
      notes: 'Todo en orden',
      nextVisitAt: t0 + 15 * 86_400_000,
    });
    const visits = await repo.listPediatricVisits();
    expect(visits).toHaveLength(1);
    expect(visits[0].doctorName).toBe('Dra. Gómez');
    await repo.deletePediatricVisit(visit.id);
    expect(await repo.listPediatricVisits()).toHaveLength(0);
  });

  it('enforces single open sleep session and persists quick logs CRUD', async () => {
    const t0 = 1_700_000_000_000;
    await repo.startLiveSleep(t0, 'Siesta');
    await expect(repo.startLiveSleep(t0 + 60_000)).rejects.toThrow(/activo/i);

    const stopped = await repo.stopLiveSleep(t0 + 3_600_000, 'Despertó tranquila');
    expect(stopped.endedAt).toBe(t0 + 3_600_000);
    expect(stopped.notes).toBe('Despertó tranquila');

    const log = await repo.saveQuickLog({
      loggedAt: t0 + 5000,
      category: 'vitamin',
      label: 'Vitamina D',
      notes: '2 gotas',
    });
    expect(await repo.listQuickLogs()).toHaveLength(1);
    await repo.deleteQuickLog(log.id);
    expect(await repo.listQuickLogs()).toHaveLength(0);
  });
});
