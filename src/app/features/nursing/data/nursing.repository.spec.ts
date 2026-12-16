import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { NursingRepository } from './nursing.repository';

interface CountRow extends Record<string, unknown> {
  total: number;
}

const MIN = 60_000;

describe('NursingRepository (SQLite integration)', () => {
  let db: SqlJsTestAdapter;
  let repo: NursingRepository;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);
    repo = new NursingRepository(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('persists live session, prevents concurrent live sessions, switches sides, and rehydrates from disk', async () => {
    const t0 = 1_700_000_000_000;
    const started = await repo.startLiveSession('left', t0);
    expect(started.endedAt).toBeNull();
    expect(started.segments).toHaveLength(1);
    expect(started.segments[0].side).toBe('left');

    await expect(repo.startLiveSession('right', t0 + MIN)).rejects.toThrow(/toma activa/i);

    const switched = await repo.switchLiveSide(t0 + 10 * MIN);
    expect(switched.segments).toHaveLength(2);
    expect(switched.segments[0].endedAt).toBe(t0 + 10 * MIN);
    expect(switched.segments[1].side).toBe('right');
    expect(switched.segments[1].endedAt).toBeNull();

    // Simulate app reload by creating a fresh repository instance over the same SQLite DB.
    const reloadedRepo = new NursingRepository(db);
    const activeAfterReload = await reloadedRepo.getActiveSession();
    expect(activeAfterReload?.id).toBe(started.id);
    expect(activeAfterReload?.startedAt).toBe(t0);
    expect(activeAfterReload?.segments).toHaveLength(2);

    const finished = await reloadedRepo.finishLiveSession(t0 + 22 * MIN, '  Toma tranquila  ');
    expect(finished.endedAt).toBe(t0 + 22 * MIN);
    expect(finished.notes).toBe('Toma tranquila');
    expect(finished.segments[1].endedAt).toBe(t0 + 22 * MIN);
    expect(await reloadedRepo.getActiveSession()).toBeNull();
  });

  it('creates, edits, lists, and cascade-deletes manual sessions', async () => {
    const t0 = 1_700_010_000_000;
    const created = await repo.saveManualSession({
      notes: 'Manual',
      segments: [
        { side: 'right', startedAt: t0, endedAt: t0 + 12 * MIN },
        { side: 'left', startedAt: t0 + 12 * MIN, endedAt: t0 + 20 * MIN },
      ],
    });

    expect(created.startedAt).toBe(t0);
    expect(created.endedAt).toBe(t0 + 20 * MIN);
    expect(created.segments).toHaveLength(2);

    const updated = await repo.saveManualSession(
      {
        notes: 'Editada',
        segments: [{ side: 'left', startedAt: t0 + 5 * MIN, endedAt: t0 + 18 * MIN }],
      },
      created.id,
    );

    expect(updated.id).toBe(created.id);
    expect(updated.startedAt).toBe(t0 + 5 * MIN);
    expect(updated.endedAt).toBe(t0 + 18 * MIN);
    expect(updated.notes).toBe('Editada');
    expect(updated.segments).toHaveLength(1);
    expect(updated.segments[0].side).toBe('left');

    const listed = await repo.listSessions();
    expect(listed).toHaveLength(1);

    await repo.deleteSession(created.id);
    expect(await repo.listSessions()).toHaveLength(0);

    const orphanCount = await db.query<CountRow>(
      'SELECT COUNT(*) AS total FROM nursing_segments WHERE session_id = ?',
      [created.id],
    );
    expect(Number(orphanCount[0]?.total)).toBe(0);
  });
});
