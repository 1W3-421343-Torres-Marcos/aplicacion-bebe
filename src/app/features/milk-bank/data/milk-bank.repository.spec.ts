import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DEFAULT_MILK_EXPIRY_CONFIG } from '../../../domain/milk-bank/milk-bank.model';
import { MilkBankRepository } from './milk-bank.repository';

const HOUR = 3_600_000;
const DAY = 86_400_000;

describe('MilkBankRepository (extractions, FIFO bottles & rollback)', () => {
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

    const thawed = await repo.thawExtraction(lot.id, t0 + DAY);
    expect(thawed.storageLocation).toBe('fridge');
    expect(thawed.thawedAt).toBe(t0 + DAY);

    const discarded = await repo.discardExtraction(lot.id, t0 + DAY + HOUR);
    expect(discarded.discardedAt).toBe(t0 + DAY + HOUR);

    await repo.deleteExtraction(lot.id);
    expect(await repo.listExtractions()).toHaveLength(0);
  });

  it('consumes multiple lots in strict FIFO order, blocks insufficient stock, and restores stock on edit/delete', async () => {
    const t0 = 1_700_000_000_000;
    const now = t0 + 2 * DAY;

    const oldLot = await repo.saveExtraction({
      startedAt: t0,
      endedAt: null,
      side: 'left',
      volumeMl: 50,
      storageLocation: 'fridge',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });
    const newerFreezerLot = await repo.saveExtraction({
      startedAt: t0 + DAY,
      endedAt: null,
      side: 'right',
      volumeMl: 70,
      storageLocation: 'freezer',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });
    // Thaw newerFreezerLot -> takes FIFO #1 priority over oldLot.
    await repo.thawExtraction(newerFreezerLot.id, now - HOUR);

    // Bottle 90 ml -> takes 70 ml from thawed newerFreezerLot + 20 ml from oldLot.
    const bottle = await repo.saveBottleFeeding(
      {
        fedAt: now,
        source: 'expressed_milk',
        volumeMl: 90,
        notes: 'Mamadera FIFO',
      },
      undefined,
      now,
    );

    const consumptions = await repo.listLotConsumptions();
    expect(consumptions).toHaveLength(2);
    expect(consumptions.find((c) => c.extractionId === newerFreezerLot.id)?.volumeMl).toBe(70);
    expect(consumptions.find((c) => c.extractionId === oldLot.id)?.volumeMl).toBe(20);

    // Cannot delete referenced extraction while bottle exists.
    await expect(repo.deleteExtraction(oldLot.id)).rejects.toThrow(/mamadera/i);

    // Formula feeding does NOT touch stock.
    const formulaBottle = await repo.saveBottleFeeding(
      {
        fedAt: now + HOUR,
        source: 'formula',
        volumeMl: 120,
        notes: null,
      },
      undefined,
      now + HOUR,
    );
    expect(await repo.listLotConsumptions()).toHaveLength(2);

    // Requesting > remaining 30 ml fails with rollback and does not alter bottle/consumptions.
    await expect(
      repo.saveBottleFeeding(
        { fedAt: now + 2 * HOUR, source: 'expressed_milk', volumeMl: 40, notes: null },
        undefined,
        now + 2 * HOUR,
      ),
    ).rejects.toThrow(/insuficiente/i);

    // Editing bottle to 40 ml releases oldLot completely and keeps only 40 ml from newerFreezerLot.
    await repo.saveBottleFeeding(
      {
        fedAt: now,
        source: 'expressed_milk',
        volumeMl: 40,
        notes: 'Editada',
      },
      bottle.id,
      now,
    );
    const updatedCons = await repo.listLotConsumptions();
    expect(updatedCons).toHaveLength(1);
    expect(updatedCons[0].extractionId).toBe(newerFreezerLot.id);
    expect(updatedCons[0].volumeMl).toBe(40);

    // Deleting bottle restores 100% of stock.
    await repo.deleteBottleFeeding(bottle.id);
    await repo.deleteBottleFeeding(formulaBottle.id);
    expect(await repo.listLotConsumptions()).toHaveLength(0);
  });
});
