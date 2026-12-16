import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { NursingRepository } from '../data/nursing.repository';
import { NursingTimerService } from './nursing-timer.service';

const MIN = 60_000;

describe('NursingTimerService', () => {
  let db: SqlJsTestAdapter;
  let repo: NursingRepository;
  let currentNow: number;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);
    repo = new NursingRepository(db);
    currentNow = new Date(2026, 11, 16, 10, 0, 0).getTime();
  });

  afterEach(async () => {
    await db.close();
  });

  it('preserves exact elapsed duration across 45-minute suspension and service re-initialization', async () => {
    const firstService = new NursingTimerService(repo);
    firstService.setClock(() => currentNow);
    await firstService.initialize();

    await firstService.startFeeding('left');
    expect(firstService.activeSession()).not.toBeNull();
    expect(firstService.activeMetrics()?.totalDurationMs).toBe(0);

    // Simulate 45 minutes with screen locked (zero intermediate timer ticks) and app restart.
    currentNow += 45 * MIN;

    const restartedRepo = new NursingRepository(db);
    const restartedService = new NursingTimerService(restartedRepo);
    restartedService.setClock(() => currentNow);
    await restartedService.initialize();

    expect(restartedService.activeSession()).not.toBeNull();
    expect(restartedService.activeMetrics()?.totalDurationMs).toBe(45 * MIN);
    expect(restartedService.activeMetrics()?.currentSide).toBe('left');
    restartedService.ngOnDestroy();
    firstService.ngOnDestroy();
  });

  it('updates side balance and next suggested breast on switch, stop, manual edit, and delete', async () => {
    const service = new NursingTimerService(repo);
    service.setClock(() => currentNow);
    await service.initialize();

    expect(service.statusSummary().suggestedNextSide).toBe('left');

    await service.startFeeding('left');
    currentNow += 10 * MIN;
    await service.switchSide();
    currentNow += 5 * MIN;
    await service.stopFeeding('Sin molestias');

    expect(service.activeSession()).toBeNull();
    expect(service.statusSummary().lastInitialSide).toBe('left');
    expect(service.statusSummary().suggestedNextSide).toBe('right');
    expect(service.todaySideBalance().leftMs).toBe(10 * MIN);
    expect(service.todaySideBalance().rightMs).toBe(5 * MIN);

    // Add manual session starting on right; suggested next side should flip back to left.
    const manualStart = currentNow + 30 * MIN;
    currentNow = manualStart + 20 * MIN;
    service.syncClock();

    await service.createManualFeeding({
      notes: 'Manual nocturna',
      segments: [{ side: 'right', startedAt: manualStart, endedAt: manualStart + 12 * MIN }],
    });

    expect(service.sessions()).toHaveLength(2);
    expect(service.statusSummary().suggestedNextSide).toBe('left');

    // Delete latest session -> suggested next side reverts to right.
    await service.removeFeeding(service.sessions()[0].id);
    expect(service.sessions()).toHaveLength(1);
    expect(service.statusSummary().suggestedNextSide).toBe('right');

    service.ngOnDestroy();
  });
});
