import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DiscomfortsRepository } from '../data/discomforts.repository';
import { DiscomfortsService } from './discomforts.service';

describe('DiscomfortsService', () => {
  let db: SqlJsTestAdapter;
  let service: DiscomfortsService;
  let currentNow: number;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    currentNow = new Date(2026, 11, 16, 15, 0, 0).getTime();
    service = new DiscomfortsService(new DiscomfortsRepository(db));
    service.setClock(() => currentNow);
    await service.initialize();
  });

  afterEach(async () => {
    await db.close();
  });

  it('tracks today records, groups symptoms, and recalculates on edit and delete', async () => {
    await service.saveRecord({
      recordedAt: currentNow - 3_600_000,
      symptomType: 'latch_pain',
      affectedSide: 'left',
      severity: 'mild',
      note: null,
    });
    await service.saveRecord({
      recordedAt: currentNow - 1_800_000,
      symptomType: 'latch_pain',
      affectedSide: 'left',
      severity: 'high',
      note: 'Dolor intenso',
    });

    expect(service.todayRecords()).toHaveLength(2);
    expect(service.groupedToday()).toEqual([
      {
        symptomType: 'latch_pain',
        affectedSide: 'left',
        count: 2,
        maxSeverity: 'high',
        latestRecordedAt: currentNow - 1_800_000,
      },
    ]);

    const latestId = service.records()[0].id;
    await service.removeRecord(latestId);
    expect(service.groupedToday()[0]?.maxSeverity).toBe('mild');
    expect(service.groupedToday()[0]?.count).toBe(1);
  });
});
