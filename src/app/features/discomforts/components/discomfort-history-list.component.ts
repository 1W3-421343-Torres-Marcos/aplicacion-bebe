import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  formatAffectedSideEs,
  formatSeverityEs,
  formatSymptomTypeEs,
} from '../../../domain/discomforts/discomforts.formatter';
import {
  DiscomfortGroupSummary,
  MaternalDiscomfort,
} from '../../../domain/discomforts/discomforts.model';

interface DiscomfortRowView {
  readonly record: MaternalDiscomfort;
  readonly timeLabel: string;
  readonly symptomLabel: string;
  readonly sideLabel: string;
  readonly severityLabel: string;
}

interface DiscomfortGroupView {
  readonly label: string;
  readonly count: number;
  readonly maxSeverityLabel: string;
}

function formatTimestamp(timestampMs: number, nowMs: number): string {
  const d = new Date(timestampMs);
  const now = new Date(nowMs);
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (isToday) {
    return `Hoy ${hh}:${mm}`;
  }
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo} ${hh}:${mm}`;
}

@Component({
  selector: 'app-discomfort-history-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (groupedViews().length > 0) {
      <div class="mb-3 flex flex-wrap gap-2">
        @for (group of groupedViews(); track group.label) {
          <span class="px-3 py-1.5 rounded-xl bg-app border border-discomfort text-xs font-semibold text-primary">
            {{ group.label }} · {{ group.count }}× (máx. {{ group.maxSeverityLabel }})
          </span>
        }
      </div>
    }

    @if (rows().length === 0) {
      <p class="text-sm text-muted">
        Sin molestias maternas registradas.
      </p>
    } @else {
      <ul class="space-y-2.5">
        @for (item of rows(); track item.record.id) {
          <li class="rounded-2xl bg-app border border-subtle p-3.5 flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm font-semibold text-primary tabular-nums">
                  {{ item.timeLabel }}
                </span>
                <span class="px-2.5 py-0.5 rounded-xl bg-card border border-discomfort text-xs font-semibold text-primary">
                  {{ item.symptomLabel }}
                </span>
                <span class="text-xs text-muted">
                  {{ item.sideLabel }} · {{ item.severityLabel }}
                </span>
              </div>
              @if (item.record.note) {
                <p class="text-xs text-muted break-words">{{ item.record.note }}</p>
              }
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                (click)="editRequested.emit(item.record)"
                aria-label="Editar molestia"
                class="min-h-[48px] min-w-[48px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-primary"
              >
                Editar
              </button>
              <button
                type="button"
                (click)="deleteRequested.emit(item.record)"
                aria-label="Eliminar molestia"
                class="min-h-[48px] min-w-[48px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-discomfort"
              >
                Borrar
              </button>
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class DiscomfortHistoryListComponent {
  readonly records = input.required<readonly MaternalDiscomfort[]>();
  readonly grouped = input<readonly DiscomfortGroupSummary[]>([]);
  readonly nowMs = input.required<number>();

  readonly editRequested = output<MaternalDiscomfort>();
  readonly deleteRequested = output<MaternalDiscomfort>();

  protected readonly groupedViews = computed<DiscomfortGroupView[]>(() =>
    this.grouped().map((item) => ({
      label: `${formatSymptomTypeEs(item.symptomType)} (${formatAffectedSideEs(item.affectedSide)})`,
      count: item.count,
      maxSeverityLabel: formatSeverityEs(item.maxSeverity),
    })),
  );

  protected readonly rows = computed<DiscomfortRowView[]>(() => {
    const now = this.nowMs();
    return this.records().map((record) => ({
      record,
      timeLabel: formatTimestamp(record.recordedAt, now),
      symptomLabel: formatSymptomTypeEs(record.symptomType),
      sideLabel: formatAffectedSideEs(record.affectedSide),
      severityLabel: formatSeverityEs(record.severity),
    }));
  });
}
