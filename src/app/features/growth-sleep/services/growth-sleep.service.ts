import { Injectable, OnDestroy, computed, signal } from '@angular/core';
import {
  calculateActiveSleepMetrics,
  evaluateWeightRecords,
  resolveSleepSummary,
  summarizePediatricVisits,
} from '../../../domain/growth-sleep/growth-sleep.calculator';
import {
  PediatricVisit,
  PediatricVisitInput,
  QuickLogCategory,
  QuickLogInput,
  QuickLogRecord,
  SleepSession,
  SleepSessionInput,
  WeightRecord,
  WeightRecordInput,
} from '../../../domain/growth-sleep/growth-sleep.model';
import { GrowthSleepRepository } from '../data/growth-sleep.repository';

function startOfLocalDayMs(nowMs: number): number {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

@Injectable({ providedIn: 'root' })
export class GrowthSleepService implements OnDestroy {
  private clock: () => number = () => Date.now();
  private tickHandle: ReturnType<typeof setInterval> | null = null;
  private listenersAttached = false;
  private readonly handleForegroundSync = (): void => {
    this.syncClock();
  };

  readonly weightRecords = signal<readonly WeightRecord[]>([]);
  readonly pediatricVisits = signal<readonly PediatricVisit[]>([]);
  readonly sleepSessions = signal<readonly SleepSession[]>([]);
  readonly quickLogs = signal<readonly QuickLogRecord[]>([]);
  readonly nowMs = signal<number>(Date.now());
  readonly error = signal<string | null>(null);

  readonly weightSummary = computed(() =>
    evaluateWeightRecords(this.weightRecords()),
  );

  readonly pediatricSummary = computed(() =>
    summarizePediatricVisits(this.pediatricVisits(), this.nowMs()),
  );

  readonly sleepSummary = computed(() =>
    resolveSleepSummary(this.sleepSessions(), this.nowMs()),
  );

  readonly activeSleepSession = computed(
    () => this.sleepSummary().activeSession,
  );

  readonly activeSleepMetrics = computed(() => {
    const active = this.activeSleepSession();
    return active ? calculateActiveSleepMetrics(active, this.nowMs()) : null;
  });

  readonly todayQuickLogs = computed(() => {
    const start = startOfLocalDayMs(this.nowMs());
    return this.quickLogs().filter((item) => item.loggedAt >= start);
  });

  constructor(private readonly repository: GrowthSleepRepository) {}

  setClock(clock: () => number): void {
    this.clock = clock;
    this.nowMs.set(clock());
  }

  async initialize(): Promise<void> {
    this.attachLifecycleListeners();
    await this.refresh();
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    try {
      const [weights, visits, sleeps, logs] = await Promise.all([
        this.repository.listWeightRecords(),
        this.repository.listPediatricVisits(),
        this.repository.listSleepSessions(),
        this.repository.listQuickLogs(),
      ]);
      this.weightRecords.set(weights);
      this.pediatricVisits.set(visits);
      this.sleepSessions.set(sleeps);
      this.quickLogs.set(logs);
      this.syncClock();
      this.rescheduleTicker();
    } catch (err) {
      this.error.set(
        err instanceof Error
          ? err.message
          : 'Error al cargar registros de crecimiento y sueño.',
      );
    }
  }

  async saveWeightRecord(
    input: WeightRecordInput,
    existingId?: string,
  ): Promise<void> {
    this.error.set(null);
    await this.repository.saveWeightRecord(input, existingId);
    await this.refresh();
  }

  async removeWeightRecord(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.deleteWeightRecord(id);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo eliminar el pesaje.',
      );
    }
  }

  async savePediatricVisit(
    input: PediatricVisitInput,
    existingId?: string,
  ): Promise<void> {
    this.error.set(null);
    await this.repository.savePediatricVisit(input, existingId);
    await this.refresh();
  }

  async removePediatricVisit(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.deletePediatricVisit(id);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo eliminar la consulta.',
      );
    }
  }

  async startLiveSleep(notes: string | null = null): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.startLiveSleep(this.clock(), notes);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo iniciar el sueño.',
      );
    }
  }

  async stopLiveSleep(notes?: string | null): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.stopLiveSleep(this.clock(), notes);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo finalizar el sueño.',
      );
    }
  }

  async saveManualSleep(
    input: SleepSessionInput,
    existingId?: string,
  ): Promise<void> {
    this.error.set(null);
    await this.repository.saveManualSleepSession(input, existingId);
    await this.refresh();
  }

  async removeSleepSession(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.deleteSleepSession(id);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo eliminar el registro de sueño.',
      );
    }
  }

  async quickLogPreset(
    category: QuickLogCategory,
    label: string,
    notes: string | null = null,
  ): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.saveQuickLog({
        loggedAt: this.clock(),
        category,
        label,
        notes,
      });
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo guardar la nota rápida.',
      );
    }
  }

  async saveQuickLog(input: QuickLogInput, existingId?: string): Promise<void> {
    this.error.set(null);
    await this.repository.saveQuickLog(input, existingId);
    await this.refresh();
  }

  async removeQuickLog(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.deleteQuickLog(id);
      await this.refresh();
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo eliminar la nota rápida.',
      );
    }
  }

  syncClock(): void {
    this.nowMs.set(this.clock());
  }

  ngOnDestroy(): void {
    this.stopTicker();
    if (this.listenersAttached && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleForegroundSync);
      window.removeEventListener('focus', this.handleForegroundSync);
      this.listenersAttached = false;
    }
  }

  private attachLifecycleListeners(): void {
    if (this.listenersAttached || typeof document === 'undefined') {
      return;
    }
    document.addEventListener('visibilitychange', this.handleForegroundSync);
    window.addEventListener('focus', this.handleForegroundSync);
    this.listenersAttached = true;
  }

  private rescheduleTicker(): void {
    if (this.activeSleepSession() !== null) {
      if (this.tickHandle === null) {
        this.tickHandle = setInterval(() => {
          this.syncClock();
        }, 1000);
      }
    } else {
      this.stopTicker();
    }
  }

  private stopTicker(): void {
    if (this.tickHandle !== null) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
  }
}
