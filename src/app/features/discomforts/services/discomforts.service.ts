import { Injectable, computed, signal } from '@angular/core';
import {
  filterDiscomfortsByRange,
  groupDiscomforts,
} from '../../../domain/discomforts/discomforts.calculator';
import {
  MaternalDiscomfort,
  MaternalDiscomfortInput,
} from '../../../domain/discomforts/discomforts.model';
import { DiscomfortsRepository } from '../data/discomforts.repository';

function startOfLocalDayMs(nowMs: number): number {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

@Injectable({ providedIn: 'root' })
export class DiscomfortsService {
  private clock: () => number = () => Date.now();

  readonly records = signal<readonly MaternalDiscomfort[]>([]);
  readonly nowMs = signal<number>(Date.now());
  readonly error = signal<string | null>(null);

  readonly todayRecords = computed(() => {
    const start = startOfLocalDayMs(this.nowMs());
    return filterDiscomfortsByRange(this.records(), start, Number.MAX_SAFE_INTEGER);
  });

  readonly groupedToday = computed(() => groupDiscomforts(this.todayRecords()));
  readonly groupedAll = computed(() => groupDiscomforts(this.records()));

  constructor(private readonly repository: DiscomfortsRepository) {}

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
      const loaded = await this.repository.listAll();
      this.records.set(loaded);
      this.nowMs.set(this.clock());
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Error al cargar molestias maternas.',
      );
    }
  }

  async saveRecord(input: MaternalDiscomfortInput, existingId?: string): Promise<void> {
    this.error.set(null);
    await this.repository.save(input, existingId);
    await this.refresh();
  }

  async removeRecord(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.delete(id);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo eliminar la molestia.',
      );
    }
  }
}
