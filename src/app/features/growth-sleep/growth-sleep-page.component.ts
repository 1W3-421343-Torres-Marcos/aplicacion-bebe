import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  formatWeightDeltaEs,
  formatWeightGramsEs,
  formatWeightKgEs,
} from '../../domain/growth-sleep/growth-sleep.formatter';
import {
  PediatricVisit,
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
  WeightSavedEvent,
  WeightSheetComponent,
} from './components/weight-sheet.component';
import { GrowthSleepService } from './services/growth-sleep.service';

type GrowthTab = 'weight' | 'visits';

@Component({
  selector: 'app-growth-sleep-page',
  standalone: true,
  imports: [
    ModuleCardComponent,
    BottomSheetComponent,
    WeightSheetComponent,
    PediatricVisitSheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h1 class="font-heading text-2xl font-bold text-primary">Salud y sueño</h1>
        @if (activeTab() === 'weight') {
          <button
            type="button"
            (click)="openWeightCreate()"
            class="min-h-[48px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
          >
            + Nuevo peso
          </button>
        } @else {
          <button
            type="button"
            (click)="openVisitCreate()"
            class="min-h-[48px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
          >
            + Nueva consulta
          </button>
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

      <div class="grid grid-cols-2 gap-2" role="tablist" aria-label="Secciones de salud">
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'weight'"
          (click)="activeTab.set('weight')"
          class="min-h-[48px] px-3 rounded-2xl border text-sm font-semibold transition-colors"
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
          class="min-h-[48px] px-3 rounded-2xl border text-sm font-semibold transition-colors"
          [class]="
            activeTab() === 'visits'
              ? 'bg-card border-2 border-growth text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Consultas
        </button>
      </div>

      @if (activeTab() === 'weight') {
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
      } @else {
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
    </div>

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
  `,
})
export class GrowthSleepPageComponent {
  protected readonly growthSleep = inject(GrowthSleepService);
  protected readonly activeTab = signal<GrowthTab>('weight');

  protected readonly weightSummary = this.growthSleep.weightSummary;
  protected readonly latestWeight = computed(() => this.weightSummary().latest);
  protected readonly pediatricSummary = this.growthSleep.pediatricSummary;

  protected readonly weightSheetOpen = signal<boolean>(false);
  protected readonly editingWeight = signal<WeightRecord | null>(null);
  protected readonly deletingWeight = signal<WeightRecord | null>(null);

  protected readonly visitSheetOpen = signal<boolean>(false);
  protected readonly editingVisit = signal<PediatricVisit | null>(null);
  protected readonly deletingVisit = signal<PediatricVisit | null>(null);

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

  protected readonly formatKg = formatWeightKgEs;
  protected readonly formatGrams = formatWeightGramsEs;
  protected readonly formatDelta = formatWeightDeltaEs;
  protected readonly formatDateTime = formatDateTimeShortEs;
  protected readonly formatDateOnly = formatDateOnlyEs;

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
}
