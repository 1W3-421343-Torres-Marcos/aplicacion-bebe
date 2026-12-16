import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import {
  sanitizeStoolColorForType,
  validateAndNormalizeDiaperInput,
} from '../../../domain/diapers/diapers.calculator';
import {
  DiaperAmount,
  DiaperChange,
  DiaperChangeInput,
  DiaperType,
  StoolColor,
} from '../../../domain/diapers/diapers.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import {
  QuickChipGroupComponent,
  QuickChipOption,
} from '../../../shared/components/quick-chip-group/quick-chip-group.component';

export interface DiaperSavedEvent {
  readonly existingId?: string;
  readonly input: DiaperChangeInput;
}

const TYPE_OPTIONS: readonly QuickChipOption[] = [
  { value: 'wet', label: 'Pis' },
  { value: 'dirty', label: 'Caca' },
  { value: 'both', label: 'Ambos' },
];

const AMOUNT_OPTIONS: readonly QuickChipOption[] = [
  { value: 'light', label: 'Poco' },
  { value: 'medium', label: 'Normal' },
  { value: 'heavy', label: 'Abundante' },
];

const STOOL_OPTIONS: readonly QuickChipOption[] = [
  { value: 'meconium', label: 'Meconio' },
  { value: 'transitional', label: 'Transición' },
  { value: 'mustard_yellow', label: 'Amarillo mostaza' },
  { value: 'alert', label: 'Alerta' },
];

function toDateTimeLocalValue(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-diaper-sheet',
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
          <label for="diaper-time" class="block text-sm font-semibold text-primary">
            Fecha y hora
          </label>
          <input
            id="diaper-time"
            type="datetime-local"
            [value]="timeText()"
            (input)="onTimeInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Tipo</span>
          <app-quick-chip-group
            ariaLabel="Tipo de pañal"
            [options]="typeOptions"
            [selected]="diaperType()"
            (selectedChange)="onTypeSelected($event)"
          />
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-sm font-semibold text-primary">Cantidad (opcional)</span>
            @if (amount() !== null) {
              <button
                type="button"
                (click)="amount.set(null)"
                class="text-xs text-muted underline"
              >
                Limpiar
              </button>
            }
          </div>
          <app-quick-chip-group
            ariaLabel="Cantidad orientativa"
            [options]="amountOptions"
            [selected]="amount()"
            (selectedChange)="onAmountSelected($event)"
          />
        </div>

        @if (diaperType() !== 'wet') {
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-sm font-semibold text-primary">Color / consistencia (opcional)</span>
              @if (stoolColor() !== null) {
                <button
                  type="button"
                  (click)="stoolColor.set(null)"
                  class="text-xs text-muted underline"
                >
                  Limpiar
                </button>
              }
            </div>
            <app-quick-chip-group
              ariaLabel="Color de deposición"
              [options]="stoolOptions"
              [selected]="stoolColor()"
              (selectedChange)="onStoolSelected($event)"
            />
          </div>
        }

        <div class="space-y-1.5">
          <label for="diaper-notes" class="block text-sm font-semibold text-primary">
            Notas (opcional)
          </label>
          <textarea
            id="diaper-notes"
            rows="2"
            maxlength="300"
            [value]="notesText()"
            (input)="onNotesInput($event)"
            placeholder="Ej: abundante, grumos normales"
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
            class="min-h-[52px] rounded-2xl bg-diapers text-primary font-bold text-sm"
          >
            Guardar pañal
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class DiaperSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingChange = input<DiaperChange | null>(null);
  readonly closed = output<void>();
  readonly saved = output<DiaperSavedEvent>();

  protected readonly typeOptions = TYPE_OPTIONS;
  protected readonly amountOptions = AMOUNT_OPTIONS;
  protected readonly stoolOptions = STOOL_OPTIONS;

  protected readonly timeText = signal<string>(toDateTimeLocalValue(Date.now()));
  protected readonly diaperType = signal<DiaperType>('wet');
  protected readonly amount = signal<DiaperAmount | null>(null);
  protected readonly stoolColor = signal<StoolColor | null>(null);
  protected readonly notesText = signal<string>('');
  protected readonly errorText = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingChange() ? 'Editar pañal' : 'Registrar pañal con detalle',
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const editing = this.editingChange();
      this.errorText.set(null);

      if (!editing) {
        this.timeText.set(toDateTimeLocalValue(Date.now()));
        this.diaperType.set('wet');
        this.amount.set(null);
        this.stoolColor.set(null);
        this.notesText.set('');
        return;
      }

      this.timeText.set(toDateTimeLocalValue(editing.changedAt));
      this.diaperType.set(editing.type);
      this.amount.set(editing.amount);
      this.stoolColor.set(editing.stoolColor);
      this.notesText.set(editing.notes ?? '');
    });
  }

  protected onTimeInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.timeText.set(target.value);
  }

  protected onTypeSelected(value: string): void {
    if (value === 'wet' || value === 'dirty' || value === 'both') {
      this.diaperType.set(value);
      this.stoolColor.set(sanitizeStoolColorForType(value, this.stoolColor()));
    }
  }

  protected onAmountSelected(value: string): void {
    if (value === 'light' || value === 'medium' || value === 'heavy') {
      this.amount.set(this.amount() === value ? null : value);
    }
  }

  protected onStoolSelected(value: string): void {
    if (
      value === 'meconium' ||
      value === 'transitional' ||
      value === 'mustard_yellow' ||
      value === 'alert'
    ) {
      this.stoolColor.set(this.stoolColor() === value ? null : value);
    }
  }

  protected onNotesInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.notesText.set(target.value);
  }

  protected submit(): void {
    const parsedTime = new Date(this.timeText()).getTime();
    if (!Number.isFinite(parsedTime) || parsedTime <= 0) {
      this.errorText.set('Ingresá una fecha y hora válida.');
      return;
    }

    const candidate: DiaperChangeInput = {
      changedAt: parsedTime,
      type: this.diaperType(),
      amount: this.amount(),
      stoolColor: sanitizeStoolColorForType(this.diaperType(), this.stoolColor()),
      notes: this.notesText(),
    };

    const result = validateAndNormalizeDiaperInput(candidate);
    if (!result.valid) {
      this.errorText.set(result.error);
      return;
    }

    const editing = this.editingChange();
    this.saved.emit(
      editing ? { existingId: editing.id, input: result.normalized } : { input: result.normalized },
    );
  }
}
