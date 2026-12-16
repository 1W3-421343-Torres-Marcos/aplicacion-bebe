import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  formatDiaperAmountEs,
  formatDiaperTypeEs,
  formatStoolColorEs,
} from '../../../domain/diapers/diapers.formatter';
import { DiaperChange } from '../../../domain/diapers/diapers.model';

interface DiaperRowView {
  readonly change: DiaperChange;
  readonly timeLabel: string;
  readonly typeLabel: string;
  readonly amountLabel: string | null;
  readonly stoolLabel: string | null;
  readonly isAlert: boolean;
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
  selector: 'app-diaper-history-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length === 0) {
      <p class="text-sm text-muted">
        Todavía no hay pañales registrados.
      </p>
    } @else {
      <ul class="space-y-2.5">
        @for (item of rows(); track item.change.id) {
          <li class="rounded-2xl bg-app border border-subtle p-3.5 flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm font-semibold text-primary tabular-nums">
                  {{ item.timeLabel }}
                </span>
                <span class="px-2.5 py-0.5 rounded-xl bg-card border border-diapers text-xs font-semibold text-primary">
                  {{ item.typeLabel }}
                </span>
                @if (item.amountLabel) {
                  <span class="px-2 py-0.5 rounded-xl bg-card border border-subtle text-xs text-muted">
                    {{ item.amountLabel }}
                  </span>
                }
                @if (item.stoolLabel) {
                  <span
                    class="px-2 py-0.5 rounded-xl bg-card border text-xs font-medium"
                    [class]="
                      item.isAlert
                        ? 'border-discomfort text-discomfort'
                        : 'border-subtle text-muted'
                    "
                  >
                    {{ item.stoolLabel }}
                  </span>
                }
              </div>
              @if (item.change.notes) {
                <p class="text-xs text-muted break-words">{{ item.change.notes }}</p>
              }
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                (click)="editRequested.emit(item.change)"
                aria-label="Editar pañal"
                class="min-h-[48px] min-w-[48px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-primary"
              >
                Editar
              </button>
              <button
                type="button"
                (click)="deleteRequested.emit(item.change)"
                aria-label="Eliminar pañal"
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
export class DiaperHistoryListComponent {
  readonly changes = input.required<readonly DiaperChange[]>();
  readonly nowMs = input.required<number>();
  readonly maxItems = input<number | null>(null);

  readonly editRequested = output<DiaperChange>();
  readonly deleteRequested = output<DiaperChange>();

  protected readonly rows = computed<DiaperRowView[]>(() => {
    const limit = this.maxItems();
    const list = limit !== null ? this.changes().slice(0, limit) : this.changes();
    const now = this.nowMs();

    return list.map((change) => ({
      change,
      timeLabel: formatTimestamp(change.changedAt, now),
      typeLabel: formatDiaperTypeEs(change.type),
      amountLabel: change.amount ? formatDiaperAmountEs(change.amount) : null,
      stoolLabel: change.stoolColor ? formatStoolColorEs(change.stoolColor) : null,
      isAlert: change.stoolColor === 'alert',
    }));
  });
}
