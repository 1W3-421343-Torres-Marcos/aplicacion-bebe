import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DiscomfortsRepository } from './discomforts.repository';

describe('DiscomfortsRepository (SQLite integration)', () => {
  let db: SqlJsTestAdapter;
  let repo: DiscomfortsRepository;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);
    repo = new DiscomfortsRepository(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('creates, updates, lists, and deletes maternal discomfort records', async () => {
    const t0 = 1_700_000_000_000;
    const first = await repo.save({
      recordedAt: t0,
      symptomType: 'latch_pain',
      affectedSide: 'left',
      severity: 'mild',
      note: 'Al prenderse',
    });

    const second = await repo.save({
      recordedAt: t0 + 5_000,
      symptomType: 'engorgement',
      affectedSide: 'both',
      severity: 'high',
      note: null,
    });

    expect((await repo.listAll()).map((r) => r.id)).toEqual([second.id, first.id]);

    const updated = await repo.save(
      {
        recordedAt: t0,
        symptomType: 'cracks',
        affectedSide: 'left',
        severity: 'moderate',
        note: 'Crema aplicada',
      },
      first.id,
    );
    expect(updated.symptomType).toBe('cracks');
    expect(updated.severity).toBe('moderate');
    expect(updated.note).toBe('Crema aplicada');

    await repo.delete(second.id);
    expect((await repo.listAll()).map((r) => r.id)).toEqual([first.id]);
  });
});
