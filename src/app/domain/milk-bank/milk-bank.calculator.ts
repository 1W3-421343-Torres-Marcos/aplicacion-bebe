import {
  BottleFeedingInput,
  BottleSource,
  DEFAULT_MILK_EXPIRY_CONFIG,
  EvaluatedMilkLot,
  ExtractionSide,
  FifoAllocationResult,
  FifoAllocationSlice,
  MilkBankInventorySummary,
  MilkExpiryConfig,
  MilkExtraction,
  MilkExtractionInput,
  MilkLotConsumption,
  MilkLotStatus,
  MilkStorageLocation,
  MilkValidationResult,
} from './milk-bank.model';

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const EXPIRING_SOON_THRESHOLD_MS = 12 * HOUR_MS;
const MAX_NOTES_LENGTH = 300;

const VALID_SIDES: readonly ExtractionSide[] = ['left', 'right', 'both'];
const VALID_LOCATIONS: readonly MilkStorageLocation[] = [
  'immediate',
  'fridge',
  'freezer',
];
const VALID_SOURCES: readonly BottleSource[] = ['expressed_milk', 'formula'];

export function sanitizeExpiryConfig(
  partial: Partial<MilkExpiryConfig>,
): MilkExpiryConfig {
  const positiveOrDefault = (val: unknown, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) && val > 0
      ? Math.floor(val)
      : fallback;

  return {
    ambientHours: positiveOrDefault(
      partial.ambientHours,
      DEFAULT_MILK_EXPIRY_CONFIG.ambientHours,
    ),
    fridgeDays: positiveOrDefault(
      partial.fridgeDays,
      DEFAULT_MILK_EXPIRY_CONFIG.fridgeDays,
    ),
    freezerDays: positiveOrDefault(
      partial.freezerDays,
      DEFAULT_MILK_EXPIRY_CONFIG.freezerDays,
    ),
    thawedHours: positiveOrDefault(
      partial.thawedHours,
      DEFAULT_MILK_EXPIRY_CONFIG.thawedHours,
    ),
  };
}

export function calculateLotExpiresAtMs(
  extraction: Pick<MilkExtraction, 'startedAt' | 'storageLocation' | 'thawedAt'>,
  config: MilkExpiryConfig = DEFAULT_MILK_EXPIRY_CONFIG,
): number {
  const safeConfig = sanitizeExpiryConfig(config);

  if (extraction.storageLocation === 'immediate') {
    return extraction.startedAt + safeConfig.ambientHours * HOUR_MS;
  }

  const freezerDeadline = extraction.startedAt + safeConfig.freezerDays * DAY_MS;
  if (extraction.thawedAt !== null) {
    const thawedDeadline = extraction.thawedAt + safeConfig.thawedHours * HOUR_MS;
    return Math.min(freezerDeadline, thawedDeadline);
  }

  if (extraction.storageLocation === 'fridge') {
    return extraction.startedAt + safeConfig.fridgeDays * DAY_MS;
  }

  return freezerDeadline;
}

export function evaluateMilkLots(
  extractions: readonly MilkExtraction[],
  consumptions: readonly MilkLotConsumption[],
  nowMs: number,
  config: MilkExpiryConfig = DEFAULT_MILK_EXPIRY_CONFIG,
): EvaluatedMilkLot[] {
  const consumedByExtraction = new Map<string, number>();
  for (const item of consumptions) {
    const prev = consumedByExtraction.get(item.extractionId) ?? 0;
    consumedByExtraction.set(item.extractionId, prev + item.volumeMl);
  }

  return extractions.map((extraction) => {
    const consumedMl = consumedByExtraction.get(extraction.id) ?? 0;
    const remainingMl = Math.max(0, extraction.volumeMl - consumedMl);
    const expiresAtMs = calculateLotExpiresAtMs(extraction, config);
    const timeUntilExpiryMs = expiresAtMs - nowMs;

    let status: MilkLotStatus;
    if (extraction.discardedAt !== null) {
      status = 'discarded';
    } else if (remainingMl === 0) {
      status = 'consumed';
    } else if (extraction.storageLocation === 'immediate') {
      status = nowMs >= expiresAtMs ? 'expired' : 'immediate_use';
    } else if (nowMs >= expiresAtMs) {
      status = 'expired';
    } else if (timeUntilExpiryMs <= EXPIRING_SOON_THRESHOLD_MS) {
      status = 'expiring_soon';
    } else {
      status = 'available';
    }

    const isSelectableForFifo =
      (extraction.storageLocation === 'fridge' ||
        extraction.storageLocation === 'freezer') &&
      extraction.discardedAt === null &&
      remainingMl > 0 &&
      nowMs < expiresAtMs;

    return {
      extraction,
      consumedMl,
      remainingMl,
      expiresAtMs,
      timeUntilExpiryMs,
      status,
      isSelectableForFifo,
    };
  });
}

