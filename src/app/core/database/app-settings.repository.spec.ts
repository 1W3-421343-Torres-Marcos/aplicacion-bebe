import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from './app-settings.repository';
import { MigrationRunner } from './migration-runner';
import { ALL_MIGRATIONS } from './migrations';
import { SqlJsTestAdapter } from './sqljs-test.adapter';

describe('AppSettingsRepository', () => {
  let db: SqlJsTestAdapter;
  let repo: AppSettingsRepository;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);
    repo = new AppSettingsRepository(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('returns null for a missing key', async () => {
    expect(await repo.get('theme')).toBeNull();
  });

  it('saves and retrieves a setting', async () => {
    await repo.set('theme', 'night', 1700000001000);
    expect(await repo.get('theme')).toBe('night');
  });

  it('upserts existing keys updating value and updated_at', async () => {
    await repo.set('theme', 'day', 1000);
    await repo.set('theme', 'night', 2000);

    const all = await repo.getAll();
    expect(all).toEqual([{ key: 'theme', value: 'night', updatedAt: 2000 }]);
  });

  it('lists all settings sorted by key and deletes by key', async () => {
    await repo.set('theme', 'day', 100);
    await repo.set('baby_birth_at', '1700000000000', 200);

    const all = await repo.getAll();
    expect(all.map((item) => item.key)).toEqual(['baby_birth_at', 'theme']);

    await repo.delete('theme');
    expect(await repo.get('theme')).toBeNull();
    expect(await repo.getAll()).toHaveLength(1);
  });
});
