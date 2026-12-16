import initSqlJs, { Database } from 'sql.js';
import { SqlDatabasePort, SqlParam } from './sql-database.port';

/** In-memory real SQLite adapter powered by sql.js for Vitest unit tests. */
export class SqlJsTestAdapter implements SqlDatabasePort {
  private db: Database | null = null;

  async open(): Promise<void> {
    if (this.db) {
      return;
    }
    const SQL = await initSqlJs();
    this.db = new SQL.Database();
    this.db.run('PRAGMA foreign_keys = ON;');
  }

  async execute(sql: string): Promise<void> {
    this.requireDb().exec(sql);
  }

  async run(sql: string, params: readonly SqlParam[] = []): Promise<void> {
    this.requireDb().run(sql, [...params]);
  }

  async query<T extends Record<string, unknown>>(
    sql: string,
    params: readonly SqlParam[] = [],
  ): Promise<T[]> {
    const stmt = this.requireDb().prepare(sql);
    try {
      stmt.bind([...params]);
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  async beginTransaction(): Promise<void> {
    this.requireDb().exec('BEGIN TRANSACTION;');
  }

  async commitTransaction(): Promise<void> {
    this.requireDb().exec('COMMIT;');
  }

  async rollbackTransaction(): Promise<void> {
    this.requireDb().exec('ROLLBACK;');
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  private requireDb(): Database {
    if (!this.db) {
      throw new Error('SqlJsTestAdapter is not open. Call open() first.');
    }
    return this.db;
  }
}
