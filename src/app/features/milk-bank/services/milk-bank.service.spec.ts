import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { MilkBankRepository } from '../data/milk-bank.repository';
import { MilkBankService } from './milk-bank.service';

describe('MilkBankService (inventory & bottle feedings)', () => {
  let db: SqlJsTestAdapter;
  let service: MilkBankService;
  let now: number;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    now = new Date(2026, 11, 16, 12, 0, 0).getTime();
    service = new MilkBankService(
      new MilkBankRepository(db, new AppSettingsRepository(db)),
    );
    service.setClock(() => now);
    await service.initialize();
  });

  afterEach(async () => {
    await db.close();
  });

  it('tracks inventory summary, FIFO bottles, formula separation, and stock restoration', async () => {
    await service.saveExtraction({
      startedAt: now - 7_200_000,
      endedAt: null,
      side: 'left',
      volumeMl: 80,
      storageLocation: 'freezer',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });
    await service.saveExtraction({
      startedAt: now - 3_600_000,
      endedAt: null,
      side: 'right',
      volumeMl: 50,
      storageLocation: 'fridge',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });

    expect(service.todayExtractedMl()).toBe(130);
    expect(service.inventorySummary().totalAvailableMl).toBe(130);

    const freezerLotId = service.extractions()[1].id;
    await service.thawLot(freezerLotId);
    expect(service.inventorySummary().thawedAvailableMl).toBe(80);
    expect(service.inventorySummary().nextLotToUse?.extraction.id).toBe(freezerLotId);

    const preview = service.previewFifoAllocation(100);
    expect(preview.ok).toBe(true);

    await service.saveBottleFeeding({
      fedAt: now,
      source: 'expressed_milk',
      volumeMl: 100,
      notes: null,
    });
    expect(service.todayBottleExpressedMl()).toBe(100);
    expect(service.inventorySummary().totalAvailableMl).toBe(30);

    await service.saveBottleFeeding({
      fedAt: now + 1000,
      source: 'formula',
      volumeMl: 60,
      notes: null,
    });
    expect(service.todayBottleFormulaMl()).toBe(60);
    expect(service.inventorySummary().totalAvailableMl).toBe(30);

    const expressedBottleId = service.bottleFeedings()[1].id;
    await service.removeBottleFeeding(expressedBottleId);
    expect(service.inventorySummary().totalAvailableMl).toBe(130);
  });
});
