import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DiapersRepository } from './diapers.repository';

describe('DiapersRepository (SQLite integration)', () => {
  let db: SqlJsTestAdapter;
  let repo: DiapersRepository;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);
    repo = new DiapersRepository(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('quick-creates, edits, lists in descending order, and deletes diaper changes', async () => {
    const t0 = 1_700_000_000_000;
    const wet = await repo.quickCreate('wet', t0);
    expect(wet.type).toBe('wet');
    expect(wet.stoolColor).toBeNull();

    const both = await repo.save({
      changedAt: t0 + 3_600_000,
      type: 'both',
      amount: 'medium',
      stoolColor: 'transitional',
      notes: 'Pañal tarde',
    });

    const listed = await repo.listChanges();
    expect(listed.map((d) => d.id)).toEqual([both.id, wet.id]);

    const updated = await repo.save(
      {
        changedAt: t0 + 3_600_000,
        type: 'wet',
        amount: 'heavy',
        stoolColor: null,
        notes: 'Solo pis abundante',
      },
      both.id,
    );
    expect(updated.type).toBe('wet');
    expect(updated.amount).toBe('heavy');
    expect(updated.stoolColor).toBeNull();

    await expect(
      repo.save({
        changedAt: t0,
        type: 'wet',
        amount: null,
        stoolColor: 'meconium',
        notes: null,
      }),
    ).rejects.toThrow();

    await repo.delete(wet.id);
    expect((await repo.listChanges()).map((d) => d.id)).toEqual([both.id]);
  });
});
