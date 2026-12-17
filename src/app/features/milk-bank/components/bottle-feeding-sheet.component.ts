import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { validateBottleFeedingInput } from '../../../domain/milk-bank/milk-bank.calculator';
import {
  BottleFeeding,
  BottleFeedingInput,
  BottleSource,
} from '../../../domain/milk-bank/milk-bank.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import {
  QuickChipGroupComponent,
  QuickChipOption,
} from '../../../shared/components/quick-chip-group/quick-chip-group.component';
import { MilkBankService } from '../services/milk-bank.service';

export interface BottleFeedingSavedEvent {
  readonly existingId?: string;
  readonly input: BottleFeedingInput;
}

const SOURCE_OPTIONS: readonly QuickChipOption[] = [
  { value: 'expressed_milk', label: 'Leche materna (FIFO)' },
  { value: 'formula', label: 'Fórmula' },
];

const VOLUME_PRESETS: readonly number[] = [30, 60, 90, 120];

function toDateTimeLocalValue(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-bottle-feeding-sheet',
  standalone: true,
  imports: [BottomSheetComponent, QuickChipGroupComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-bottom-sheet
      [open]="open()"
      [title]="sheetTitle()"
      (closed)="closed.emit()"
    >
      <div class="space-y-4 max-h-[75vh] overflow-y-auto pr-0.5">
        <div class="space-y-1.5">
          <label for="bottle-time" class="block text-sm font-semibold text-primary">
            Fecha y hora
          </label>
          <input
            id="bottle-time"
            type="datetime-local"
            [value]="fedTimeText()"
            (input)="onTimeInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Contenido</span>
          <app-quick-chip-group
            ariaLabel="Origen de la mamadera"
            [options]="sourceOptions"
            [selected]="source()"
            (selectedChange)="onSourceSelected($event)"
          />
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <label for="bottle-volume" class="text-sm font-semibold text-primary">
              Volumen (ml)
            </label>
            <span class="text-sm font-bold text-primary tabular-nums">
              {{ volumeMl() }} ml
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            @for (preset of volumePresets; track preset) {
              <button
                type="button"
                (click)="volumeMl.set(preset)"
                class="min-h-[48px] px-3.5 rounded-2xl border text-sm font-semibold tabular-nums"
                [class]="
                  volumeMl() === preset
                    ? 'bg-app border-2 border-milk text-primary'
                    : 'bg-card border-subtle text-muted'
                "
              >
                {{ preset }} ml
              </button>
            }
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="adjustVolume(-10)"
              class="min-h-[48px] min-w-[48px] rounded-2xl border border-subtle bg-app text-primary text-sm font-bold"
            >
              -10
            </button>
            <input
              id="bottle-volume"
              type="number"
              min="1"
              step="1"
              [value]="volumeMl()"
              (input)="onVolumeInput($event)"
              class="flex-1 min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-center text-primary font-bold tabular-nums"
            />
            <button
              type="button"
              (click)="adjustVolume(10)"
              class="min-h-[48px] min-w-[48px] rounded-2xl border border-subtle bg-app text-primary text-sm font-bold"
            >
              +10
            </button>
          </div>
        </div>

        @if (source() === 'expressed_milk') {
          <div
            class="rounded-2xl bg-app border p-3 text-xs"
            [class]="fifoPreview().ok ? 'border-milk text-primary' : 'border-discomfort text-discomfort'"
          >
            @if (fifoPreview().ok) {
              <span>
                Se descontará en orden FIFO de {{ fifoSliceCount() }} lote(s) vigente(s).
              </span>
            } @else {
              <span>{{ fifoErrorText() }}</span>
            }
          </div>
        }

        <div class="space-y-1.5">
          <label for="bottle-notes" class="block text-sm font-semibold text-primary">
            Notas (opcional)
          </label>
          <textarea
            id="bottle-notes"
            rows="2"
            maxlength="300"
            [value]="notesText()"
            (input)="onNotesInput($event)"
            placeholder="Ej: tomó toda la mamadera"
            class="w-full p-3 rounded-2xl bg-app border border-subtle text-primary text-sm"
          ></textarea>
        </div>

        @if (errorText()) {
          <p class="text-sm font-medium text-discomfort" role="alert">
            {{ errorText() }}
          </p>
        }

        <div class="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            (click)="closed.emit()"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="submit()"
            class="min-h-[52px] rounded-2xl bg-milk text-primary font-bold text-sm"
          >
            Guardar mamadera
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class BottleFeedingSheetComponent {
  private readonly milkBank = inject(MilkBankService);

  readonly open = input<boolean>(false);
  readonly editingBottle = input<BottleFeeding | null>(null);
  readonly closed = output<void>();
  readonly saved = output<BottleFeedingSavedEvent>();

  protected readonly sourceOptions = SOURCE_OPTIONS;
  protected readonly volumePresets = VOLUME_PRESETS;

  protected readonly fedTimeText = signal<string>(toDateTimeLocalValue(Date.now()));
  protected readonly source = signal<BottleSource>('expressed_milk');
  protected readonly volumeMl = signal<number>(60);
  protected readonly notesText = signal<string>('');
  protected readonly errorText = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingBottle() ? 'Editar mamadera' : 'Registrar toma en mamadera',
  );

  protected readonly fifoPreview = computed(() =>
    this.milkBank.previewFifoAllocation(
      this.volumeMl(),
      this.editingBottle()?.id,
    ),
  );

  protected readonly fifoSliceCount = computed(() => {
    const preview = this.fifoPreview();
    return preview.ok ? preview.allocations.length : 0;
  });

  protected readonly fifoErrorText = computed(() => {
    const preview = this.fifoPreview();
    return preview.ok ? '' : preview.error;
  });

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const editing = this.editingBottle();
      this.errorText.set(null);

      if (!editing) {
        this.fedTimeText.set(toDateTimeLocalValue(Date.now()));
        this.source.set('expressed_milk');
        this.volumeMl.set(60);
        this.notesText.set('');
        return;
      }

      this.fedTimeText.set(toDateTimeLocalValue(editing.fedAt));
      this.source.set(editing.source);
      this.volumeMl.set(editing.volumeMl);
      this.notesText.set(editing.notes ?? '');
    });
  }

  protected onTimeInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.fedTimeText.set(target.value);
  }

  protected onSourceSelected(value: string): void {
    if (value === 'expressed_milk' || value === 'formula') {
      this.source.set(value);
    }
  }

  protected adjustVolume(delta: number): void {
    this.volumeMl.update((prev) => Math.max(5, prev + delta));
  }

  protected onVolumeInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    const parsed = Math.floor(Number(target.value));
    this.volumeMl.set(Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
  }

  protected onNotesInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.notesText.set(target.value);
  }

  protected submit(): void {
    const fedAt = new Date(this.fedTimeText()).getTime();
    if (!Number.isFinite(fedAt) || fedAt <= 0) {
      this.errorText.set('Ingresá una fecha y hora válida.');
      return;
    }

    const candidate: BottleFeedingInput = {
      fedAt,
      source: this.source(),
      volumeMl: this.volumeMl(),
      notes: this.notesText(),
    };

    const result = validateBottleFeedingInput(candidate);
    if (!result.valid) {
      this.errorText.set(result.error);
      return;
    }

    if (result.normalized.source === 'expressed_milk') {
      const preview = this.fifoPreview();
      if (!preview.ok) {
        this.errorText.set(preview.error);
        return;
      }
    }

    const editing = this.editingBottle();
    this.saved.emit(
      editing ? { existingId: editing.id, input: result.normalized } : { input: result.normalized },
    );
  }
}
