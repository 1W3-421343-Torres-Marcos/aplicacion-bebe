import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatBottleSourceEs } from '../../../domain/milk-bank/milk-bank.formatter';
import { BottleFeeding, MilkLotConsumption } from '../../../domain/milk-bank/milk-bank.model';

interface BottleRowView {
  readonly bottle: BottleFeeding;
  readonly timeLabel: string;
  readonly sourceLabel: string;
  readonly lotsCount: number;
}

function formatDateTime(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-bottle-history-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length === 0) {
      <p class="text-sm text-muted">
        Todavía no hay tomas en mamadera registradas.
      </p>
    } @else {
      <ul class="space-y-2.5">
        @for (item of rows(); track item.bottle.id) {
          <li class="rounded-2xl bg-app border border-subtle p-3.5 flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm font-semibold text-primary tabular-nums">
                  {{ item.timeLabel }}
                </span>
                <span class="px-2.5 py-0.5 rounded-xl bg-card border border-milk text-xs font-bold text-primary tabular-nums">
                  {{ item.bottle.volumeMl }} ml
                </span>
                <span class="text-xs text-muted">
                  {{ item.sourceLabel }}
                  @if (item.lotsCount > 0) {
                    · {{ item.lotsCount }} lote(s) FIFO
                  }
                </span>
              </div>
              @if (item.bottle.notes) {
                <p class="text-xs text-muted break-words">{{ item.bottle.notes }}</p>
              }
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                (click)="editRequested.emit(item.bottle)"
                class="min-h-[44px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-primary"
              >
                Editar
              </button>
              <button
                type="button"
                (click)="deleteRequested.emit(item.bottle)"
                class="min-h-[44px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-discomfort"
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
export class BottleHistoryListComponent {
  readonly feedings = input.required<readonly BottleFeeding[]>();
  readonly consumptions = input.required<readonly MilkLotConsumption[]>();

  readonly editRequested = output<BottleFeeding>();
  readonly deleteRequested = output<BottleFeeding>();

  protected readonly rows = computed<BottleRowView[]>(() => {
    const lotCountByBottle = new Map<string, number>();
    for (const item of this.consumptions()) {
      lotCountByBottle.set(
        item.bottleFeedingId,
        (lotCountByBottle.get(item.bottleFeedingId) ?? 0) + 1,
      );
    }

    return this.feedings().map((bottle) => ({
      bottle,
      timeLabel: formatDateTime(bottle.fedAt),
      sourceLabel: formatBottleSourceEs(bottle.source),
      lotsCount: lotCountByBottle.get(bottle.id) ?? 0,
    }));
  });
}
