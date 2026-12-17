import { describe, expect, it } from 'vitest';
import {
  allocateMilkFifo,
  buildInventorySummary,
  calculateLotExpiresAtMs,
  evaluateMilkLots,
  validateBottleFeedingInput,
  validateMilkExtractionInput,
} from './milk-bank.calculator';
import {
  formatBottleSourceEs,
  formatExpiryRemainingEs,
  formatStorageLocationEs,
} from './milk-bank.formatter';
import {
  DEFAULT_MILK_EXPIRY_CONFIG,
  MilkExtraction,
  MilkLotConsumption,
} from './milk-bank.model';

const HOUR = 3_600_000;
const DAY = 86_400_000;

function makeExtraction(
  partial: Partial<MilkExtraction> & Pick<MilkExtraction, 'id' | 'startedAt' | 'volumeMl'>,
): MilkExtraction {
  return {
    endedAt: null,
    side: 'both',
    storageLocation: 'fridge',
    thawedAt: null,
    discardedAt: null,
    notes: null,
    ...partial,
  };
}

describe('milk-bank.calculator', () => {
  it('calculates orientative expirations for ambient, fridge, freezer, and thawed cap (MIN freezer vs thawed+24h)', () => {
    const t0 = 1_700_000_000_000;

    expect(
      calculateLotExpiresAtMs(
        makeExtraction({ id: 'a', startedAt: t0, volumeMl: 50, storageLocation: 'immediate' }),
      ),
    ).toBe(t0 + 4 * HOUR);

    expect(
      calculateLotExpiresAtMs(
        makeExtraction({ id: 'b', startedAt: t0, volumeMl: 50, storageLocation: 'fridge' }),
      ),
    ).toBe(t0 + 4 * DAY);

    expect(
      calculateLotExpiresAtMs(
        makeExtraction({ id: 'c', startedAt: t0, volumeMl: 50, storageLocation: 'freezer' }),
      ),
    ).toBe(t0 + 180 * DAY);

    // Thawed at day 10 -> expires at day 10 + 24h (before day 180).
    const thawedDay10 = t0 + 10 * DAY;
    expect(
      calculateLotExpiresAtMs(
        makeExtraction({
          id: 'd',
          startedAt: t0,
          volumeMl: 50,
          storageLocation: 'fridge',
          thawedAt: thawedDay10,
        }),
      ),
    ).toBe(thawedDay10 + 24 * HOUR);

    // Thawed 2h before day 180 freezer limit -> capped at freezer limit.
    const thawedNearEnd = t0 + 180 * DAY - 2 * HOUR;
    expect(
      calculateLotExpiresAtMs(
        makeExtraction({
          id: 'e',
          startedAt: t0,
          volumeMl: 50,
          storageLocation: 'fridge',
          thawedAt: thawedNearEnd,
        }),
      ),
    ).toBe(t0 + 180 * DAY);
  });

  it('allocates multi-lot FIFO prioritizing thawed lots first, then oldest startedAt, excluding expired/discarded/immediate', () => {
    const base = 1_700_000_000_000;
    const now = base + 5 * DAY;

    const extractions: MilkExtraction[] = [
      // Expired fridge lot (extracted day 0, 4-day limit passed on day 5) -> must be excluded.
      makeExtraction({ id: 'expired-fridge', startedAt: base, volumeMl: 100, storageLocation: 'fridge' }),
      // Discarded freezer lot -> excluded.
      makeExtraction({
        id: 'discarded',
        startedAt: base + DAY,
        volumeMl: 100,
        storageLocation: 'freezer',
        discardedAt: base + 2 * DAY,
      }),
      // Immediate lot -> excluded from FIFO bank inventory.
      makeExtraction({ id: 'immediate', startedAt: now - HOUR, volumeMl: 80, storageLocation: 'immediate' }),
      // Oldest valid freezer lot (day 2, 60 ml).
      makeExtraction({ id: 'freezer-old', startedAt: base + 2 * DAY, volumeMl: 60, storageLocation: 'freezer' }),
      // Newer fridge lot (day 4, 80 ml).
      makeExtraction({ id: 'fridge-new', startedAt: base + 4 * DAY, volumeMl: 80, storageLocation: 'fridge' }),
      // Thawed lot (extracted day 3, thawed 2h ago, 40 ml) -> MUST go #1 before freezer-old!
      makeExtraction({
        id: 'thawed-first',
        startedAt: base + 3 * DAY,
        volumeMl: 40,
        storageLocation: 'fridge',
        thawedAt: now - 2 * HOUR,
      }),
    ];

    const consumptions: MilkLotConsumption[] = [
      // freezer-old already has 10 ml consumed -> 50 ml remaining.
      { id: 'c1', bottleFeedingId: 'b0', extractionId: 'freezer-old', volumeMl: 10 },
    ];

    const evaluated = evaluateMilkLots(extractions, consumptions, now, DEFAULT_MILK_EXPIRY_CONFIG);
    const summary = buildInventorySummary(evaluated);

    expect(summary.totalAvailableMl).toBe(40 + 50 + 80);
    expect(summary.thawedAvailableMl).toBe(40);
    expect(summary.freezerAvailableMl).toBe(50);
    expect(summary.fridgeAvailableMl).toBe(80);
    expect(summary.expiredWithStockCount).toBe(1);
    expect(summary.nextLotToUse?.extraction.id).toBe('thawed-first');

    // Request 100 ml -> takes 40 from thawed-first, 50 from freezer-old, 10 from fridge-new.
    const allocation = allocateMilkFifo(100, evaluated);
    expect(allocation).toEqual({
      ok: true,
      totalAllocatedMl: 100,
      allocations: [
        { extractionId: 'thawed-first', volumeMl: 40 },
        { extractionId: 'freezer-old', volumeMl: 50 },
        { extractionId: 'fridge-new', volumeMl: 10 },
      ],
    });

    // Requesting more than 170 ml fails cleanly with missingMl.
    const insufficient = allocateMilkFifo(200, evaluated);
    expect(insufficient.ok).toBe(false);
    if (!insufficient.ok) {
      expect(insufficient.availableMl).toBe(170);
      expect(insufficient.missingMl).toBe(30);
    }

    // Deleting b0 consumption restores 10 ml to freezer-old immediately.
    const restoredEval = evaluateMilkLots(extractions, [], now, DEFAULT_MILK_EXPIRY_CONFIG);
    expect(buildInventorySummary(restoredEval).totalAvailableMl).toBe(180);
  });

  it('validates extraction and bottle feeding inputs', () => {
    expect(
      validateMilkExtractionInput({
        startedAt: 1000,
        endedAt: 500,
        side: 'left',
        volumeMl: 50,
        storageLocation: 'fridge',
        thawedAt: null,
        discardedAt: null,
        notes: null,
      }).valid,
    ).toBe(false);

    expect(
      validateBottleFeedingInput({
        fedAt: 1000,
        source: 'formula',
        volumeMl: 0,
        notes: null,
      }).valid,
    ).toBe(false);

    expect(
      validateBottleFeedingInput({
        fedAt: 1000,
        source: 'formula',
        volumeMl: 90,
        notes: '  Tomó bien  ',
      }),
    ).toEqual({
      valid: true,
      normalized: {
        fedAt: 1000,
        source: 'formula',
        volumeMl: 90,
        notes: 'Tomó bien',
      },
    });
  });
});

describe('milk-bank.formatter', () => {
  it('formats locations, sources, and remaining expiry labels in Spanish', () => {
    expect(formatStorageLocationEs('fridge', null)).toBe('Heladera');
    expect(formatStorageLocationEs('fridge', 1000)).toBe('Descongelada (heladera)');
    expect(formatBottleSourceEs('expressed_milk')).toBe('Leche materna (banco)');
    expect(formatExpiryRemainingEs(0)).toContain('Vencimiento');
    expect(formatExpiryRemainingEs(5 * HOUR)).toBe('Vence en ~5 h');
    expect(formatExpiryRemainingEs(3 * DAY)).toBe('Vence en ~3 d');
  });
});
