import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  formatExpiryRemainingEs,
  formatExtractionSideEs,
  formatLotStatusEs,
  formatStorageLocationEs,
} from '../../../domain/milk-bank/milk-bank.formatter';
import { EvaluatedMilkLot, MilkExtraction } from '../../../domain/milk-bank/milk-bank.model';

interface LotRowView {
  readonly lot: EvaluatedMilkLot;
  readonly fifoOrderLabel: string | null;
  readonly extractedDateLabel: string;
  readonly locationLabel: string;
  readonly sideLabel: string;
  readonly expiryLabel: string;
  readonly statusLabel: string;
  readonly canThaw: boolean;
  readonly isWarning: boolean;
}

function formatDateTime(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-milk-inventory-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length === 0) {
      <p class="text-sm text-muted">
        No hay lotes guardados en heladera o freezer con stock disponible.
      </p>
    } @else {
      <ul class="space-y-3">
        @for (item of rows(); track item.lot.extraction.id) {
          <li
            class="rounded-2xl bg-app border p-3.5 space-y-2.5"
            [class]="
              item.fifoOrderLabel === '#1 Usar primero'
                ? 'border-2 border-milk'
                : item.isWarning
                  ? 'border-discomfort'
                  : 'border-subtle'
            "
          >
            <div class="flex items-start justify-between gap-2">
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  @if (item.fifoOrderLabel) {
                    <span class="px-2.5 py-0.5 rounded-xl bg-milk text-primary text-xs font-bold">
                      {{ item.fifoOrderLabel }}
                    </span>
                  }
                  <span class="text-sm font-bold text-primary tabular-nums">
                    {{ item.lot.remainingMl }} / {{ item.lot.extraction.volumeMl }} ml
                  </span>
                  <span class="px-2 py-0.5 rounded-xl bg-card border border-subtle text-xs text-primary">
                    {{ item.locationLabel }}
                  </span>
                </div>
                <p class="text-xs text-muted tabular-nums">
                  Extraída: {{ item.extractedDateLabel }} · {{ item.sideLabel }}
                </p>
                <p
                  class="text-xs font-medium"
                  [class]="item.isWarning ? 'text-discomfort' : 'text-muted'"
                >
                  {{ item.expiryLabel }} · {{ item.statusLabel }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              @if (item.canThaw) {
                <button
                  type="button"
                  (click)="thawRequested.emit(item.lot.extraction)"
                  class="min-h-[44px] px-3 rounded-xl bg-card border border-milk text-xs font-semibold text-primary"
                >
                  Descongelar (24 h)
                </button>
              }
              <button
                type="button"
                (click)="editRequested.emit(item.lot.extraction)"
                class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary"
              >
                Editar
              </button>
              <button
                type="button"
                (click)="discardRequested.emit(item.lot.extraction)"
                class="min-h-[44px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-discomfort"
              >
                Descartar
              </button>
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class MilkInventoryListComponent {
  readonly lots = input.required<readonly EvaluatedMilkLot[]>();

  readonly thawRequested = output<MilkExtraction>();
  readonly editRequested = output<MilkExtraction>();
  readonly discardRequested = output<MilkExtraction>();

  protected readonly rows = computed<LotRowView[]>(() => {
    let selectableIdx = 0;

    return this.lots().map((lot) => {
      let fifoOrderLabel: string | null = null;
      if (lot.isSelectableForFifo) {
        selectableIdx += 1;
        fifoOrderLabel = selectableIdx === 1 ? '#1 Usar primero' : `#${selectableIdx} FIFO`;
      }

      return {
        lot,
        fifoOrderLabel,
        extractedDateLabel: formatDateTime(lot.extraction.startedAt),
        locationLabel: formatStorageLocationEs(
          lot.extraction.storageLocation,
          lot.extraction.thawedAt,
        ),
        sideLabel: formatExtractionSideEs(lot.extraction.side),
        expiryLabel: formatExpiryRemainingEs(lot.timeUntilExpiryMs),
        statusLabel: formatLotStatusEs(lot.status),
        canThaw:
          lot.isSelectableForFifo &&
          lot.extraction.storageLocation === 'freezer' &&
          lot.extraction.thawedAt === null,
        isWarning: lot.status === 'expired' || lot.status === 'expiring_soon',
      };
    });
  });
}
