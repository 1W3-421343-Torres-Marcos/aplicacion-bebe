export type ExtractionSide = 'left' | 'right' | 'both';

export type MilkStorageLocation = 'immediate' | 'fridge' | 'freezer';

export type BottleSource = 'expressed_milk' | 'formula';

export interface MilkExpiryConfig {
  readonly ambientHours: number;
  readonly fridgeDays: number;
  readonly freezerDays: number;
  readonly thawedHours: number;
}

export const DEFAULT_MILK_EXPIRY_CONFIG: MilkExpiryConfig = {
  ambientHours: 4,
  fridgeDays: 4,
  freezerDays: 180,
  thawedHours: 24,
};

export interface MilkExtraction {
  readonly id: string;
  readonly startedAt: number;
  readonly endedAt: number | null;
  readonly side: ExtractionSide;
  readonly volumeMl: number;
  readonly storageLocation: MilkStorageLocation;
  readonly thawedAt: number | null;
  readonly discardedAt: number | null;
  readonly notes: string | null;
}

export interface MilkExtractionInput {
  readonly startedAt: number;
  readonly endedAt: number | null;
  readonly side: ExtractionSide;
  readonly volumeMl: number;
  readonly storageLocation: MilkStorageLocation;
  readonly thawedAt: number | null;
  readonly discardedAt: number | null;
  readonly notes: string | null;
}

export interface BottleFeeding {
  readonly id: string;
  readonly fedAt: number;
  readonly source: BottleSource;
  readonly volumeMl: number;
  readonly notes: string | null;
}

export interface BottleFeedingInput {
  readonly fedAt: number;
  readonly source: BottleSource;
  readonly volumeMl: number;
  readonly notes: string | null;
}

export interface MilkLotConsumption {
  readonly id: string;
  readonly bottleFeedingId: string;
  readonly extractionId: string;
  readonly volumeMl: number;
}

export type MilkLotStatus =
  | 'available'
  | 'expiring_soon'
  | 'expired'
  | 'consumed'
  | 'discarded'
  | 'immediate_use';

export interface EvaluatedMilkLot {
  readonly extraction: MilkExtraction;
  readonly consumedMl: number;
  readonly remainingMl: number;
  readonly expiresAtMs: number;
  readonly timeUntilExpiryMs: number;
  readonly status: MilkLotStatus;
  readonly isSelectableForFifo: boolean;
}

export interface MilkBankInventorySummary {
  readonly totalAvailableMl: number;
  readonly fridgeAvailableMl: number;
  readonly freezerAvailableMl: number;
  readonly thawedAvailableMl: number;
  readonly expiringSoonCount: number;
  readonly expiredWithStockCount: number;
  readonly nextLotToUse: EvaluatedMilkLot | null;
  readonly activeLots: readonly EvaluatedMilkLot[];
}

export interface FifoAllocationSlice {
  readonly extractionId: string;
  readonly volumeMl: number;
}

export type FifoAllocationResult =
  | {
      readonly ok: true;
      readonly allocations: readonly FifoAllocationSlice[];
      readonly totalAllocatedMl: number;
    }
  | {
      readonly ok: false;
      readonly availableMl: number;
      readonly missingMl: number;
      readonly error: string;
    };

export type MilkValidationResult<T> =
  | { readonly valid: true; readonly normalized: T }
  | { readonly valid: false; readonly error: string };
