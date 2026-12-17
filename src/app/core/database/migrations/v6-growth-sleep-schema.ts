import { SqlMigration } from './migration.model';

export const V6_GROWTH_SLEEP_SCHEMA: SqlMigration = {
  version: 6,
  name: 'growth_pediatric_sleep_quick_logs',
  statements: [
    `CREATE TABLE IF NOT EXISTS weight_records (
      id TEXT PRIMARY KEY,
      measured_at INTEGER NOT NULL,
      weight_grams INTEGER NOT NULL CHECK(weight_grams > 0),
      notes TEXT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS pediatric_visits (
      id TEXT PRIMARY KEY,
      visited_at INTEGER NOT NULL,
      doctor_name TEXT NULL,
      notes TEXT NOT NULL,
      next_visit_at INTEGER NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sleep_sessions (
      id TEXT PRIMARY KEY,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NULL,
      notes TEXT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS quick_logs (
      id TEXT PRIMARY KEY,
      logged_at INTEGER NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('medication', 'vitamin', 'note')),
      label TEXT NOT NULL,
      notes TEXT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_weight_records_measured_at
      ON weight_records(measured_at)`,
    `CREATE INDEX IF NOT EXISTS idx_pediatric_visits_visited_at
      ON pediatric_visits(visited_at)`,
    `CREATE INDEX IF NOT EXISTS idx_sleep_sessions_started_at
      ON sleep_sessions(started_at)`,
    `CREATE INDEX IF NOT EXISTS idx_quick_logs_logged_at
      ON quick_logs(logged_at)`,
  ],
};
