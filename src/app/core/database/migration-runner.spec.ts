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

  it('applies V1 on a clean database and records it in schema_migrations', async () => {
    const applied = await runner.run(db, ALL_MIGRATIONS, () => 1700000000000);

    expect(applied).toEqual([1]);

    const tables = await db.query<TableNameRow>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'app_settings'",
    );
    expect(tables).toHaveLength(1);

    const rows = await db.query<MigrationRow>(
      'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC',
    );
    expect(rows).toEqual([{ version: 1, applied_at: 1700000000000 }]);
  });

  it('is idempotent when run multiple times', async () => {
    const first = await runner.run(db, ALL_MIGRATIONS, () => 1000);
    const second = await runner.run(db, ALL_MIGRATIONS, () => 2000);

    expect(first).toEqual([1]);
    expect(second).toEqual([]);

    const rows = await db.query<MigrationRow>('SELECT version, applied_at FROM schema_migrations');
    expect(rows).toEqual([{ version: 1, applied_at: 1000 }]);
  });

  it('rolls back partial DDL statements when a migration fails', async () => {
    await runner.run(db, ALL_MIGRATIONS, () => 1000);

    const failingV2: SqlMigration = {
      version: 2,
      name: 'broken_migration',
      statements: [
        'CREATE TABLE temp_should_rollback (id TEXT PRIMARY KEY)',
        'INSERT INTO non_existent_table (id) VALUES ("x")',
      ],
    };

    await expect(runner.run(db, [...ALL_MIGRATIONS, failingV2], () => 2000)).rejects.toThrow();

    const tables = await db.query<TableNameRow>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'temp_should_rollback'",
    );
    expect(tables).toHaveLength(0);

    const rows = await db.query<MigrationRow>('SELECT version, applied_at FROM schema_migrations');
    expect(rows).toEqual([{ version: 1, applied_at: 1000 }]);
  });

  it('has PRAGMA foreign_keys enabled', async () => {
    const rows = await db.query<PragmaRow>('PRAGMA foreign_keys');
    expect(rows[0]?.foreign_keys).toBe(1);
  });

  it('rejects duplicate or out-of-order migration versions', async () => {
    const invalidMigrations: SqlMigration[] = [
      ...ALL_MIGRATIONS,
      { version: 1, name: 'duplicate', statements: [] },
    ];

    await expect(runner.run(db, invalidMigrations)).rejects.toThrow(/strictly increasing/i);
  });
});
