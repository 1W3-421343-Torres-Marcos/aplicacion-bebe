import { SqlMigration } from './migration.model';

export const V1_INITIAL_SCHEMA: SqlMigration = {
  version: 1,
  name: 'initial_app_settings',
  statements: [
    `CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
  ],
};
