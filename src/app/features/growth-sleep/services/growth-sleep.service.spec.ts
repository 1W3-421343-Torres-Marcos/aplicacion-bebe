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
});
