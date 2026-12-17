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

  it('applies V1 through V4 on a clean database and records them in schema_migrations', async () => {
    const applied = await runner.run(db, ALL_MIGRATIONS, () => 1700000000000);

    expect(applied).toEqual([1, 2, 3, 4]);

    const tables = await db.query<TableNameRow>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('app_settings', 'nursing_sessions', 'nursing_segments', 'diaper_changes', 'maternal_discomforts') ORDER BY name ASC",
    );
    expect(tables.map((row) => row.name)).toEqual([
      'app_settings',
      'diaper_changes',
      'maternal_discomforts',
      'nursing_segments',
      'nursing_sessions',
    ]);

    const rows = await db.query<MigrationRow>(
      'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC',
    );
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3, 4]);
  });

  it('is idempotent when run multiple times', async () => {
    const first = await runner.run(db, ALL_MIGRATIONS, () => 1000);
    const second = await runner.run(db, ALL_MIGRATIONS, () => 2000);

    expect(first).toEqual([1, 2, 3, 4]);
    expect(second).toEqual([]);

    const rows = await db.query<MigrationRow>(
      'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC',
    );
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3, 4]);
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
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3, 4]);
  });

  it('enforces foreign keys, V2 cascade, V3 diaper CHECKs, and V4 discomfort CHECKs', async () => {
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

    await expect(
      db.run(
        'INSERT INTO maternal_discomforts (id, recorded_at, symptom_type, affected_side, severity, note) VALUES (?, ?, ?, ?, ?, ?)',
        ['m-bad-sev', 1000, 'cracks', 'left', 'extreme', null],
      ),
    ).rejects.toThrow();
  });

  it('rejects duplicate or out-of-order migration versions', async () => {
    const invalidMigrations: SqlMigration[] = [
      ...ALL_MIGRATIONS,
      { version: 4, name: 'duplicate', statements: [] },
    ];

    await expect(runner.run(db, invalidMigrations)).rejects.toThrow(/strictly increasing/i);
  });
});
