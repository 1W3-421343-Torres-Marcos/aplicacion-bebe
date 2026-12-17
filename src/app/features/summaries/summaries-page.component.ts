import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  formatDurationShortEs,
  formatRelativeElapsedEs,
  formatSideLabelEs,
} from '../../domain/breastfeeding/breastfeeding.formatter';
import { formatDiaperTypeEs } from '../../domain/diapers/diapers.formatter';
import {
  formatAffectedSideEs,
  formatSeverityEs,
  formatSymptomTypeEs,
} from '../../domain/discomforts/discomforts.formatter';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';
import { SideBalanceBarComponent } from '../../shared/components/side-balance-bar/side-balance-bar.component';
import { BackupCardComponent } from '../backup/components/backup-card.component';
import { SummariesService } from './services/summaries.service';

@Component({
  selector: 'app-summaries-page',
  standalone: true,
  imports: [ModuleCardComponent, SideBalanceBarComponent, BackupCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h1 class="font-heading text-2xl font-bold text-primary">Resumen de hoy</h1>
        <span class="px-3 py-1 rounded-xl bg-card border border-subtle text-xs font-semibold text-muted">
          En vivo
        </span>
      </div>

      <app-module-card
        title="Estado actual"
        subtitle="Lectura instantánea para toma y control"
        accent="nursing"
      >
        <div class="space-y-2.5 text-sm">
          <div class="rounded-2xl bg-app border border-subtle p-3 space-y-1">
            <p class="font-semibold text-primary">{{ nursingStatusTitle() }}</p>
            <p class="text-xs text-muted">{{ nursingStatusDetail() }}</p>
          </div>
          <div class="rounded-2xl bg-app border border-subtle p-3 flex items-center justify-between gap-2">
            <span class="text-xs text-muted">Último pañal</span>
            <span class="text-xs font-semibold text-primary tabular-nums">
              {{ latestDiaperText() }}
            </span>
          </div>
        </div>
      </app-module-card>

      <div class="grid grid-cols-2 gap-3">
        <app-module-card title="Tomas al pecho" accent="nursing">
          <p class="font-heading text-2xl font-bold text-primary tabular-nums">
            {{ summary().totals.nursingSessionsCount }}
          </p>
          <p class="text-xs text-muted mt-0.5 tabular-nums">
            {{ nursingDurationLabel() }} totales
          </p>
        </app-module-card>

        <app-module-card title="Pañales hoy" accent="diapers">
          <p class="font-heading text-2xl font-bold text-primary tabular-nums">
            {{ summary().totals.diapers.total }}
          </p>
          <p class="text-xs text-muted mt-0.5 tabular-nums">
            Pis: {{ summary().totals.diapers.wetCount }} · Caca: {{ summary().totals.diapers.dirtyCount }}
          </p>
          @if (summary().totals.diapers.alertCount > 0) {
            <p class="text-xs font-semibold text-discomfort mt-1">
              {{ summary().totals.diapers.alertCount }} con alerta
            </p>
          }
        </app-module-card>
      </div>

      <app-module-card
        title="Balance Izquierdo vs. Derecho"
        subtitle="Proporción de tiempo al pecho durante hoy"
        accent="nursing"
      >
        <app-side-balance-bar [balance]="summary().sideBalance" />
      </app-module-card>

      <app-module-card
        title="Molestias maternas hoy"
        [subtitle]="discomfortSubtitle()"
        accent="discomfort"
      >
        @if (discomfortChips().length === 0) {
          <p class="text-sm text-muted">Sin molestias registradas hoy.</p>
        } @else {
          <div class="flex flex-wrap gap-2">
            @for (chip of discomfortChips(); track chip.label) {
              <span class="px-3 py-1.5 rounded-xl bg-app border border-discomfort text-xs font-semibold text-primary">
                {{ chip.label }} · {{ chip.count }}× (máx. {{ chip.severity }})
              </span>
            }
          </div>
        }
      </app-module-card>

      <app-backup-card />
    </div>
  `,
})
export class SummariesPageComponent {
  private readonly summariesService = inject(SummariesService);
  protected readonly summary = this.summariesService.todaySummary;

  protected readonly nursingStatusTitle = computed(() => {
    const status = this.summary().currentStatus.nursing;
    if (status.activeSession) {
      return `Toma en curso · ofrecer luego ${formatSideLabelEs(status.suggestedNextSide)}`;
    }
    return `Próximo pecho sugerido: ${formatSideLabelEs(status.suggestedNextSide)}`;
  });

  protected readonly nursingStatusDetail = computed(() => {
    const status = this.summary().currentStatus.nursing;
    if (!status.lastCompletedSession || status.timeSinceLastStartMs === null) {
      return status.activeSession
        ? 'Primera toma en curso.'
        : 'Todavía no hay tomas completadas.';
    }
    const elapsed = formatRelativeElapsedEs(status.timeSinceLastStartMs);
    const side = status.lastInitialSide
      ? formatSideLabelEs(status.lastInitialSide).toLowerCase()
      : 'izquierdo';
    return `Última toma ${elapsed} (empezó con ${side})`;
  });

  protected readonly latestDiaperText = computed(() => {
    const status = this.summary().currentStatus;
    if (!status.latestDiaper || status.timeSinceLastDiaperMs === null) {
      return 'Sin registros';
    }
    return `${formatDiaperTypeEs(status.latestDiaper.type)} · ${formatRelativeElapsedEs(status.timeSinceLastDiaperMs)}`;
  });

  protected readonly nursingDurationLabel = computed(() =>
    formatDurationShortEs(this.summary().totals.nursingTotalMs),
  );

  protected readonly discomfortSubtitle = computed(() => {
    const count = this.summary().totals.discomfortsCount;
    return count === 0 ? 'Resumen del día' : `${count} registro(s) agrupados hoy`;
  });

  protected readonly discomfortChips = computed(() =>
    this.summary().groupedDiscomforts.map((item) => ({
      label: `${formatSymptomTypeEs(item.symptomType)} (${formatAffectedSideEs(item.affectedSide)})`,
      count: item.count,
      severity: formatSeverityEs(item.maxSeverity),
    })),
  );
}
