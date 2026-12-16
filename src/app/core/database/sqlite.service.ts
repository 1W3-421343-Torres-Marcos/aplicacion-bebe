import { Injectable } from '@angular/core';
import {
  CapacitorSQLite,
  SQLiteConnection,
  SQLiteDBConnection,
} from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { defineCustomElements as defineJeepSqlite } from 'jeep-sqlite/loader';
import { MigrationRunner } from './migration-runner';
import { ALL_MIGRATIONS } from './migrations';
import { SqlDatabasePort, SqlParam } from './sql-database.port';

const DB_NAME = 'emma_app';

@Injectable({ providedIn: 'root' })
export class SqliteService implements SqlDatabasePort {
  private readonly sqlite = new SQLiteConnection(CapacitorSQLite);
  private readonly migrationRunner = new MigrationRunner();
  private db: SQLiteDBConnection | null = null;
  private initPromise: Promise<void> | null = null;
  private inTransaction = false;
  private isWebPlatform = false;

  /** Initializes SQLite connection once, enables foreign keys, and runs pending migrations. */
  initialize(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.performInitialize().catch((error: unknown) => {
        this.initPromise = null;
        throw error;
      });
    }
    return this.initPromise;
  }

  async open(): Promise<void> {
    const conn = await this.ensureConnection();
    const openResult = await conn.isDBOpen();
    if (!openResult.result) {
      await conn.open();
    }
    await conn.execute('PRAGMA foreign_keys = ON;', false);
  }

  async execute(sql: string): Promise<void> {
    const conn = this.requireOpenConnection();
    await conn.execute(sql, !this.inTransaction);
    await this.persistWebStoreIfNeeded();
  }

  async run(sql: string, params: readonly SqlParam[] = []): Promise<void> {
    const conn = this.requireOpenConnection();
    await conn.run(sql, [...params], !this.inTransaction);
    await this.persistWebStoreIfNeeded();
  }

  async query<T extends Record<string, unknown>>(
    sql: string,
    params: readonly SqlParam[] = [],
  ): Promise<T[]> {
    const conn = this.requireOpenConnection();
    const result = await conn.query(sql, [...params]);
    return (result.values ?? []) as T[];
  }

  async beginTransaction(): Promise<void> {
    const conn = this.requireOpenConnection();
    await conn.beginTransaction();
    this.inTransaction = true;
  }

  async commitTransaction(): Promise<void> {
    const conn = this.requireOpenConnection();
    await conn.commitTransaction();
    this.inTransaction = false;
    await this.persistWebStoreIfNeeded();
  }

  async rollbackTransaction(): Promise<void> {
    const conn = this.requireOpenConnection();
    try {
      await conn.rollbackTransaction();
    } finally {
      this.inTransaction = false;
    }
  }

  async close(): Promise<void> {
    if (!this.db) {
      return;
    }
    await this.sqlite.closeConnection(DB_NAME, false);
    this.db = null;
    this.initPromise = null;
    this.inTransaction = false;
  }

  private async performInitialize(): Promise<void> {
    this.isWebPlatform = Capacitor.getPlatform() === 'web';
    if (this.isWebPlatform) {
      await this.initWebStore();
    }
    await this.open();
    await this.migrationRunner.run(this, ALL_MIGRATIONS);
  }

  private async initWebStore(): Promise<void> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    defineJeepSqlite(window);
    await customElements.whenDefined('jeep-sqlite');

    if (!document.querySelector('jeep-sqlite')) {
      const jeepEl = document.createElement('jeep-sqlite');
      jeepEl.setAttribute('autoSave', 'true');
      document.body.appendChild(jeepEl);
    }

    await this.sqlite.initWebStore();
  }

  private async ensureConnection(): Promise<SQLiteDBConnection> {
    if (this.db) {
      return this.db;
    }

    const consistency = await this.sqlite.checkConnectionsConsistency();
    const existing = await this.sqlite.isConnection(DB_NAME, false);

    if (consistency.result && existing.result) {
      this.db = await this.sqlite.retrieveConnection(DB_NAME, false);
    } else {
      this.db = await this.sqlite.createConnection(
        DB_NAME,
        false,
        'no-encryption',
        1,
        false,
      );
    }

    return this.db;
  }

  private requireOpenConnection(): SQLiteDBConnection {
    if (!this.db) {
      throw new Error('SqliteService is not initialized. Call initialize() first.');
    }
    return this.db;
  }

  private async persistWebStoreIfNeeded(): Promise<void> {
    if (this.isWebPlatform && !this.inTransaction) {
      await this.sqlite.saveToStore(DB_NAME);
    }
  }
}
