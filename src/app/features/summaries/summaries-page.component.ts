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
import { SummaryPeriod } from '../../domain/summaries/summary.model';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';
import { SideBalanceBarComponent } from '../../shared/components/side-balance-bar/side-balance-bar.component';
import { BackupCardComponent } from '../backup/components/backup-card.component';
import { DailyTrendChartComponent } from './components/daily-trend-chart.component';
import { SummariesService } from './services/summaries.service';

interface PeriodTabOption {
  readonly value: SummaryPeriod;
  readonly label: string;
}

const PERIOD_OPTIONS: readonly PeriodTabOption[] = [
  { value: 'today', label: 'Hoy' },
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
];

@Component({
  selector: 'app-summaries-page',
  standalone: true,
  imports: [
    ModuleCardComponent,
    SideBalanceBarComponent,
    DailyTrendChartComponent,
    BackupCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h1 class="font-heading text-2xl font-bold text-primary">{{ pageTitle() }}</h1>
        <span class="px-3 py-1 rounded-xl bg-card border border-subtle text-xs font-semibold text-muted">
          En vivo
        </span>
      </div>

      <div
        class="grid grid-cols-3 gap-2"
        role="group"
        aria-label="Período del resumen"
      >
        @for (opt of periodOptions; track opt.value) {
          <button
            type="button"
            (click)="selectPeriod(opt.value)"
            [attr.aria-pressed]="selectedPeriod() === opt.value"
            class="min-h-[48px] px-3 rounded-2xl border text-sm font-semibold transition-colors"
            [class]="
              selectedPeriod() === opt.value
                ? 'bg-card border-2 border-nursing text-primary shadow-card'
                : 'bg-card border border-subtle text-muted hover:text-primary'
            "
          >
            {{ opt.label }}
          </button>
        }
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

        <app-module-card [title]="diaperCardTitle()" accent="diapers">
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

        <app-module-card title="Sacaleches" accent="milk">
          <p class="font-heading text-2xl font-bold text-primary tabular-nums">
            {{ summary().totals.extractedMilkMl }} ml
          </p>
          <p class="text-xs text-muted mt-0.5 tabular-nums">
            {{ summary().totals.extractionsCount }} extracción(es)
          </p>
        </app-module-card>

        <app-module-card title="Mamadera" accent="milk">
          <p class="font-heading text-2xl font-bold text-primary tabular-nums">
            {{ summary().totals.bottleTotalMl }} ml
          </p>
          <p class="text-xs text-muted mt-0.5 tabular-nums">
            Materna: {{ summary().totals.bottleExpressedMilkMl }} · Fórm.: {{ summary().totals.bottleFormulaMl }}
          </p>
        </app-module-card>
      </div>

      <app-module-card
        title="Balance Izquierdo vs. Derecho"
        [subtitle]="balanceSubtitle()"
        accent="nursing"
      >
        <app-side-balance-bar [balance]="summary().sideBalance" />
      </app-module-card>

      @if (selectedPeriod() !== 'today') {
        <app-module-card
          title="Tendencia diaria"
          [subtitle]="trendSubtitle()"
          accent="milk"
        >
          <app-daily-trend-chart
            [dailyTrend]="summary().dailyTrend"
            [period]="selectedPeriod()"
          />
        </app-module-card>
      }

      <app-module-card
        [title]="discomfortTitle()"
        [subtitle]="discomfortSubtitle()"
        accent="discomfort"
      >
        @if (discomfortChips().length === 0) {
          <p class="text-sm text-muted">{{ discomfortEmptyText() }}</p>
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

      <div class="rounded-card bg-card border border-subtle shadow-card p-4 space-y-2.5">
        <button
          type="button"
          (click)="copySummary()"
          class="w-full min-h-[56px] px-4 rounded-2xl bg-nursing text-primary font-semibold text-base flex items-center justify-center gap-2.5 shadow-card active:scale-[0.99] transition-transform"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="w-5 h-5 shrink-0"
            aria-hidden="true"
          >
            <rect x="9" y="9" width="13" height="13" rx="3" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          <span>Copiar resumen para WhatsApp</span>
        </button>

        @if (copyState() === 'copied') {
          <p
            role="status"
            aria-live="polite"
            class="text-center text-xs font-semibold text-diapers"
          >
            ¡Resumen copiado al portapapeles!
          </p>
        } @else if (copyState() === 'error') {
          <p
            role="status"
            aria-live="polite"
            class="text-center text-xs font-semibold text-discomfort"
          >
            No se pudo copiar automáticamente. Intentá nuevamente.
          </p>
        }
      </div>

      <app-backup-card />
    </div>
  `,
})
export class SummariesPageComponent {
  private readonly summariesService = inject(SummariesService);

  protected readonly periodOptions = PERIOD_OPTIONS;
  protected readonly selectedPeriod = this.summariesService.selectedPeriod;
  protected readonly summary = this.summariesService.activeSummary;
  protected readonly copyState = this.summariesService.copyState;

  protected readonly pageTitle = computed(() => {
    switch (this.selectedPeriod()) {
      case 'today':
        return 'Resumen de hoy';
      case '7d':
        return 'Resumen últimos 7 días';
      case '30d':
        return 'Resumen últimos 30 días';
    }
  });

  protected readonly diaperCardTitle = computed(() =>
    this.selectedPeriod() === 'today' ? 'Pañales hoy' : 'Pañales',
  );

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

  protected readonly balanceSubtitle = computed(() => {
    switch (this.selectedPeriod()) {
      case 'today':
        return 'Proporción de tiempo al pecho durante hoy';
      case '7d':
        return 'Proporción de tiempo al pecho en los últimos 7 días';
      case '30d':
        return 'Proporción de tiempo al pecho en los últimos 30 días';
    }
  });

  protected readonly trendSubtitle = computed(() =>
    this.selectedPeriod() === '7d'
      ? 'Evolución día a día en los últimos 7 días'
      : 'Evolución día a día en los últimos 30 días',
  );

  protected readonly discomfortTitle = computed(() =>
    this.selectedPeriod() === 'today'
      ? 'Molestias maternas hoy'
      : 'Molestias maternas',
  );

  protected readonly discomfortEmptyText = computed(() =>
    this.selectedPeriod() === 'today'
      ? 'Sin molestias registradas hoy.'
      : 'Sin molestias registradas en este período.',
  );

  protected readonly discomfortSubtitle = computed(() => {
    const count = this.summary().totals.discomfortsCount;
    return count === 0 ? 'Sin registros en el período' : `${count} registro(s) agrupados`;
  });

  protected readonly discomfortChips = computed(() =>
    this.summary().groupedDiscomforts.map((item) => ({
      label: `${formatSymptomTypeEs(item.symptomType)} (${formatAffectedSideEs(item.affectedSide)})`,
      count: item.count,
      severity: formatSeverityEs(item.maxSeverity),
    })),
  );

  protected selectPeriod(period: SummaryPeriod): void {
    this.summariesService.selectPeriod(period);
  }

  protected async copySummary(): Promise<void> {
    await this.summariesService.copyCurrentSummary();
  }
}
