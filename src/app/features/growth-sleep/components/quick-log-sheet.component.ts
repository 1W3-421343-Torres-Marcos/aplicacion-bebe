import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { validateQuickLogInput } from '../../../domain/growth-sleep/growth-sleep.calculator';
import {
  QuickLogCategory,
  QuickLogInput,
  QuickLogRecord,
} from '../../../domain/growth-sleep/growth-sleep.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import {
  QuickChipGroupComponent,
  QuickChipOption,
} from '../../../shared/components/quick-chip-group/quick-chip-group.component';
import { parseDateTimeLocalMs, toDateTimeLocalValue } from './growth-sleep-time.util';

export interface QuickLogSavedEvent {
  readonly existingId?: string;
  readonly input: QuickLogInput;
}

const CATEGORY_OPTIONS: readonly QuickChipOption[] = [
  { value: 'vitamin', label: 'Vitamina' },
  { value: 'medication', label: 'Medicación' },
  { value: 'note', label: 'Nota rápida' },
];

@Component({
  selector: 'app-quick-log-sheet',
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
          <span class="block text-sm font-semibold text-primary">Categoría</span>
          <app-quick-chip-group
            ariaLabel="Categoría de nota rápida"
            [options]="categoryOptions"
            [selected]="category()"
            (selectedChange)="onCategorySelected($event)"
          />
        </div>

        <div class="space-y-1.5">
          <label for="quick-log-time" class="block text-sm font-semibold text-primary">
            Fecha y hora
          </label>
          <input
            id="quick-log-time"
            type="datetime-local"
            [value]="loggedAtText()"
            (input)="loggedAtText.set(readInput($event))"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <label for="quick-log-label" class="block text-sm font-semibold text-primary">
            Título / medicamento
          </label>
          <input
            id="quick-log-label"
            type="text"
            maxlength="120"
            [value]="labelText()"
            (input)="labelText.set(readInput($event))"
            placeholder="Ej: Vitamina D, Simeticona, Temperatura"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base"
          />
        </div>

        <div class="space-y-1.5">
          <label for="quick-log-notes" class="block text-sm font-semibold text-primary">
            Detalle o dosis (opcional)
          </label>
          <input
            id="quick-log-notes"
            type="text"
            maxlength="300"
            [value]="notesText()"
            (input)="notesText.set(readInput($event))"
            placeholder="Ej: 2 gotas antes de la toma"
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
            Guardar nota
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class QuickLogSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingRecord = input<QuickLogRecord | null>(null);
  readonly closed = output<void>();
  readonly saved = output<QuickLogSavedEvent>();

  protected readonly categoryOptions = CATEGORY_OPTIONS;
  protected readonly category = signal<QuickLogCategory>('vitamin');
  protected readonly loggedAtText = signal<string>('');
  protected readonly labelText = signal<string>('');
  protected readonly notesText = signal<string>('');
  protected readonly errorMsg = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingRecord() ? 'Editar nota / medicación' : 'Nueva nota o medicación',
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const existing = this.editingRecord();
      this.errorMsg.set(null);
      if (existing) {
        this.category.set(existing.category);
        this.loggedAtText.set(toDateTimeLocalValue(existing.loggedAt));
        this.labelText.set(existing.label);
        this.notesText.set(existing.notes ?? '');
      } else {
        this.category.set('vitamin');
        this.loggedAtText.set(toDateTimeLocalValue(Date.now()));
        this.labelText.set('');
        this.notesText.set('');
      }
    });
  }

  protected onCategorySelected(value: string): void {
    this.category.set(value as QuickLogCategory);
  }

  protected readInput(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected submit(): void {
    const validation = validateQuickLogInput({
      loggedAt: parseDateTimeLocalMs(this.loggedAtText()),
      category: this.category(),
      label: this.labelText(),
      notes: this.notesText(),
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
