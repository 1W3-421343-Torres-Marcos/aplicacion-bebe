import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DEFAULT_MILK_EXPIRY_CONFIG } from '../../../domain/milk-bank/milk-bank.model';
import { MilkBankRepository } from './milk-bank.repository';

describe('MilkBankRepository (extractions & settings)', () => {
  let db: SqlJsTestAdapter;
  let repo: MilkBankRepository;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);
    repo = new MilkBankRepository(db, new AppSettingsRepository(db));
  });

  afterEach(async () => {
    await db.close();
  });

  it('persists extractions, supports thawing/discarding/deletion, and saves expiry thresholds', async () => {
    expect(await repo.getExpiryConfig()).toEqual(DEFAULT_MILK_EXPIRY_CONFIG);
    await repo.saveExpiryConfig({
      ambientHours: 3,
      fridgeDays: 5,
      freezerDays: 120,
      thawedHours: 18,
    });
    expect(await repo.getExpiryConfig()).toEqual({
      ambientHours: 3,
      fridgeDays: 5,
      freezerDays: 120,
      thawedHours: 18,
    });

    const t0 = 1_700_000_000_000;
    const lot = await repo.saveExtraction({
      startedAt: t0,
      endedAt: t0 + 900_000,
      side: 'both',
      volumeMl: 110,
      storageLocation: 'freezer',
      thawedAt: null,
      discardedAt: null,
      notes: 'Extracción mañana',
    });

    const thawed = await repo.thawExtraction(lot.id, t0 + 86_400_000);
    expect(thawed.storageLocation).toBe('fridge');
    expect(thawed.thawedAt).toBe(t0 + 86_400_000);

    const discarded = await repo.discardExtraction(lot.id, t0 + 90_000_000);
    expect(discarded.discardedAt).toBe(t0 + 90_000_000);

    await repo.deleteExtraction(lot.id);
    expect(await repo.listExtractions()).toHaveLength(0);
  });
});
