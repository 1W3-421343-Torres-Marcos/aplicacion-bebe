import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DiapersRepository } from '../../diapers/data/diapers.repository';
import { DiapersService } from '../../diapers/services/diapers.service';
import { DiscomfortsRepository } from '../../discomforts/data/discomforts.repository';
import { DiscomfortsService } from '../../discomforts/services/discomforts.service';
import { NursingRepository } from '../../nursing/data/nursing.repository';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';
import { SummariesService } from './summaries.service';

const MIN = 60_000;

describe('SummariesService (dynamic recalculation)', () => {
  let db: SqlJsTestAdapter;
  let nursingService: NursingTimerService;
  let diapersService: DiapersService;
  let discomfortsService: DiscomfortsService;
  let summariesService: SummariesService;
  let now: number;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    now = new Date(2026, 11, 16, 14, 0, 0).getTime();
    nursingService = new NursingTimerService(new NursingRepository(db));
    diapersService = new DiapersService(
      new DiapersRepository(db),
      new AppSettingsRepository(db),
    );
    discomfortsService = new DiscomfortsService(new DiscomfortsRepository(db));

    nursingService.setClock(() => now);
    diapersService.setClock(() => now);
    discomfortsService.setClock(() => now);

    await Promise.all([
      nursingService.initialize(),
      diapersService.initialize(),
      discomfortsService.initialize(),
    ]);

    summariesService = new SummariesService(
      nursingService,
      diapersService,
      discomfortsService,
    );
  });

  afterEach(async () => {
    nursingService.ngOnDestroy();
    await db.close();
  });

  it('recomputes today summary immediately when records are added, edited, or deleted', async () => {
    await nursingService.createManualFeeding({
      notes: null,
      segments: [{ side: 'left', startedAt: now - 30 * MIN, endedAt: now - 10 * MIN }],
    });
    await diapersService.quickLog('wet');
    await discomfortsService.saveRecord({
      recordedAt: now - 5 * MIN,
      symptomType: 'cracks',
      affectedSide: 'left',
      severity: 'mild',
      note: null,
    });

    expect(summariesService.todaySummary().totals.nursingMinutes).toBe(20);
    expect(summariesService.todaySummary().totals.diapers.wetCount).toBe(1);
    expect(summariesService.todaySummary().totals.discomfortsCount).toBe(1);

    // Edit session to 10 min and delete discomfort -> metrics reflect instantly.
    const sessionId = nursingService.sessions()[0].id;
    await nursingService.updateManualFeeding(sessionId, {
      notes: null,
      segments: [{ side: 'right', startedAt: now - 20 * MIN, endedAt: now - 10 * MIN }],
    });
    await discomfortsService.removeRecord(discomfortsService.records()[0].id);

    const updated = summariesService.todaySummary();
    expect(updated.totals.nursingMinutes).toBe(10);
    expect(updated.sideBalance.rightPercent).toBe(100);
    expect(updated.totals.discomfortsCount).toBe(0);
    expect(updated.currentStatus.nursing.suggestedNextSide).toBe('left');
  });
});
