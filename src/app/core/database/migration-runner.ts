import { SqlMigration } from './migrations/migration.model';
import { SqlDatabasePort } from './sql-database.port';

interface SchemaMigrationRow extends Record<string, unknown> {
  version: number;
}

const CREATE_SCHEMA_MIGRATIONS_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
)`;

/** Runs additive, versioned SQL migrations atomically inside transactions. */
export class MigrationRunner {
  async run(
    db: SqlDatabasePort,
    migrations: readonly SqlMigration[],
    nowMs: () => number = () => Date.now(),
  ): Promise<number[]> {
    this.validateMigrations(migrations);

    await db.execute(CREATE_SCHEMA_MIGRATIONS_SQL);

    const appliedRows = await db.query<SchemaMigrationRow>(
      'SELECT version FROM schema_migrations ORDER BY version ASC',
    );
    const appliedVersions = new Set<number>(appliedRows.map((row) => Number(row.version)));
    const newlyApplied: number[] = [];

    for (const migration of migrations) {
      if (appliedVersions.has(migration.version)) {
        continue;
      }

      await db.beginTransaction();
      try {
        for (const statement of migration.statements) {
          await db.execute(statement);
        }
        await db.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [
          migration.version,
          nowMs(),
        ]);
        await db.commitTransaction();
        newlyApplied.push(migration.version);
      } catch (error) {
        try {
          await db.rollbackTransaction();
        } catch {
          // Ignore rollback failure so the original migration error propagates.
        }
        throw error;
      }
    }

    return newlyApplied;
  }

  private validateMigrations(migrations: readonly SqlMigration[]): void {
    let previousVersion = 0;
    for (const migration of migrations) {
      if (!Number.isInteger(migration.version) || migration.version <= 0) {
        throw new Error(`Invalid migration version: ${migration.version}`);
      }
      if (migration.version <= previousVersion) {
        throw new Error(
          `Migrations must be strictly increasing without duplicates (got ${migration.version} after ${previousVersion})`,
        );
      }
      previousVersion = migration.version;
    }
  }
}
