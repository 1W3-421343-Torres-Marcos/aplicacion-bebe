import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  calculateSessionMetrics,
  sortSegmentsChronologically,
} from '../../../domain/breastfeeding/breastfeeding.calculator';
import {
  formatDurationShortEs,
  formatSideShortEs,
} from '../../../domain/breastfeeding/breastfeeding.formatter';
import { NursingSession } from '../../../domain/breastfeeding/breastfeeding.model';

interface NursingHistoryRowView {
  readonly session: NursingSession;
  readonly timeLabel: string;
  readonly pathLabel: string;
  readonly durationLabel: string;
}

function formatSessionTimestamp(timestampMs: number, nowMs: number): string {
  const date = new Date(timestampMs);
  const now = new Date(nowMs);
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  if (isToday) {
    return `Hoy ${hh}:${mm}`;
  }

  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo} ${hh}:${mm}`;
}

@Component({
  selector: 'app-nursing-history-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length === 0) {
      <p class="text-sm text-muted">
        Aún no hay tomas registradas.
      </p>
    } @else {
      <ul class="space-y-2.5">
        @for (item of rows(); track item.session.id) {
          <li class="rounded-2xl bg-app border border-subtle p-3.5 flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm font-semibold text-primary tabular-nums">
                  {{ item.timeLabel }}
                </span>
                <span class="px-2.5 py-0.5 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary">
                  {{ item.pathLabel }}
                </span>
                <span class="text-sm font-bold text-primary tabular-nums">
                  {{ item.durationLabel }}
                </span>
              </div>
              @if (item.session.notes) {
                <p class="text-xs text-muted break-words">{{ item.session.notes }}</p>
              }
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                (click)="editRequested.emit(item.session)"
                aria-label="Editar toma"
                class="min-h-[48px] min-w-[48px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-primary"
              >
                Editar
              </button>
              <button
                type="button"
                (click)="deleteRequested.emit(item.session)"
                aria-label="Eliminar toma"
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
export class NursingHistoryListComponent {
  readonly sessions = input.required<readonly NursingSession[]>();
  readonly nowMs = input.required<number>();
  readonly maxItems = input<number | null>(null);

  readonly editRequested = output<NursingSession>();
  readonly deleteRequested = output<NursingSession>();

  protected readonly rows = computed<NursingHistoryRowView[]>(() => {
    const completed = this.sessions().filter((s) => s.endedAt !== null);
    const limit = this.maxItems();
    const slice = limit !== null ? completed.slice(0, limit) : completed;
    const now = this.nowMs();

    return slice.map((session) => {
      const ordered = sortSegmentsChronologically(session.segments);
      const pathLabel =
        ordered.length > 0
          ? ordered.map((seg) => formatSideShortEs(seg.side)).join(' → ')
          : 'Sin detalle';
      const metrics = calculateSessionMetrics(session, now);

      return {
        session,
        timeLabel: formatSessionTimestamp(session.startedAt, now),
        pathLabel,
        durationLabel: formatDurationShortEs(metrics.totalDurationMs),
      };
    });
  });
}
