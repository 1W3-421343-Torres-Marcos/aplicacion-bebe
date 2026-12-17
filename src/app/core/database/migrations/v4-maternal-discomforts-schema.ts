import { SqlMigration } from './migration.model';

export const V4_MATERNAL_DISCOMFORTS_SCHEMA: SqlMigration = {
  version: 4,
  name: 'maternal_discomforts_table',
  statements: [
    `CREATE TABLE IF NOT EXISTS maternal_discomforts (
      id TEXT PRIMARY KEY,
      recorded_at INTEGER NOT NULL,
      symptom_type TEXT NOT NULL CHECK(symptom_type IN ('latch_pain', 'cracks', 'engorgement', 'redness', 'other')),
      affected_side TEXT NOT NULL CHECK(affected_side IN ('left', 'right', 'both')),
      severity TEXT NOT NULL CHECK(severity IN ('mild', 'moderate', 'high')),
      note TEXT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_maternal_discomforts_recorded_at
      ON maternal_discomforts(recorded_at)`,
  ],
};