/**
 * Strict FIFO comparator:
 * 1) Thawed lots first, ordered by thawedAt ASC (shortest remaining shelf life).
 * 2) Remaining lots ordered by startedAt ASC (oldest extraction first).
 */
export function sortLotsForFifo(
  lots: readonly EvaluatedMilkLot[],
): EvaluatedMilkLot[] {
  return [...lots].sort((a, b) => {
    const aThawed = a.extraction.thawedAt !== null;
    const bThawed = b.extraction.thawedAt !== null;
    if (aThawed !== bThawed) {
      return aThawed ? -1 : 1;
    }
    if (
      a.extraction.thawedAt !== null &&
      b.extraction.thawedAt !== null &&
      a.extraction.thawedAt !== b.extraction.thawedAt
    ) {
      return a.extraction.thawedAt - b.extraction.thawedAt;
    }
    if (a.extraction.startedAt !== b.extraction.startedAt) {
      return a.extraction.startedAt - b.extraction.startedAt;
    }
    return a.extraction.id.localeCompare(b.extraction.id);
  });
}

export function allocateMilkFifo(
  requestedVolumeMl: number,
  evaluatedLots: readonly EvaluatedMilkLot[],
): FifoAllocationResult {
  if (!Number.isInteger(requestedVolumeMl) || requestedVolumeMl <= 0) {
    return {
      ok: false,
      availableMl: 0,
      missingMl: 0,
      error: 'El volumen solicitado debe ser un número entero mayor a 0 ml.',
    };
  }

  const eligible = sortLotsForFifo(
    evaluatedLots.filter((lot) => lot.isSelectableForFifo),
  );
  const availableMl = eligible.reduce((sum, lot) => sum + lot.remainingMl, 0);

  if (availableMl < requestedVolumeMl) {
    return {
      ok: false,
      availableMl,
      missingMl: requestedVolumeMl - availableMl,
      error: `Stock vigente insuficiente en el banco (${availableMl} ml disponibles, faltan ${requestedVolumeMl - availableMl} ml).`,
    };
  }

  let remainingToAllocate = requestedVolumeMl;
  const allocations: FifoAllocationSlice[] = [];

  for (const lot of eligible) {
    if (remainingToAllocate <= 0) {
      break;
    }
    const takeMl = Math.min(lot.remainingMl, remainingToAllocate);
    if (takeMl > 0) {
      allocations.push({
        extractionId: lot.extraction.id,
        volumeMl: takeMl,
      });
      remainingToAllocate -= takeMl;
    }
  }

  return {
    ok: true,
    allocations,
    totalAllocatedMl: requestedVolumeMl,
  };
}

export function buildInventorySummary(
  evaluatedLots: readonly EvaluatedMilkLot[],
): MilkBankInventorySummary {
  const selectable = sortLotsForFifo(
    evaluatedLots.filter((lot) => lot.isSelectableForFifo),
  );
  const expiredWithStock = evaluatedLots.filter(
    (lot) =>
      (lot.extraction.storageLocation === 'fridge' ||
        lot.extraction.storageLocation === 'freezer') &&
      lot.extraction.discardedAt === null &&
      lot.remainingMl > 0 &&
      lot.status === 'expired',
  );

  let fridgeAvailableMl = 0;
  let freezerAvailableMl = 0;
  let thawedAvailableMl = 0;
  let expiringSoonCount = 0;

  for (const lot of selectable) {
    if (lot.extraction.thawedAt !== null) {
      thawedAvailableMl += lot.remainingMl;
    } else if (lot.extraction.storageLocation === 'fridge') {
      fridgeAvailableMl += lot.remainingMl;
    } else if (lot.extraction.storageLocation === 'freezer') {
      freezerAvailableMl += lot.remainingMl;
    }

    if (lot.status === 'expiring_soon') {
      expiringSoonCount += 1;
    }
  }

  return {
    totalAvailableMl: fridgeAvailableMl + freezerAvailableMl + thawedAvailableMl,
    fridgeAvailableMl,
    freezerAvailableMl,
    thawedAvailableMl,
    expiringSoonCount,
    expiredWithStockCount: expiredWithStock.length,
    nextLotToUse: selectable[0] ?? null,
    activeLots: [...selectable, ...expiredWithStock],
  };
}

