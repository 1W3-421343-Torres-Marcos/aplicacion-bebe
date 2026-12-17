import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { GrowthSleepRepository } from '../data/growth-sleep.repository';
import { GrowthSleepService } from './growth-sleep.service';

describe('GrowthSleepService (weight & visits)', () => {
  let db: SqlJsTestAdapter;
  let repo: GrowthSleepRepository;
  let service: GrowthSleepService;
  let now: number;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    now = new Date(2026, 11, 16, 14, 0, 0).getTime();
    repo = new GrowthSleepRepository(db);
    service = new GrowthSleepService(repo);
    service.setClock(() => now);
    await service.initialize();
  });

  afterEach(async () => {
    service.ngOnDestroy();
    await db.close();
  });

  it('tracks weight records with integer deltas and pediatric visits summary reactively', async () => {
    await service.saveWeightRecord({
      measuredAt: now - 5 * 86_400_000,
      weightGrams: 3200,
      notes: 'Nacimiento',
    });
    await service.saveWeightRecord({
      measuredAt: now,
      weightGrams: 3380,
      notes: 'Control semanal',
    });

    expect(service.weightSummary().latest?.record.weightGrams).toBe(3380);
    expect(service.weightSummary().latest?.deltaFromPreviousGrams).toBe(180);

    await service.savePediatricVisit({
      visitedAt: now,
      doctorName: 'Dra. Gómez',
      notes: 'Buen progreso ponderal',
      nextVisitAt: now + 14 * 86_400_000,
    });

    expect(service.pediatricSummary().lastVisit?.doctorName).toBe('Dra. Gómez');
    expect(service.pediatricSummary().nextScheduledVisit?.nextVisitAt).toBe(
      now + 14 * 86_400_000,
    );
  });

  it('persists live sleep started_at across reload/suspension and supports quick logs CRUD', async () => {
    await service.startLiveSleep('Siesta tarde');
    expect(service.activeSleepMetrics()?.elapsedMs).toBe(0);

    // Simulate closing/suspending app and reopening 2 hours later with a fresh service.
    const twoHoursLater = now + 2 * 3_600_000;
    const rehydrated = new GrowthSleepService(new GrowthSleepRepository(db));
    rehydrated.setClock(() => twoHoursLater);
    await rehydrated.initialize();

    expect(rehydrated.activeSleepSession()).not.toBeNull();
    expect(rehydrated.activeSleepMetrics()?.elapsedMs).toBe(2 * 3_600_000);

    await rehydrated.stopLiveSleep('Despertó descansada');
    expect(rehydrated.activeSleepSession()).toBeNull();
    expect(rehydrated.sleepSummary().todaySleepTotalMs).toBe(2 * 3_600_000);
    expect(rehydrated.sleepSummary().todayCompletedCount).toBe(1);

    await rehydrated.quickLogPreset('vitamin', 'Vitamina D', '2 gotas');
    await rehydrated.saveQuickLog({
      loggedAt: twoHoursLater + 60_000,
      category: 'medication',
      label: 'Simeticona',
      notes: 'Según indicación',
    });
    expect(rehydrated.todayQuickLogs()).toHaveLength(2);

    const medId = rehydrated
      .quickLogs()
      .find((item) => item.category === 'medication')?.id;
    expect(medId).toBeDefined();
    await rehydrated.removeQuickLog(medId!);
    expect(rehydrated.quickLogs()).toHaveLength(1);

    rehydrated.ngOnDestroy();
  });
});
