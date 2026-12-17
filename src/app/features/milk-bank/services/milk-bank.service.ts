import { Injectable, computed, signal } from '@angular/core';
import {
  allocateMilkFifo,
  buildInventorySummary,
  evaluateMilkLots,
} from '../../../domain/milk-bank/milk-bank.calculator';
import {
  BottleFeeding,
  BottleFeedingInput,
  DEFAULT_MILK_EXPIRY_CONFIG,
  FifoAllocationResult,
  MilkExpiryConfig,
  MilkExtraction,
  MilkExtractionInput,
  MilkLotConsumption,
} from '../../../domain/milk-bank/milk-bank.model';
import { MilkBankRepository } from '../data/milk-bank.repository';

function startOfLocalDayMs(nowMs: number): number {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

@Injectable({ providedIn: 'root' })
export class MilkBankService {
  private clock: () => number = () => Date.now();

  readonly extractions = signal<readonly MilkExtraction[]>([]);
  readonly bottleFeedings = signal<readonly BottleFeeding[]>([]);
  readonly consumptions = signal<readonly MilkLotConsumption[]>([]);
  readonly expiryConfig = signal<MilkExpiryConfig>(DEFAULT_MILK_EXPIRY_CONFIG);
  readonly nowMs = signal<number>(Date.now());
  readonly error = signal<string | null>(null);

  readonly evaluatedLots = computed(() =>
    evaluateMilkLots(
      this.extractions(),
      this.consumptions(),
      this.nowMs(),
      this.expiryConfig(),
    ),
  );

  readonly inventorySummary = computed(() =>
    buildInventorySummary(this.evaluatedLots()),
  );

  readonly todayExtractedMl = computed(() => {
    const start = startOfLocalDayMs(this.nowMs());
    return this.extractions()
      .filter((item) => item.startedAt >= start)
      .reduce((sum, item) => sum + item.volumeMl, 0);
  });

  readonly todayBottleExpressedMl = computed(() => {
    const start = startOfLocalDayMs(this.nowMs());
    return this.bottleFeedings()
      .filter((item) => item.fedAt >= start && item.source === 'expressed_milk')
      .reduce((sum, item) => sum + item.volumeMl, 0);
  });

  readonly todayBottleFormulaMl = computed(() => {
    const start = startOfLocalDayMs(this.nowMs());
    return this.bottleFeedings()
      .filter((item) => item.fedAt >= start && item.source === 'formula')
      .reduce((sum, item) => sum + item.volumeMl, 0);
  });

  constructor(private readonly repository: MilkBankRepository) {}

  setClock(clock: () => number): void {
    this.clock = clock;
    this.nowMs.set(clock());
  }

  async initialize(): Promise<void> {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    try {
      const [extractions, bottleFeedings, consumptions, expiryConfig] =
        await Promise.all([
          this.repository.listExtractions(),
          this.repository.listBottleFeedings(),
          this.repository.listLotConsumptions(),
          this.repository.getExpiryConfig(),
        ]);
      this.extractions.set(extractions);
      this.bottleFeedings.set(bottleFeedings);
      this.consumptions.set(consumptions);
      this.expiryConfig.set(expiryConfig);
      this.nowMs.set(this.clock());
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Error al cargar el banco de leche.',
      );
    }
  }

  async saveExtraction(
    input: MilkExtractionInput,
    existingId?: string,
  ): Promise<void> {
    this.error.set(null);
    await this.repository.saveExtraction(input, existingId);
    await this.refresh();
  }

  async thawLot(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.thawExtraction(id, this.clock());
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo descongelar el lote.',
      );
    }
  }

  async discardLot(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.discardExtraction(id, this.clock());
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo descartar el lote.',
      );
    }
  }

  async removeExtraction(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.deleteExtraction(id);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo eliminar la extracción.',
      );
    }
  }

  async updateExpiryConfig(config: MilkExpiryConfig): Promise<void> {
    this.error.set(null);
    await this.repository.saveExpiryConfig(config, this.clock());
    await this.refresh();
  }

  previewFifoAllocation(
    volumeMl: number,
    excludeBottleId?: string,
  ): FifoAllocationResult {
    const filteredConsumptions = excludeBottleId
      ? this.consumptions().filter((c) => c.bottleFeedingId !== excludeBottleId)
      : this.consumptions();
    const evaluated = evaluateMilkLots(
      this.extractions(),
      filteredConsumptions,
      this.clock(),
      this.expiryConfig(),
    );
    return allocateMilkFifo(volumeMl, evaluated);
  }

  async saveBottleFeeding(
    input: BottleFeedingInput,
    existingId?: string,
  ): Promise<void> {
    this.error.set(null);
    await this.repository.saveBottleFeeding(input, existingId, this.clock());
    await this.refresh();
  }

  async removeBottleFeeding(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.deleteBottleFeeding(id);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo eliminar la mamadera.',
      );
    }
  }
}
