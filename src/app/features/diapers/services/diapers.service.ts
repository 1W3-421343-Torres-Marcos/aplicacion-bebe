import { Injectable, computed, signal } from '@angular/core';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import {
  calculateBabyDayOfLife,
  calculateDiaperCounts,
  getNeonatalDiaperGuide,
} from '../../../domain/diapers/diapers.calculator';
import {
  DiaperChange,
  DiaperChangeInput,
  DiaperType,
} from '../../../domain/diapers/diapers.model';
import { DiapersRepository } from '../data/diapers.repository';

function startOfLocalDayMs(nowMs: number): number {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

@Injectable({ providedIn: 'root' })
export class DiapersService {
  private clock: () => number = () => Date.now();

  readonly changes = signal<readonly DiaperChange[]>([]);
  readonly nowMs = signal<number>(Date.now());
  readonly babyBirthAtMs = signal<number | null>(null);
  readonly manualGuideDay = signal<number>(1);
  readonly lastQuickCreatedId = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly todayChanges = computed(() => {
    const dayStart = startOfLocalDayMs(this.nowMs());
    return this.changes().filter((item) => item.changedAt >= dayStart);
  });

  readonly todayCounts = computed(() => calculateDiaperCounts(this.todayChanges()));

  readonly computedDayOfLife = computed(() =>
    calculateBabyDayOfLife(this.babyBirthAtMs(), this.nowMs()),
  );

  readonly activeGuideDay = computed(
    () => this.computedDayOfLife() ?? this.manualGuideDay(),
  );

  readonly activeGuide = computed(() =>
    getNeonatalDiaperGuide(this.activeGuideDay()),
  );

  readonly lastQuickCreatedChange = computed(() => {
    const id = this.lastQuickCreatedId();
    if (!id) {
      return null;
    }
    return this.changes().find((item) => item.id === id) ?? null;
  });

  constructor(
    private readonly repository: DiapersRepository,
    private readonly settingsRepository: AppSettingsRepository,
  ) {}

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
      const [loadedChanges, birthRaw] = await Promise.all([
        this.repository.listChanges(),
        this.settingsRepository.get('baby_birth_at'),
      ]);
      this.changes.set(loadedChanges);
      const parsedBirth = birthRaw !== null ? Number(birthRaw) : NaN;
      this.babyBirthAtMs.set(
        Number.isFinite(parsedBirth) && parsedBirth > 0 ? parsedBirth : null,
      );
      this.nowMs.set(this.clock());
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Error al cargar pañales.');
    }
  }

  async quickLog(type: DiaperType): Promise<void> {
    this.error.set(null);
    try {
      const created = await this.repository.quickCreate(type, this.clock());
      this.lastQuickCreatedId.set(created.id);
      await this.refresh();
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo registrar el pañal.');
    }
  }

  async saveChange(input: DiaperChangeInput, existingId?: string): Promise<void> {
    this.error.set(null);
    await this.repository.save(input, existingId);
    if (existingId && this.lastQuickCreatedId() === existingId) {
      this.lastQuickCreatedId.set(null);
    }
    await this.refresh();
  }

  async removeChange(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.delete(id);
      if (this.lastQuickCreatedId() === id) {
        this.lastQuickCreatedId.set(null);
      }
      await this.refresh();
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo eliminar el pañal.');
    }
  }

  setManualGuideDay(day: number): void {
    this.manualGuideDay.set(Math.max(1, Math.min(6, Math.floor(day))));
  }

  async setBabyBirthDate(birthAtMs: number | null): Promise<void> {
    this.error.set(null);
    if (birthAtMs === null) {
      await this.settingsRepository.delete('baby_birth_at');
    } else {
      await this.settingsRepository.set('baby_birth_at', String(Math.floor(birthAtMs)), this.clock());
    }
    await this.refresh();
  }
}
