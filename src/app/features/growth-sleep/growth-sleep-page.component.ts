import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  formatDurationShortEs,
  formatTimerMmSs,
} from '../../domain/breastfeeding/breastfeeding.formatter';
import { calculateSleepDurationMs } from '../../domain/growth-sleep/growth-sleep.calculator';
import {
  formatQuickLogCategoryEs,
  formatWeightDeltaEs,
  formatWeightGramsEs,
  formatWeightKgEs,
} from '../../domain/growth-sleep/growth-sleep.formatter';
import {
  PediatricVisit,
  QuickLogCategory,
  QuickLogRecord,
  SleepSession,
  WeightRecord,
} from '../../domain/growth-sleep/growth-sleep.model';
import { BottomSheetComponent } from '../../shared/components/bottom-sheet/bottom-sheet.component';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';
import {
  formatDateOnlyEs,
  formatDateTimeShortEs,
} from './components/growth-sleep-time.util';
import {
  PediatricVisitSavedEvent,
  PediatricVisitSheetComponent,
} from './components/pediatric-visit-sheet.component';
import {
  QuickLogSavedEvent,
  QuickLogSheetComponent,
} from './components/quick-log-sheet.component';
import {
  SleepSavedEvent,
  SleepSessionSheetComponent,
} from './components/sleep-session-sheet.component';
import {
  WeightSavedEvent,
  WeightSheetComponent,
} from './components/weight-sheet.component';
import { GrowthSleepService } from './services/growth-sleep.service';

type GrowthTab = 'sleep' | 'weight' | 'visits' | 'quick';
type QuickCategoryFilter = 'all' | QuickLogCategory;

