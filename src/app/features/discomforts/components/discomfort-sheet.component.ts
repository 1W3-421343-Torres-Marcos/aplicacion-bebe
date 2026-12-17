import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { validateDiscomfortInput } from '../../../domain/discomforts/discomforts.calculator';
import {
  AffectedSide,
  DiscomfortSeverity,
  DiscomfortSymptomType,
  MaternalDiscomfort,
  MaternalDiscomfortInput,
} from '../../../domain/discomforts/discomforts.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import {
  QuickChipGroupComponent,
  QuickChipOption,
} from '../../../shared/components/quick-chip-group/quick-chip-group.component';

export interface DiscomfortSavedEvent {
  readonly existingId?: string;
  readonly input: MaternalDiscomfortInput;
}

const SYMPTOM_OPTIONS: readonly QuickChipOption[] = [
  { value: 'latch_pain', label: 'Dolor al agarre' },
  { value: 'cracks', label: 'Grietas' },
  { value: 'engorgement', label: 'Durezas' },
  { value: 'redness', label: 'Enrojecimiento' },
  { value: 'other', label: 'Otro' },
];

const SIDE_OPTIONS: readonly QuickChipOption[] = [
  { value: 'left', label: 'Izquierdo' },
  { value: 'right', label: 'Derecho' },
  { value: 'both', label: 'Ambos' },
];

const SEVERITY_OPTIONS: readonly QuickChipOption[] = [
  { value: 'mild', label: 'Leve' },
  { value: 'moderate', label: 'Moderada' },
  { value: 'high', label: 'Alta' },
];

function toDateTimeLocalValue(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-discomfort-sheet',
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
          <label for="discomfort-time" class="block text-sm font-semibold text-primary">
            Fecha y hora
          </label>
          <input
            id="discomfort-time"
            type="datetime-local"
            [value]="timeText()"
            (input)="onTimeInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Molestia</span>
          <app-quick-chip-group
            ariaLabel="Tipo de molestia"
            [options]="symptomOptions"
            [selected]="symptomType()"
            (selectedChange)="onSymptomSelected($event)"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Pecho afectado</span>
          <app-quick-chip-group
            ariaLabel="Pecho afectado"
            [options]="sideOptions"
            [selected]="affectedSide()"
            (selectedChange)="onSideSelected($event)"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Intensidad</span>
          <app-quick-chip-group
            ariaLabel="Intensidad de molestia"
            [options]="severityOptions"
            [selected]="severity()"
            (selectedChange)="onSeveritySelected($event)"
          />
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label for="discomfort-note" class="block text-sm font-semibold text-primary">
              Nota breve (opcional)
            </label>
            <span class="text-xs text-muted tabular-nums">
              {{ noteText().length }}/200
            </span>
          </div>
          <textarea
            id="discomfort-note"
            rows="2"
            maxlength="200"
            [value]="noteText()"
            (input)="onNoteInput($event)"
            placeholder="Ej: molestia al inicio, bajó con calor local"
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
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Guardar molestia
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class DiscomfortSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingRecord = input<MaternalDiscomfort | null>(null);
  readonly closed = output<void>();
  readonly saved = output<DiscomfortSavedEvent>();

  protected readonly symptomOptions = SYMPTOM_OPTIONS;
  protected readonly sideOptions = SIDE_OPTIONS;
  protected readonly severityOptions = SEVERITY_OPTIONS;

  protected readonly timeText = signal<string>(toDateTimeLocalValue(Date.now()));
  protected readonly symptomType = signal<DiscomfortSymptomType>('latch_pain');
  protected readonly affectedSide = signal<AffectedSide>('left');
  protected readonly severity = signal<DiscomfortSeverity>('mild');
  protected readonly noteText = signal<string>('');
  protected readonly errorText = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingRecord() ? 'Editar molestia' : 'Registrar molestia',
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const editing = this.editingRecord();
      this.errorText.set(null);

      if (!editing) {
        this.timeText.set(toDateTimeLocalValue(Date.now()));
        this.symptomType.set('latch_pain');
        this.affectedSide.set('left');
        this.severity.set('mild');
        this.noteText.set('');
        return;
      }

      this.timeText.set(toDateTimeLocalValue(editing.recordedAt));
      this.symptomType.set(editing.symptomType);
      this.affectedSide.set(editing.affectedSide);
      this.severity.set(editing.severity);
      this.noteText.set(editing.note ?? '');
    });
  }

  protected onTimeInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.timeText.set(target.value);
  }

  protected onSymptomSelected(value: string): void {
    if (
      value === 'latch_pain' ||
      value === 'cracks' ||
      value === 'engorgement' ||
      value === 'redness' ||
      value === 'other'
    ) {
      this.symptomType.set(value);
    }
  }

  protected onSideSelected(value: string): void {
    if (value === 'left' || value === 'right' || value === 'both') {
      this.affectedSide.set(value);
    }
  }

  protected onSeveritySelected(value: string): void {
    if (value === 'mild' || value === 'moderate' || value === 'high') {
      this.severity.set(value);
    }
  }

  protected onNoteInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.noteText.set(target.value);
  }

  protected submit(): void {
    const parsedTime = new Date(this.timeText()).getTime();
    if (!Number.isFinite(parsedTime) || parsedTime <= 0) {
      this.errorText.set('Ingresá una fecha y hora válida.');
      return;
    }

    const candidate: MaternalDiscomfortInput = {
      recordedAt: parsedTime,
      symptomType: this.symptomType(),
      affectedSide: this.affectedSide(),
      severity: this.severity(),
      note: this.noteText(),
    };

    const result = validateDiscomfortInput(candidate);
    if (!result.valid) {
      this.errorText.set(result.error);
      return;
    }

    const editing = this.editingRecord();
    this.saved.emit(
      editing ? { existingId: editing.id, input: result.normalized } : { input: result.normalized },
    );
  }
}
