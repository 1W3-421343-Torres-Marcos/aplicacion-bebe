import { Injectable, OnDestroy, computed, signal } from '@angular/core';
import {
  calculateSessionMetrics,
  calculateSideBalance,
  resolveNursingStatus,
} from '../../../domain/breastfeeding/breastfeeding.calculator';
import {
  BreastSide,
  ManualNursingSessionInput,
  NursingSession,
} from '../../../domain/breastfeeding/breastfeeding.model';
import { NursingRepository } from '../data/nursing.repository';

function startOfLocalDayMs(nowMs: number): number {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

@Injectable({ providedIn: 'root' })
export class NursingTimerService implements OnDestroy {
  private clock: () => number = () => Date.now();
  private tickHandle: ReturnType<typeof setInterval> | null = null;
  private listenersAttached = false;
  private readonly handleForegroundSync = (): void => {
    this.syncClock();
  };

  readonly sessions = signal<readonly NursingSession[]>([]);
  readonly nowMs = signal<number>(Date.now());
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly statusSummary = computed(() =>
    resolveNursingStatus(this.sessions(), this.nowMs()),
  );

  readonly activeSession = computed(() => this.statusSummary().activeSession);

  readonly activeMetrics = computed(() => {
    const active = this.activeSession();
    return active ? calculateSessionMetrics(active, this.nowMs()) : null;
  });

  readonly todaySessions = computed(() => {
    const dayStart = startOfLocalDayMs(this.nowMs());
    return this.sessions().filter(
      (session) => session.startedAt >= dayStart || session.endedAt === null,
    );
  });

  readonly todaySideBalance = computed(() =>
    calculateSideBalance(this.todaySessions(), this.nowMs()),
  );

  constructor(private readonly repository: NursingRepository) {}

  /** Allows injecting a deterministic clock in unit tests. */
  setClock(clock: () => number): void {
    this.clock = clock;
    this.nowMs.set(clock());
  }

  async initialize(): Promise<void> {
    this.attachLifecycleListeners();
    await this.refresh();
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const loaded = await this.repository.listSessions();
      this.sessions.set(loaded);
      this.syncClock();
      this.rescheduleTicker();
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Error al cargar tomas.');
    } finally {
      this.loading.set(false);
    }
  }

  async startFeeding(side: BreastSide): Promise<void> {
    this.error.set(null);
    try {
      const now = this.clock();
      await this.repository.startLiveSession(side, now);
      await this.refresh();
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo iniciar la toma.');
    }
  }

  async switchSide(): Promise<void> {
    this.error.set(null);
    try {
      const now = this.clock();
      await this.repository.switchLiveSide(now);
      await this.refresh();
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo cambiar de pecho.');
    }
  }

  async stopFeeding(notes: string | null = null): Promise<void> {
    this.error.set(null);
    try {
      const now = this.clock();
      await this.repository.finishLiveSession(now, notes);
      await this.refresh();
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo finalizar la toma.');
    }
  }

  async createManualFeeding(input: ManualNursingSessionInput): Promise<void> {
    this.error.set(null);
    await this.repository.saveManualSession(input);
    await this.refresh();
  }

  async updateManualFeeding(id: string, input: ManualNursingSessionInput): Promise<void> {
    this.error.set(null);
    await this.repository.saveManualSession(input, id);
    await this.refresh();
  }

  async removeFeeding(id: string): Promise<void> {
    this.error.set(null);
    try {
      await this.repository.deleteSession(id);
      await this.refresh();
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo eliminar la toma.');
    }
  }

  /** Re-reads wall-clock time without ever accumulating ticks in memory. */
  syncClock(): void {
    this.nowMs.set(this.clock());
  }

  ngOnDestroy(): void {
    this.clearTicker();
    this.detachLifecycleListeners();
  }

  private rescheduleTicker(): void {
    this.clearTicker();
    if (typeof window === 'undefined') {
      return;
    }
    const intervalMs = this.activeSession() ? 1000 : 30_000;
    this.tickHandle = setInterval(() => {
      this.syncClock();
    }, intervalMs);
  }

  private clearTicker(): void {
    if (this.tickHandle !== null) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
  }

  private attachLifecycleListeners(): void {
    if (this.listenersAttached) {
      return;
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleForegroundSync);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', this.handleForegroundSync);
    }
    this.listenersAttached = true;
  }

  private detachLifecycleListeners(): void {
    if (!this.listenersAttached) {
      return;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleForegroundSync);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', this.handleForegroundSync);
    }
    this.listenersAttached = false;
  }
}