@Component({
  selector: 'app-growth-sleep-page',
  standalone: true,
  imports: [
    ModuleCardComponent,
    BottomSheetComponent,
    WeightSheetComponent,
    PediatricVisitSheetComponent,
    SleepSessionSheetComponent,
    QuickLogSheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h1 class="font-heading text-2xl font-bold text-primary">Salud y sueño</h1>
        @switch (activeTab()) {
          @case ('sleep') {
            <button
              type="button"
              (click)="openSleepCreate()"
              class="min-h-[48px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
            >
              + Sueño manual
            </button>
          }
          @case ('weight') {
            <button
              type="button"
              (click)="openWeightCreate()"
              class="min-h-[48px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
            >
              + Nuevo peso
            </button>
          }
          @case ('visits') {
            <button
              type="button"
              (click)="openVisitCreate()"
              class="min-h-[48px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
            >
              + Nueva consulta
            </button>
          }
          @case ('quick') {
            <button
              type="button"
              (click)="openQuickCreate()"
              class="min-h-[48px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
            >
              + Nueva nota
            </button>
          }
        }
      </div>

      @if (growthSleep.error()) {
        <div
          role="alert"
          class="rounded-2xl bg-card border border-discomfort px-4 py-3 text-sm text-discomfort"
        >
          {{ growthSleep.error() }}
        </div>
      }

      <div class="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Secciones de salud y sueño">
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'sleep'"
          (click)="activeTab.set('sleep')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs font-semibold transition-colors"
          [class]="
            activeTab() === 'sleep'
              ? 'bg-card border-2 border-growth text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Sueño
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'weight'"
          (click)="activeTab.set('weight')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs font-semibold transition-colors"
          [class]="
            activeTab() === 'weight'
              ? 'bg-card border-2 border-growth text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Peso
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'visits'"
          (click)="activeTab.set('visits')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs font-semibold transition-colors"
          [class]="
            activeTab() === 'visits'
              ? 'bg-card border-2 border-growth text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Consultas
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'quick'"
          (click)="activeTab.set('quick')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs font-semibold transition-colors"
          [class]="
            activeTab() === 'quick'
              ? 'bg-card border-2 border-growth text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Notas
        </button>
      </div>

      @switch (activeTab()) {
        @case ('sleep') {
          <app-module-card
            [title]="activeSleepMetrics() ? 'Sueño en curso' : 'Registro de sueño'"
            [subtitle]="sleepSummarySubtitle()"
            accent="growth"
          >
            @if (activeSleepMetrics(); as liveSleep) {
              <div class="space-y-4">
                <div class="rounded-2xl bg-app border border-subtle p-4 text-center space-y-1.5">
                  <p class="text-xs font-semibold uppercase tracking-wide text-muted">
                    Durmiendo desde {{ formatDateTime(liveSleep.session.startedAt) }}
                  </p>
                  <p class="font-heading text-[36px] leading-[40px] font-bold text-primary tabular-nums">
                    {{ formatTimer(liveSleep.elapsedMs) }}
                  </p>
                </div>

                <div class="space-y-1.5">
                  <label for="live-sleep-note" class="block text-xs font-semibold text-muted">
                    Nota del sueño (opcional)
                  </label>
                  <input
                    id="live-sleep-note"
                    type="text"
                    maxlength="300"
                    [value]="liveSleepNotes()"
                    (input)="onLiveSleepNotes($event)"
                    placeholder="Ej: se durmió tranquila después de tomar"
                    class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-sm text-primary"
                  />
                </div>

                <button
                  type="button"
                  (click)="onStopSleep()"
                  class="w-full min-h-[56px] px-4 rounded-2xl bg-growth text-primary font-bold text-base"
                >
                  Despertó · Finalizar sueño
                </button>
              </div>
            } @else {
              <div class="space-y-3">
                <button
                  type="button"
                  (click)="onStartSleep()"
                  class="w-full min-h-[56px] px-4 rounded-2xl bg-growth text-primary font-bold text-base"
                >
                  Iniciar sueño ahora
                </button>
                <p class="text-xs text-muted text-center tabular-nums">
                  Total dormido hoy: {{ formatDuration(sleepSummary().todaySleepTotalMs) }}
                </p>
              </div>
            }
          </app-module-card>

          <app-module-card
            title="Historial de sueño"
            subtitle="Cronómetro basado en timestamp en SQLite"
            accent="growth"
          >
            @if (sleepHistoryItems().length === 0) {
              <p class="text-sm text-muted">Todavía no hay registros de sueño.</p>
            } @else {
              <div class="space-y-2.5">
                @for (item of sleepHistoryItems(); track item.session.id) {
                  <div class="rounded-2xl bg-app border border-subtle p-3 space-y-2">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="font-heading text-base font-bold text-primary tabular-nums">
                          {{ item.session.endedAt === null ? 'En curso · ' + formatTimer(item.durationMs) : formatDuration(item.durationMs) }}
                        </p>
                        <p class="text-xs text-muted tabular-nums">
                          Inicio: {{ formatDateTime(item.session.startedAt) }}
                        </p>
                      </div>
                    </div>
                    @if (item.session.notes) {
                      <p class="text-xs text-muted">{{ item.session.notes }}</p>
                    }
                    <div class="flex justify-end gap-2">
                      <button
                        type="button"
                        (click)="openSleepEdit(item.session)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        (click)="deletingSleep.set(item.session)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-discomfort"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </app-module-card>
        }

        @case ('weight') {
          <app-module-card
            title="Último peso de Emma"
            [subtitle]="weightSubtitle()"
            accent="growth"
          >
            @if (latestWeight(); as latest) {
              <div class="flex items-baseline justify-between gap-3">
                <div>
                  <p class="font-heading text-3xl font-bold text-primary tabular-nums">
                    {{ formatKg(latest.record.weightGrams) }}
                  </p>
                  <p class="text-xs text-muted tabular-nums mt-0.5">
                    {{ formatGrams(latest.record.weightGrams) }}
                  </p>
                </div>
                @if (latest.deltaFromPreviousGrams !== null) {
                  <span class="px-3 py-1.5 rounded-xl bg-app border border-subtle text-xs font-bold text-primary tabular-nums">
                    {{ formatDelta(latest.deltaFromPreviousGrams) }} vs. anterior
                  </span>
                }
              </div>
            } @else {
              <p class="text-sm text-muted">
                Todavía no registraste pesajes. Tocá "+ Nuevo peso" para empezar.
              </p>
            }
          </app-module-card>

          <app-module-card
            title="Historial de peso"
            subtitle="Almacenado en gramos enteros exactos"
            accent="growth"
          >
            @if (weightSummary().recordsDesc.length === 0) {
              <p class="text-sm text-muted">Sin registros de peso.</p>
            } @else {
              <div class="space-y-2.5">
                @for (item of weightSummary().recordsDesc; track item.record.id) {
                  <div class="rounded-2xl bg-app border border-subtle p-3 space-y-2">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="font-heading text-base font-bold text-primary tabular-nums">
                          {{ formatKg(item.record.weightGrams) }} ({{ formatGrams(item.record.weightGrams) }})
                        </p>
                        <p class="text-xs text-muted tabular-nums">
                          {{ formatDateTime(item.record.measuredAt) }}
                        </p>
                      </div>
                      @if (item.deltaFromPreviousGrams !== null) {
                        <span class="px-2.5 py-1 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary tabular-nums">
                          {{ formatDelta(item.deltaFromPreviousGrams) }}
                        </span>
                      }
                    </div>
                    @if (item.record.notes) {
                      <p class="text-xs text-muted">{{ item.record.notes }}</p>
                    }
                    <div class="flex justify-end gap-2">
                      <button
                        type="button"
                        (click)="openWeightEdit(item.record)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        (click)="deletingWeight.set(item.record)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-discomfort"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </app-module-card>
        }

        @case ('visits') {
          <app-module-card
            title="Próximo control"
            [subtitle]="nextVisitSubtitle()"
            accent="growth"
          >
            @if (pediatricSummary().nextScheduledVisit; as nextVisit) {
              <p class="font-heading text-xl font-bold text-primary tabular-nums">
                {{ formatDateOnly(nextVisit.nextVisitAt!) }}
              </p>
              @if (nextVisit.doctorName) {
                <p class="text-xs text-muted mt-0.5">{{ nextVisit.doctorName }}</p>
              }
            } @else {
              <p class="text-sm text-muted">No hay un próximo control agendado.</p>
            }
          </app-module-card>

          <app-module-card
            title="Consultas pediátricas"
            subtitle="Indicaciones y notas de cada visita"
            accent="growth"
          >
            @if (pediatricSummary().visitsDesc.length === 0) {
              <p class="text-sm text-muted">Sin consultas registradas.</p>
            } @else {
              <div class="space-y-2.5">
                @for (visit of pediatricSummary().visitsDesc; track visit.id) {
                  <div class="rounded-2xl bg-app border border-subtle p-3 space-y-2">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="text-xs font-semibold text-muted tabular-nums">
                          {{ formatDateTime(visit.visitedAt) }}
                        </p>
                        @if (visit.doctorName) {
                          <p class="font-heading text-sm font-bold text-primary">
                            {{ visit.doctorName }}
                          </p>
                        }
                      </div>
                      @if (visit.nextVisitAt) {
                        <span class="px-2.5 py-1 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary tabular-nums">
                          Próx: {{ formatDateOnly(visit.nextVisitAt) }}
                        </span>
                      }
                    </div>
                    <p class="text-sm text-primary whitespace-pre-line">{{ visit.notes }}</p>
                    <div class="flex justify-end gap-2">
                      <button
                        type="button"
                        (click)="openVisitEdit(visit)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        (click)="deletingVisit.set(visit)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-discomfort"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </app-module-card>
        }

        @case ('quick') {
          <app-module-card
            title="Atajos frecuentes"
            subtitle="Registro rápido con fecha y hora exactas"
            accent="growth"
          >
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                (click)="onQuickVitaminD()"
                class="min-h-[52px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
              >
                + Vitamina D ahora
              </button>
              <button
                type="button"
                (click)="openQuickCreate()"
                class="min-h-[52px] px-4 rounded-2xl bg-app border border-subtle text-primary font-semibold text-sm"
              >
                + Otra medicación / nota
              </button>
            </div>
          </app-module-card>

          <app-module-card
            title="Notas y medicación"
            subtitle="Vitaminas, medicamentos e hitos diarios"
            accent="growth"
          >
            <div class="flex flex-wrap gap-2 mb-3" role="group" aria-label="Filtrar notas rápidas">
              @for (f of quickFilterOptions; track f.value) {
                <button
                  type="button"
                  (click)="quickFilter.set(f.value)"
                  [attr.aria-pressed]="quickFilter() === f.value"
                  class="min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors"
                  [class]="
                    quickFilter() === f.value
                      ? 'bg-app border-2 border-growth text-primary'
                      : 'bg-card border-subtle text-muted'
                  "
                >
                  {{ f.label }}
                </button>
              }
            </div>

            @if (filteredQuickLogs().length === 0) {
              <p class="text-sm text-muted">Sin registros en esta categoría.</p>
            } @else {
              <div class="space-y-2.5">
                @for (log of filteredQuickLogs(); track log.id) {
                  <div class="rounded-2xl bg-app border border-subtle p-3 space-y-2">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="font-heading text-sm font-bold text-primary">
                          {{ log.label }}
                        </p>
                        <p class="text-xs text-muted tabular-nums">
                          {{ formatDateTime(log.loggedAt) }}
                        </p>
                      </div>
                      <span class="px-2.5 py-1 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary">
                        {{ formatCategory(log.category) }}
                      </span>
                    </div>
                    @if (log.notes) {
                      <p class="text-xs text-muted">{{ log.notes }}</p>
                    }
                    <div class="flex justify-end gap-2">
                      <button
                        type="button"
                        (click)="openQuickEdit(log)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        (click)="deletingQuickLog.set(log)"
                        class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-discomfort"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </app-module-card>
        }
      }
    </div>

    <app-sleep-session-sheet
      [open]="sleepSheetOpen()"
      [editingSession]="editingSleep()"
      (closed)="closeSleepSheet()"
      (saved)="onSaveSleep($event)"
    />

    <app-weight-sheet
      [open]="weightSheetOpen()"
      [editingRecord]="editingWeight()"
      (closed)="closeWeightSheet()"
      (saved)="onSaveWeight($event)"
    />

    <app-pediatric-visit-sheet
      [open]="visitSheetOpen()"
      [editingVisit]="editingVisit()"
      (closed)="closeVisitSheet()"
      (saved)="onSaveVisit($event)"
    />

    <app-quick-log-sheet
      [open]="quickSheetOpen()"
      [editingRecord]="editingQuickLog()"
      (closed)="closeQuickSheet()"
      (saved)="onSaveQuickLog($event)"
    />

    <app-bottom-sheet
      [open]="deletingSleep() !== null"
      title="Eliminar sueño"
      (closed)="deletingSleep.set(null)"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés eliminar este registro de sueño?
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="deletingSleep.set(null)"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteSleep()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>

    <app-bottom-sheet
      [open]="deletingWeight() !== null"
      title="Eliminar peso"
      (closed)="deletingWeight.set(null)"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés eliminar este pesaje? Las variaciones se recalcularán automáticamente.
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="deletingWeight.set(null)"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteWeight()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>

    <app-bottom-sheet
      [open]="deletingVisit() !== null"
      title="Eliminar consulta"
      (closed)="deletingVisit.set(null)"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés eliminar esta consulta pediátrica del historial?
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="deletingVisit.set(null)"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteVisit()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>

    <app-bottom-sheet
      [open]="deletingQuickLog() !== null"
      title="Eliminar nota rápida"
      (closed)="deletingQuickLog.set(null)"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés eliminar este registro de nota o medicación?
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="deletingQuickLog.set(null)"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteQuickLog()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class GrowthSleepPageComponent {
  protected readonly growthSleep = inject(GrowthSleepService);
  protected readonly activeTab = signal<GrowthTab>('sleep');

  protected readonly liveSleepNotes = signal<string>('');
  protected readonly sleepSummary = this.growthSleep.sleepSummary;
  protected readonly activeSleepMetrics = this.growthSleep.activeSleepMetrics;

  protected readonly weightSummary = this.growthSleep.weightSummary;
  protected readonly latestWeight = computed(() => this.weightSummary().latest);
  protected readonly pediatricSummary = this.growthSleep.pediatricSummary;

  protected readonly quickFilter = signal<QuickCategoryFilter>('all');
  protected readonly quickFilterOptions: readonly {
    readonly value: QuickCategoryFilter;
    readonly label: string;
  }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'vitamin', label: 'Vitaminas' },
    { value: 'medication', label: 'Medicación' },
    { value: 'note', label: 'Notas' },
  ];

  protected readonly sleepSheetOpen = signal<boolean>(false);
  protected readonly editingSleep = signal<SleepSession | null>(null);
  protected readonly deletingSleep = signal<SleepSession | null>(null);

  protected readonly weightSheetOpen = signal<boolean>(false);
  protected readonly editingWeight = signal<WeightRecord | null>(null);
  protected readonly deletingWeight = signal<WeightRecord | null>(null);

  protected readonly visitSheetOpen = signal<boolean>(false);
  protected readonly editingVisit = signal<PediatricVisit | null>(null);
  protected readonly deletingVisit = signal<PediatricVisit | null>(null);

  protected readonly quickSheetOpen = signal<boolean>(false);
  protected readonly editingQuickLog = signal<QuickLogRecord | null>(null);
  protected readonly deletingQuickLog = signal<QuickLogRecord | null>(null);

  protected readonly sleepHistoryItems = computed(() => {
    const now = this.growthSleep.nowMs();
    return this.growthSleep.sleepSessions().map((session) => ({
      session,
      durationMs: calculateSleepDurationMs(session, now),
    }));
  });

  protected readonly sleepSummarySubtitle = computed(() => {
    const summary = this.sleepSummary();
    if (summary.activeSession) {
      return 'Cronómetro persistente activo en disco';
    }
    if (summary.lastCompletedSession) {
      return `Último descanso: ${formatDurationShortEs(calculateSleepDurationMs(summary.lastCompletedSession, this.growthSleep.nowMs()))}`;
    }
    return 'Iniciá el cronómetro cuando Emma se duerme';
  });

  protected readonly weightSubtitle = computed(() => {
    const latest = this.latestWeight();
    return latest
      ? `Registrado el ${formatDateTimeShortEs(latest.record.measuredAt)}`
      : 'Seguimiento ponderal de Emma';
  });

  protected readonly nextVisitSubtitle = computed(() => {
    const last = this.pediatricSummary().lastVisit;
    return last
      ? `Última consulta: ${formatDateOnlyEs(last.visitedAt)}`
      : 'Agenda pediátrica';
  });

  protected readonly filteredQuickLogs = computed(() => {
    const filter = this.quickFilter();
    const all = this.growthSleep.quickLogs();
    return filter === 'all' ? all : all.filter((item) => item.category === filter);
  });

  protected readonly formatTimer = formatTimerMmSs;
  protected readonly formatDuration = formatDurationShortEs;
  protected readonly formatKg = formatWeightKgEs;
  protected readonly formatGrams = formatWeightGramsEs;
  protected readonly formatDelta = formatWeightDeltaEs;
  protected readonly formatCategory = formatQuickLogCategoryEs;
  protected readonly formatDateTime = formatDateTimeShortEs;
  protected readonly formatDateOnly = formatDateOnlyEs;

  protected onStartSleep(): void {
    this.liveSleepNotes.set('');
    void this.growthSleep.startLiveSleep();
  }

  protected onStopSleep(): void {
    const note = this.liveSleepNotes().trim();
    this.liveSleepNotes.set('');
    void this.growthSleep.stopLiveSleep(note.length > 0 ? note : undefined);
  }

  protected onLiveSleepNotes(event: Event): void {
    this.liveSleepNotes.set((event.target as HTMLInputElement).value);
  }

  protected openSleepCreate(): void {
    this.editingSleep.set(null);
    this.sleepSheetOpen.set(true);
  }

  protected openSleepEdit(session: SleepSession): void {
    this.editingSleep.set(session);
    this.sleepSheetOpen.set(true);
  }

  protected closeSleepSheet(): void {
    this.sleepSheetOpen.set(false);
    this.editingSleep.set(null);
  }

  protected async onSaveSleep(event: SleepSavedEvent): Promise<void> {
    await this.growthSleep.saveManualSleep(event.input, event.existingId);
    this.closeSleepSheet();
  }

  protected async confirmDeleteSleep(): Promise<void> {
    const target = this.deletingSleep();
    this.deletingSleep.set(null);
    if (target) {
      await this.growthSleep.removeSleepSession(target.id);
    }
  }

  protected openWeightCreate(): void {
    this.editingWeight.set(null);
    this.weightSheetOpen.set(true);
  }

  protected openWeightEdit(record: WeightRecord): void {
    this.editingWeight.set(record);
    this.weightSheetOpen.set(true);
  }

  protected closeWeightSheet(): void {
    this.weightSheetOpen.set(false);
    this.editingWeight.set(null);
  }

  protected async onSaveWeight(event: WeightSavedEvent): Promise<void> {
    await this.growthSleep.saveWeightRecord(event.input, event.existingId);
    this.closeWeightSheet();
  }

  protected async confirmDeleteWeight(): Promise<void> {
    const target = this.deletingWeight();
    this.deletingWeight.set(null);
    if (target) {
      await this.growthSleep.removeWeightRecord(target.id);
    }
  }

  protected openVisitCreate(): void {
    this.editingVisit.set(null);
    this.visitSheetOpen.set(true);
  }

  protected openVisitEdit(visit: PediatricVisit): void {
    this.editingVisit.set(visit);
    this.visitSheetOpen.set(true);
  }

  protected closeVisitSheet(): void {
    this.visitSheetOpen.set(false);
    this.editingVisit.set(null);
  }

  protected async onSaveVisit(event: PediatricVisitSavedEvent): Promise<void> {
    await this.growthSleep.savePediatricVisit(event.input, event.existingId);
    this.closeVisitSheet();
  }

  protected async confirmDeleteVisit(): Promise<void> {
    const target = this.deletingVisit();
    this.deletingVisit.set(null);
    if (target) {
      await this.growthSleep.removePediatricVisit(target.id);
    }
  }

  protected onQuickVitaminD(): void {
    void this.growthSleep.quickLogPreset('vitamin', 'Vitamina D', null);
  }

  protected openQuickCreate(): void {
    this.editingQuickLog.set(null);
    this.quickSheetOpen.set(true);
  }

  protected openQuickEdit(log: QuickLogRecord): void {
    this.editingQuickLog.set(log);
    this.quickSheetOpen.set(true);
  }

  protected closeQuickSheet(): void {
    this.quickSheetOpen.set(false);
    this.editingQuickLog.set(null);
  }

  protected async onSaveQuickLog(event: QuickLogSavedEvent): Promise<void> {
    await this.growthSleep.saveQuickLog(event.input, event.existingId);
    this.closeQuickSheet();
  }

  protected async confirmDeleteQuickLog(): Promise<void> {
    const target = this.deletingQuickLog();
    this.deletingQuickLog.set(null);
    if (target) {
      await this.growthSleep.removeQuickLog(target.id);
    }
  }
}
