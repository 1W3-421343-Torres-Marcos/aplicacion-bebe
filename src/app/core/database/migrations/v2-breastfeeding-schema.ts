import { SqlMigration } from './migration.model';

export const V2_BREASTFEEDING_SCHEMA: SqlMigration = {
  version: 2,
  name: 'breastfeeding_sessions_and_segments',
  statements: [
    `CREATE TABLE IF NOT EXISTS nursing_sessions (
      id TEXT PRIMARY KEY,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NULL,
      notes TEXT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS nursing_segments (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES nursing_sessions(id) ON DELETE CASCADE,
      side TEXT NOT NULL CHECK(side IN ('left', 'right')),
      started_at INTEGER NOT NULL,
      ended_at INTEGER NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_nursing_sessions_started_at
      ON nursing_sessions(started_at)`,
    `CREATE INDEX IF NOT EXISTS idx_nursing_segments_session_started
      ON nursing_segments(session_id, started_at)`,
  ],
};
