import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { validateMilkExtractionInput } from '../../../domain/milk-bank/milk-bank.calculator';
import {
  ExtractionSide,
  MilkExtraction,
  MilkExtractionInput,
  MilkStorageLocation,
} from '../../../domain/milk-bank/milk-bank.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import {
  QuickChipGroupComponent,
  QuickChipOption,
} from '../../../shared/components/quick-chip-group/quick-chip-group.component';

export interface ExtractionSavedEvent {
  readonly existingId?: string;
  readonly input: MilkExtractionInput;
}

const SIDE_OPTIONS: readonly QuickChipOption[] = [
  { value: 'left', label: 'Izquierdo' },
  { value: 'right', label: 'Derecho' },
  { value: 'both', label: 'Ambos' },
];

const LOCATION_OPTIONS: readonly QuickChipOption[] = [
  { value: 'fridge', label: 'Heladera' },
  { value: 'freezer', label: 'Freezer' },
  { value: 'immediate', label: 'Consumo inmediato' },
];

const VOLUME_PRESETS: readonly number[] = [30, 60, 90, 120];
const MIN_MS = 60_000;

function toDateTimeLocalValue(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-extraction-sheet',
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
          <label for="ext-time" class="block text-sm font-semibold text-primary">
            Fecha y hora de extracción
          </label>
          <input
            id="ext-time"
            type="datetime-local"
            [value]="startTimeText()"
            (input)="onTimeInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Lado</span>
          <app-quick-chip-group
            ariaLabel="Lado de extracción"
            [options]="sideOptions"
            [selected]="side()"
            (selectedChange)="onSideSelected($event)"
          />
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <label for="ext-volume" class="text-sm font-semibold text-primary">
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
              id="ext-volume"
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

        <div class="space-y-1.5">
          <label for="ext-duration" class="block text-sm font-semibold text-primary">
            Duración opcional (minutos)
          </label>
          <input
            id="ext-duration"
            type="number"
            min="0"
            step="1"
            [value]="durationMinutes()"
            (input)="onDurationInput($event)"
            placeholder="0 si no querés registrar duración"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-sm tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Destino</span>
          <app-quick-chip-group
            ariaLabel="Destino de guardado"
            [options]="locationOptions"
            [selected]="storageLocation()"
            (selectedChange)="onLocationSelected($event)"
          />
        </div>

        <div class="space-y-1.5">
          <label for="ext-notes" class="block text-sm font-semibold text-primary">
            Notas (opcional)
          </label>
          <textarea
            id="ext-notes"
            rows="2"
            maxlength="300"
            [value]="notesText()"
            (input)="onNotesInput($event)"
            placeholder="Ej: etiqueta frasco #3"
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
            Guardar extracción
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class ExtractionSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingExtraction = input<MilkExtraction | null>(null);
  readonly closed = output<void>();
  readonly saved = output<ExtractionSavedEvent>();

  protected readonly sideOptions = SIDE_OPTIONS;
  protected readonly locationOptions = LOCATION_OPTIONS;
  protected readonly volumePresets = VOLUME_PRESETS;

  protected readonly startTimeText = signal<string>(toDateTimeLocalValue(Date.now()));
  protected readonly side = signal<ExtractionSide>('both');
  protected readonly volumeMl = signal<number>(60);
  protected readonly durationMinutes = signal<number>(0);
  protected readonly storageLocation = signal<MilkStorageLocation>('fridge');
  protected readonly notesText = signal<string>('');
  protected readonly errorText = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingExtraction() ? 'Editar extracción' : 'Registrar extracción',
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const editing = this.editingExtraction();
      this.errorText.set(null);

      if (!editing) {
        this.startTimeText.set(toDateTimeLocalValue(Date.now()));
        this.side.set('both');
        this.volumeMl.set(60);
        this.durationMinutes.set(0);
        this.storageLocation.set('fridge');
        this.notesText.set('');
        return;
      }

      this.startTimeText.set(toDateTimeLocalValue(editing.startedAt));
      this.side.set(editing.side);
      this.volumeMl.set(editing.volumeMl);
      const mins =
        editing.endedAt !== null
          ? Math.max(0, Math.round((editing.endedAt - editing.startedAt) / MIN_MS))
          : 0;
      this.durationMinutes.set(mins);
      this.storageLocation.set(editing.storageLocation);
      this.notesText.set(editing.notes ?? '');
    });
  }

  protected onTimeInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.startTimeText.set(target.value);
  }

  protected onSideSelected(value: string): void {
    if (value === 'left' || value === 'right' || value === 'both') {
      this.side.set(value);
    }
  }

  protected onLocationSelected(value: string): void {
    if (value === 'immediate' || value === 'fridge' || value === 'freezer') {
      this.storageLocation.set(value);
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

  protected onDurationInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    const parsed = Math.floor(Number(target.value));
    this.durationMinutes.set(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
  }

  protected onNotesInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.notesText.set(target.value);
  }

  protected submit(): void {
    const startedAt = new Date(this.startTimeText()).getTime();
    if (!Number.isFinite(startedAt) || startedAt <= 0) {
      this.errorText.set('Ingresá una fecha y hora válida.');
      return;
    }

    const editing = this.editingExtraction();
    const durationMin = this.durationMinutes();
    const endedAt = durationMin > 0 ? startedAt + durationMin * MIN_MS : null;

    const candidate: MilkExtractionInput = {
      startedAt,
      endedAt,
      side: this.side(),
      volumeMl: this.volumeMl(),
      storageLocation: this.storageLocation(),
      thawedAt: editing?.thawedAt ?? null,
      discardedAt: editing?.discardedAt ?? null,
      notes: this.notesText(),
    };

    const result = validateMilkExtractionInput(candidate);
    if (!result.valid) {
      this.errorText.set(result.error);
      return;
    }

    this.saved.emit(
      editing ? { existingId: editing.id, input: result.normalized } : { input: result.normalized },
    );
  }
}
