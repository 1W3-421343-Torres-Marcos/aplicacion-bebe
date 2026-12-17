import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import {
  TrendMetricKey,
  buildDailyTrendChartModel,
} from '../../../domain/summaries/summary-chart.calculator';
import { DailyTrendPoint, SummaryPeriod } from '../../../domain/summaries/summary.model';

interface MetricTabOption {
  readonly key: TrendMetricKey;
  readonly label: string;
}

const METRIC_TABS: readonly MetricTabOption[] = [
  { key: 'nursing_minutes', label: 'Pecho' },
  { key: 'bottle_ml', label: 'Mamadera' },
  { key: 'extracted_ml', label: 'Sacaleches' },
  { key: 'diapers_total', label: 'Pañales' },
];

@Component({
  selector: 'app-daily-trend-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3">
      <div
        class="grid grid-cols-2 sm:grid-cols-4 gap-2"
        role="group"
        aria-label="Métrica de tendencia diaria"
      >
        @for (tab of tabs; track tab.key) {
          <button
            type="button"
            (click)="selectedMetric.set(tab.key)"
            [attr.aria-pressed]="selectedMetric() === tab.key"
            class="min-h-[48px] px-3 rounded-2xl border text-xs font-semibold transition-colors"
            [class]="
              selectedMetric() === tab.key
                ? 'bg-app border-2 border-primary text-primary'
                : 'bg-card border border-subtle text-muted hover:text-primary'
            "
          >
            {{ tab.label }}
          </button>
        }
      </div>

      <div class="flex items-center justify-between gap-2 text-xs text-muted px-1">
        <span class="tabular-nums">
          Promedio/día:
          <strong class="text-primary font-semibold">
            {{ chart().dailyAverage }}{{ chart().unit ? ' ' + chart().unit : '' }}
          </strong>
        </span>
        <span class="tabular-nums">
          Máx.:
          <strong class="text-primary font-semibold">
            {{ chart().maxValue }}{{ chart().unit ? ' ' + chart().unit : '' }}
          </strong>
        </span>
      </div>

      @if (!chart().hasData) {
        <div class="rounded-2xl bg-app border border-subtle p-4 text-center text-xs text-muted">
          Sin datos de {{ chart().label.toLowerCase() }} en este período.
        </div>
      } @else {
        <div class="rounded-2xl bg-app border border-subtle p-2.5">
          <svg
            viewBox="0 0 320 140"
            class="w-full h-36 block overflow-visible"
            role="img"
            [attr.aria-label]="chartAriaLabel()"
          >
            @for (grid of chart().gridLines; track grid.y) {
              <line
                x1="8"
                [attr.y1]="grid.y"
                x2="312"
                [attr.y2]="grid.y"
                stroke="var(--border-subtle)"
                stroke-width="1"
                stroke-dasharray="3 3"
              />
            }

            @for (bar of chart().bars; track bar.dateKey) {
              @if (bar.barHeight > 0) {
                <rect
                  [attr.x]="bar.barX"
                  [attr.y]="bar.barY"
                  [attr.width]="bar.barWidth"
                  [attr.height]="bar.barHeight"
                  [attr.rx]="chart().barRadius"
                  [attr.fill]="chart().accentVar"
                >
                  <title>{{ bar.shortLabel }}: {{ bar.value }}{{ chart().unit ? ' ' + chart().unit : '' }}</title>
                </rect>
              }

              @if (bar.showXLabel) {
                <text
                  [attr.x]="bar.xCenter"
                  y="132"
                  text-anchor="middle"
                  fill="var(--text-muted)"
                  font-size="9.5"
                  font-weight="500"
                  class="tabular-nums"
                >
                  {{ bar.shortLabel }}
                </text>
              }
            }
          </svg>
        </div>
      }
    </div>
  `,
})
export class DailyTrendChartComponent {
  readonly dailyTrend = input.required<readonly DailyTrendPoint[]>();
  readonly period = input.required<SummaryPeriod>();

  protected readonly tabs = METRIC_TABS;
  protected readonly selectedMetric = signal<TrendMetricKey>('nursing_minutes');

  protected readonly chart = computed(() =>
    buildDailyTrendChartModel(this.dailyTrend(), this.selectedMetric()),
  );

  protected readonly chartAriaLabel = computed(() => {
    const model = this.chart();
    const daysLabel = this.period() === '7d' ? '7 días' : '30 días';
    return `Tendencia diaria de ${model.label} en los últimos ${daysLabel}. Promedio ${model.dailyAverage} ${model.unit}.`;
  });
}