export function validateMilkExtractionInput(
  input: MilkExtractionInput,
): MilkValidationResult<MilkExtractionInput> {
  if (!Number.isFinite(input.startedAt) || input.startedAt <= 0) {
    return { valid: false, error: 'La fecha y hora de extracción no son válidas.' };
  }
  if (
    input.endedAt !== null &&
    (!Number.isFinite(input.endedAt) || input.endedAt < input.startedAt)
  ) {
    return {
      valid: false,
      error: 'La hora de fin no puede ser anterior al inicio.',
    };
  }
  if (!VALID_SIDES.includes(input.side)) {
    return { valid: false, error: 'El lado de extracción no es válido.' };
  }
  if (!Number.isInteger(input.volumeMl) || input.volumeMl <= 0) {
    return { valid: false, error: 'El volumen debe ser un entero mayor a 0 ml.' };
  }
  if (!VALID_LOCATIONS.includes(input.storageLocation)) {
    return { valid: false, error: 'El destino de guardado no es válido.' };
  }
  if (
    input.thawedAt !== null &&
    (!Number.isFinite(input.thawedAt) || input.thawedAt <= 0)
  ) {
    return { valid: false, error: 'La fecha de descongelado no es válida.' };
  }
  if (
    input.discardedAt !== null &&
    (!Number.isFinite(input.discardedAt) || input.discardedAt <= 0)
  ) {
    return { valid: false, error: 'La fecha de descarte no es válida.' };
  }

  const trimmedNotes = input.notes !== null ? input.notes.trim() : '';
  if (trimmedNotes.length > MAX_NOTES_LENGTH) {
    return {
      valid: false,
      error: `La nota no puede superar los ${MAX_NOTES_LENGTH} caracteres.`,
    };
  }

  return {
    valid: true,
    normalized: {
      startedAt: Math.floor(input.startedAt),
      endedAt: input.endedAt === null ? null : Math.floor(input.endedAt),
      side: input.side,
      volumeMl: input.volumeMl,
      storageLocation: input.storageLocation,
      thawedAt: input.thawedAt === null ? null : Math.floor(input.thawedAt),
      discardedAt: input.discardedAt === null ? null : Math.floor(input.discardedAt),
      notes: trimmedNotes.length > 0 ? trimmedNotes : null,
    },
  };
}

export function validateBottleFeedingInput(
  input: BottleFeedingInput,
): MilkValidationResult<BottleFeedingInput> {
  if (!Number.isFinite(input.fedAt) || input.fedAt <= 0) {
    return { valid: false, error: 'La fecha y hora de la mamadera no son válidas.' };
  }
  if (!VALID_SOURCES.includes(input.source)) {
    return { valid: false, error: 'El contenido de la mamadera no es válido.' };
  }
  if (!Number.isInteger(input.volumeMl) || input.volumeMl <= 0) {
    return { valid: false, error: 'El volumen debe ser un entero mayor a 0 ml.' };
  }

  const trimmedNotes = input.notes !== null ? input.notes.trim() : '';
  if (trimmedNotes.length > MAX_NOTES_LENGTH) {
    return {
      valid: false,
      error: `La nota no puede superar los ${MAX_NOTES_LENGTH} caracteres.`,
    };
  }

  return {
    valid: true,
    normalized: {
      fedAt: Math.floor(input.fedAt),
      source: input.source,
      volumeMl: input.volumeMl,
      notes: trimmedNotes.length > 0 ? trimmedNotes : null,
    },
  };
}
