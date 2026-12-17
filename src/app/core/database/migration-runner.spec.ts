import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MigrationRunner } from './migration-runner';
import { ALL_MIGRATIONS } from './migrations';
import { SqlMigration } from './migrations/migration.model';
import { SqlJsTestAdapter } from './sqljs-test.adapter';

interface TableNameRow extends Record<string, unknown> {
  name: string;
}

interface MigrationRow extends Record<string, unknown> {
  version: number;
  applied_at: number;
}

interface PragmaRow extends Record<string, unknown> {
  foreign_keys: number;
}

interface CountRow extends Record<string, unknown> {
  total: number;
}

describe('MigrationRunner', () => {
  let db: SqlJsTestAdapter;
  let runner: MigrationRunner;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    runner = new MigrationRunner();
  });

  afterEach(async () => {
    await db.close();
  });

  it('applies V1 through V6 on a clean database and records them in schema_migrations', async () => {
    const applied = await runner.run(db, ALL_MIGRATIONS, () => 1700000000000);

    expect(applied).toEqual([1, 2, 3, 4, 5, 6]);

    const tables = await db.query<TableNameRow>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('app_settings', 'nursing_sessions', 'nursing_segments', 'diaper_changes', 'maternal_discomforts', 'milk_extractions', 'bottle_feedings', 'milk_lot_consumptions', 'weight_records', 'pediatric_visits', 'sleep_sessions', 'quick_logs') ORDER BY name ASC",
    );
    expect(tables.map((row) => row.name)).toEqual([
      'app_settings',
      'bottle_feedings',
      'diaper_changes',
      'maternal_discomforts',
      'milk_extractions',
      'milk_lot_consumptions',
      'nursing_segments',
      'nursing_sessions',
      'pediatric_visits',
      'quick_logs',
      'sleep_sessions',
      'weight_records',
    ]);

    const rows = await db.query<MigrationRow>(
      'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC',
    );
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('is idempotent when run multiple times', async () => {
    const first = await runner.run(db, ALL_MIGRATIONS, () => 1000);
    const second = await runner.run(db, ALL_MIGRATIONS, () => 2000);

    expect(first).toEqual([1, 2, 3, 4, 5, 6]);
    expect(second).toEqual([]);

    const rows = await db.query<MigrationRow>(
      'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC',
    );
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('rolls back partial DDL statements when a migration fails', async () => {
    await runner.run(db, ALL_MIGRATIONS, () => 1000);

    const failingNext: SqlMigration = {
      version: 99,
      name: 'broken_migration',
      statements: [
        'CREATE TABLE temp_should_rollback (id TEXT PRIMARY KEY)',
        'INSERT INTO non_existent_table (id) VALUES ("x")',
      ],
    };

    await expect(runner.run(db, [...ALL_MIGRATIONS, failingNext], () => 2000)).rejects.toThrow();

    const tables = await db.query<TableNameRow>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'temp_should_rollback'",
    );
    expect(tables).toHaveLength(0);

    const rows = await db.query<MigrationRow>(
      'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC',
    );
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('enforces foreign keys, V2 cascade, V3/V4/V6 CHECKs, and V5 FIFO constraints', async () => {
    const pragma = await db.query<PragmaRow>('PRAGMA foreign_keys');
    expect(pragma[0]?.foreign_keys).toBe(1);

    await runner.run(db, ALL_MIGRATIONS, () => 1000);

    await db.run(
      'INSERT INTO nursing_sessions (id, started_at, ended_at, notes) VALUES (?, ?, ?, ?)',
      ['sess-1', 1000, 2000, null],
    );
    await expect(
      db.run(
        'INSERT INTO nursing_segments (id, session_id, side, started_at, ended_at) VALUES (?, ?, ?, ?, ?)',
        ['seg-bad', 'sess-1', 'center', 1000, 2000],
      ),
    ).rejects.toThrow();

    await db.run(
      'INSERT INTO nursing_segments (id, session_id, side, started_at, ended_at) VALUES (?, ?, ?, ?, ?)',
      ['seg-1', 'sess-1', 'left', 1000, 2000],
    );
    await db.run('DELETE FROM nursing_sessions WHERE id = ?', ['sess-1']);

    const remaining = await db.query<CountRow>(
      'SELECT COUNT(*) AS total FROM nursing_segments WHERE session_id = ?',
      ['sess-1'],
    );
    expect(Number(remaining[0]?.total)).toBe(0);

    await expect(
      db.run(
        'INSERT INTO diaper_changes (id, changed_at, type, amount, stool_color, notes) VALUES (?, ?, ?, ?, ?, ?)',
        ['d-bad-type', 1000, 'invalid', null, null, null],
      ),
    ).rejects.toThrow();

    await expect(
      db.run(
        'INSERT INTO maternal_discomforts (id, recorded_at, symptom_type, affected_side, severity, note) VALUES (?, ?, ?, ?, ?, ?)',
        ['m-bad-symptom', 1000, 'unknown', 'left', 'mild', null],
      ),
    ).rejects.toThrow();

    // V5: volume_ml > 0, ON DELETE RESTRICT for extraction, ON DELETE CASCADE for bottle.
    await expect(
      db.run(
        'INSERT INTO milk_extractions (id, started_at, ended_at, side, volume_ml, storage_location, thawed_at, discarded_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ['ext-0', 1000, null, 'left', 0, 'fridge', null, null, null],
      ),
    ).rejects.toThrow();

    await db.run(
      'INSERT INTO milk_extractions (id, started_at, ended_at, side, volume_ml, storage_location, thawed_at, discarded_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ['ext-1', 1000, null, 'both', 100, 'fridge', null, null, null],
    );
    await db.run(
      'INSERT INTO bottle_feedings (id, fed_at, source, volume_ml, notes) VALUES (?, ?, ?, ?, ?)',
      ['bot-1', 2000, 'expressed_milk', 60, null],
    );
    await db.run(
      'INSERT INTO milk_lot_consumptions (id, bottle_feeding_id, extraction_id, volume_ml) VALUES (?, ?, ?, ?)',
      ['cons-1', 'bot-1', 'ext-1', 60],
    );

    // Deleting referenced extraction must fail with ON DELETE RESTRICT.
    await expect(db.run('DELETE FROM milk_extractions WHERE id = ?', ['ext-1'])).rejects.toThrow();

    // Deleting bottle cascades to consumption, allowing extraction deletion afterwards.
    await db.run('DELETE FROM bottle_feedings WHERE id = ?', ['bot-1']);
    const remainingCons = await db.query<CountRow>(
      'SELECT COUNT(*) AS total FROM milk_lot_consumptions',
    );
    expect(Number(remainingCons[0]?.total)).toBe(0);

    // V6: weight_grams > 0 and quick_logs.category CHECKs.
    await expect(
      db.run(
        'INSERT INTO weight_records (id, measured_at, weight_grams, notes) VALUES (?, ?, ?, ?)',
        ['w-zero', 1000, 0, null],
      ),
    ).rejects.toThrow();

    await expect(
      db.run(
        'INSERT INTO quick_logs (id, logged_at, category, label, notes) VALUES (?, ?, ?, ?, ?)',
        ['q-bad', 1000, 'other', 'Test', null],
      ),
    ).rejects.toThrow();
  });

  it('rejects duplicate or out-of-order migration versions', async () => {
    const invalidMigrations: SqlMigration[] = [
      ...ALL_MIGRATIONS,
      { version: 6, name: 'duplicate', statements: [] },
    ];

    await expect(runner.run(db, invalidMigrations)).rejects.toThrow(/strictly increasing/i);
  });
});
