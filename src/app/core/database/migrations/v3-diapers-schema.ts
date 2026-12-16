import { SqlMigration } from './migration.model';

export const V3_DIAPERS_SCHEMA: SqlMigration = {
  version: 3,
  name: 'diaper_changes_table',
  statements: [
    `CREATE TABLE IF NOT EXISTS diaper_changes (
      id TEXT PRIMARY KEY,
      changed_at INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('wet', 'dirty', 'both')),
      amount TEXT NULL CHECK(amount IN ('light', 'medium', 'heavy')),
      stool_color TEXT NULL CHECK(stool_color IN ('meconium', 'transitional', 'mustard_yellow', 'alert')),
      notes TEXT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_diaper_changes_changed_at
      ON diaper_changes(changed_at)`,
  ],
};
