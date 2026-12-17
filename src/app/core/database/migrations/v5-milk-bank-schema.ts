import { SqlMigration } from './migration.model';

export const V5_MILK_BANK_SCHEMA: SqlMigration = {
  version: 5,
  name: 'milk_bank_extractions_bottles_fifo',
  statements: [
    `CREATE TABLE IF NOT EXISTS milk_extractions (
      id TEXT PRIMARY KEY,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NULL,
      side TEXT NOT NULL CHECK(side IN ('left', 'right', 'both')),
      volume_ml INTEGER NOT NULL CHECK(volume_ml > 0),
      storage_location TEXT NOT NULL CHECK(storage_location IN ('immediate', 'fridge', 'freezer')),
      thawed_at INTEGER NULL,
      discarded_at INTEGER NULL,
      notes TEXT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS bottle_feedings (
      id TEXT PRIMARY KEY,
      fed_at INTEGER NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('expressed_milk', 'formula')),
      volume_ml INTEGER NOT NULL CHECK(volume_ml > 0),
      notes TEXT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS milk_lot_consumptions (
      id TEXT PRIMARY KEY,
      bottle_feeding_id TEXT NOT NULL REFERENCES bottle_feedings(id) ON DELETE CASCADE,
      extraction_id TEXT NOT NULL REFERENCES milk_extractions(id) ON DELETE RESTRICT,
      volume_ml INTEGER NOT NULL CHECK(volume_ml > 0)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_milk_extractions_started_at
      ON milk_extractions(started_at)`,
    `CREATE INDEX IF NOT EXISTS idx_bottle_feedings_fed_at
      ON bottle_feedings(fed_at)`,
    `CREATE INDEX IF NOT EXISTS idx_milk_lot_consumptions_extraction
      ON milk_lot_consumptions(extraction_id)`,
    `CREATE INDEX IF NOT EXISTS idx_milk_lot_consumptions_bottle
      ON milk_lot_consumptions(bottle_feeding_id)`,
  ],
};
