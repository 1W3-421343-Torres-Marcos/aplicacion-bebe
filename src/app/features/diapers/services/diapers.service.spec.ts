import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DiapersRepository } from '../data/diapers.repository';
import { DiapersService } from './diapers.service';

describe('DiapersService', () => {
  let db: SqlJsTestAdapter;
  let service: DiapersService;
  let currentNow: number;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    currentNow = new Date(2026, 11, 16, 14, 0, 0).getTime();
    service = new DiapersService(
      new DiapersRepository(db),
      new AppSettingsRepository(db),
    );
    service.setClock(() => currentNow);
    await service.initialize();
  });

  afterEach(async () => {
    await db.close();
  });

  it('quick-logs diapers, updates today counts immediately on add/delete, and resolves neonatal guide', async () => {
    await service.quickLog('wet');
    await service.quickLog('both');

    expect(service.todayCounts()).toEqual({
      total: 2,
      wetCount: 2,
      dirtyCount: 1,
      bothCount: 1,
      alertCount: 0,
    });
    expect(service.lastQuickCreatedChange()?.type).toBe('both');

    const firstId = service.changes()[1].id;
    await service.removeChange(firstId);
    expect(service.todayCounts().total).toBe(1);

    // Persisting baby birth date 2 days earlier computes day 3 of life automatically.
    const birthTwoDaysAgo = new Date(2026, 11, 14, 9, 0, 0).getTime();
    await service.setBabyBirthDate(birthTwoDaysAgo);
    expect(service.computedDayOfLife()).toBe(3);
    expect(service.activeGuide().expectedWetTarget).toBe(3);
    expect(service.activeGuide().isDiagnostic).toBe(false);
  });
});
