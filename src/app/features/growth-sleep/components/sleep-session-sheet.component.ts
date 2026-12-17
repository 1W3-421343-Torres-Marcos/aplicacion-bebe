import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { validateSleepSessionInput } from '../../../domain/growth-sleep/growth-sleep.calculator';
import {
  SleepSession,
  SleepSessionInput,
} from '../../../domain/growth-sleep/growth-sleep.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import { parseDateTimeLocalMs, toDateTimeLocalValue } from './growth-sleep-time.util';

export interface SleepSavedEvent {
  readonly existingId?: string;
  readonly input: SleepSessionInput;
}

@Component({
  selector: 'app-sleep-session-sheet',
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
          <label for="sleep-start-time" class="block text-sm font-semibold text-primary">
            Inicio del sueño
          </label>
          <input
            id="sleep-start-time"
            type="datetime-local"
            [value]="startText()"
            (input)="startText.set(readInput($event))"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <label for="sleep-end-time" class="block text-sm font-semibold text-primary">
            Hora de despertar
          </label>
          <input
            id="sleep-end-time"
            type="datetime-local"
            [value]="endText()"
            (input)="endText.set(readInput($event))"
            [disabled]="isEditingOpen()"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums disabled:opacity-60"
          />
          @if (isEditingOpen()) {
            <p class="text-xs text-muted">
              Esta sesión sigue en curso; usá "Despertó · Finalizar sueño" para cerrarla.
            </p>
          }
        </div>

        <div class="space-y-1.5">
          <label for="sleep-notes" class="block text-sm font-semibold text-primary">
            Notas (opcional)
          </label>
          <input
            id="sleep-notes"
            type="text"
            maxlength="300"
            [value]="notesText()"
            (input)="notesText.set(readInput($event))"
            placeholder="Ej: siesta tranquila en cuna"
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
            Guardar sueño
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class SleepSessionSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingSession = input<SleepSession | null>(null);
  readonly closed = output<void>();
  readonly saved = output<SleepSavedEvent>();

  protected readonly startText = signal<string>('');
  protected readonly endText = signal<string>('');
  protected readonly notesText = signal<string>('');
  protected readonly errorMsg = signal<string | null>(null);

  protected readonly isEditingOpen = computed(
    () => this.editingSession() !== null && this.editingSession()?.endedAt === null,
  );

  protected readonly sheetTitle = computed(() =>
    this.editingSession() ? 'Editar sueño' : 'Cargar sueño manual',
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const existing = this.editingSession();
      this.errorMsg.set(null);
      if (existing) {
        this.startText.set(toDateTimeLocalValue(existing.startedAt));
        this.endText.set(existing.endedAt ? toDateTimeLocalValue(existing.endedAt) : '');
        this.notesText.set(existing.notes ?? '');
      } else {
        const now = Date.now();
        this.startText.set(toDateTimeLocalValue(now - 60 * 60_000));
        this.endText.set(toDateTimeLocalValue(now));
        this.notesText.set('');
      }
    });
  }

  protected readInput(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected submit(): void {
    const startedAt = parseDateTimeLocalMs(this.startText());
    const endedAt = this.isEditingOpen()
      ? null
      : parseDateTimeLocalMs(this.endText());

    if (!this.isEditingOpen() && endedAt === -1) {
      this.errorMsg.set('Ingresá una hora de despertar válida.');
      return;
    }

    const validation = validateSleepSessionInput({
      startedAt,
      endedAt,
      notes: this.notesText(),
    });
    if (!validation.valid) {
      this.errorMsg.set(validation.error);
      return;
    }

    this.saved.emit({
      existingId: this.editingSession()?.id,
      input: validation.normalized,
    });
  }
}
