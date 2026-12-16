import { SqlDatabasePort } from './sql-database.port';

export type AppSettingKey =
  | 'theme'
  | 'baby_birth_at'
  | 'milk_expiry_ambient_hours'
  | 'milk_expiry_fridge_days'
  | 'milk_expiry_freezer_days'
  | 'milk_expiry_thawed_hours';

export interface AppSettingRecord {
  readonly key: AppSettingKey;
  readonly value: string;
  readonly updatedAt: number;
}

interface AppSettingRow extends Record<string, unknown> {
  key: AppSettingKey;
  value: string;
  updated_at: number;
}

/** Repository for persistent application settings stored in SQLite app_settings. */
export class AppSettingsRepository {
  constructor(private readonly db: SqlDatabasePort) {}

  async get(key: AppSettingKey): Promise<string | null> {
    const rows = await this.db.query<AppSettingRow>(
      'SELECT key, value, updated_at FROM app_settings WHERE key = ? LIMIT 1',
      [key],
    );
    return rows.length > 0 ? String(rows[0].value) : null;
  }

  async set(key: AppSettingKey, value: string, nowMs: number = Date.now()): Promise<void> {
    await this.db.run(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_at = excluded.updated_at`,
      [key, value, nowMs],
    );
  }

  async getAll(): Promise<AppSettingRecord[]> {
    const rows = await this.db.query<AppSettingRow>(
      'SELECT key, value, updated_at FROM app_settings ORDER BY key ASC',
    );
    return rows.map((row) => ({
      key: row.key,
      value: String(row.value),
      updatedAt: Number(row.updated_at),
    }));
  }

  async delete(key: AppSettingKey): Promise<void> {
    await this.db.run('DELETE FROM app_settings WHERE key = ?', [key]);
  }
}
