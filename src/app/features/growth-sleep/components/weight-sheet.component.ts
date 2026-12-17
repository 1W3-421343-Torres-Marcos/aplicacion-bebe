import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { validateWeightRecordInput } from '../../../domain/growth-sleep/growth-sleep.calculator';
import { formatWeightKgEs } from '../../../domain/growth-sleep/growth-sleep.formatter';
import {
  WeightRecord,
  WeightRecordInput,
} from '../../../domain/growth-sleep/growth-sleep.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import { parseDateTimeLocalMs, toDateTimeLocalValue } from './growth-sleep-time.util';

export interface WeightSavedEvent {
  readonly existingId?: string;
  readonly input: WeightRecordInput;
}

@Component({
  selector: 'app-weight-sheet',
  standalone: true,
  imports: [BottomSheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-bottom-sheet
      [open]="open()"
      [title]="sheetTitle()"
      (closed)="closed.emit()"
    >
      <div class="space-y-4 max-h-[75vh] overflow-y-auto pr-0.5">
        <div class="space-y-1.5">
          <label for="weight-measured-at" class="block text-sm font-semibold text-primary">
            Fecha y hora del pesaje
          </label>
          <input
            id="weight-measured-at"
            type="datetime-local"
            [value]="measuredAtText()"
            (input)="onTimeInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <label for="weight-grams-input" class="block text-sm font-semibold text-primary">
            Peso en gramos (entero)
          </label>
          <input
            id="weight-grams-input"
            type="number"
            inputmode="numeric"
            min="1"
            max="30000"
            step="1"
            [value]="gramsText()"
            (input)="onGramsInput($event)"
            placeholder="Ej: 3250"
            class="w-full min-h-[52px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-lg font-bold tabular-nums"
          />
          @if (kgPreview()) {
            <p class="text-xs font-medium text-muted tabular-nums">
              Equivalente: {{ kgPreview() }}
            </p>
          }
        </div>

        <div class="space-y-1.5">
          <label for="weight-notes" class="block text-sm font-semibold text-primary">
            Notas (opcional)
          </label>
          <input
            id="weight-notes"
            type="text"
            maxlength="300"
            [value]="notesText()"
            (input)="onNotesInput($event)"
            placeholder="Ej: balanza pediátrica sin pañal"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base"
          />
        </div>

        @if (errorMsg()) {
          <p role="alert" class="text-xs font-semibold text-discomfort">
            {{ errorMsg() }}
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
            class="min-h-[52px] rounded-2xl bg-growth text-primary font-bold text-sm"
          >
            Guardar peso
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class WeightSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingRecord = input<WeightRecord | null>(null);
  readonly closed = output<void>();
  readonly saved = output<WeightSavedEvent>();

  protected readonly measuredAtText = signal<string>('');
  protected readonly gramsText = signal<string>('');
  protected readonly notesText = signal<string>('');
  protected readonly errorMsg = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingRecord() ? 'Editar peso' : 'Registrar peso',
  );

  protected readonly kgPreview = computed(() => {
    const parsed = Number(this.gramsText());
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 30_000) {
      return null;
    }
    return formatWeightKgEs(parsed);
  });

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const existing = this.editingRecord();
      this.errorMsg.set(null);
      if (existing) {
        this.measuredAtText.set(toDateTimeLocalValue(existing.measuredAt));
        this.gramsText.set(String(existing.weightGrams));
        this.notesText.set(existing.notes ?? '');
      } else {
        this.measuredAtText.set(toDateTimeLocalValue(Date.now()));
        this.gramsText.set('');
        this.notesText.set('');
      }
    });
  }

  protected onTimeInput(event: Event): void {
    this.measuredAtText.set((event.target as HTMLInputElement).value);
  }

  protected onGramsInput(event: Event): void {
    this.gramsText.set((event.target as HTMLInputElement).value);
  }

  protected onNotesInput(event: Event): void {
    this.notesText.set((event.target as HTMLInputElement).value);
  }

  protected submit(): void {
    const measuredAt = parseDateTimeLocalMs(this.measuredAtText());
    const weightGrams = Number(this.gramsText().trim());
    const notes = this.notesText();

    const validation = validateWeightRecordInput({
      measuredAt,
      weightGrams,
      notes,
    });
    if (!validation.valid) {
      this.errorMsg.set(validation.error);
      return;
    }

    this.saved.emit({
      existingId: this.editingRecord()?.id,
      input: validation.normalized,
    });
  }
}
