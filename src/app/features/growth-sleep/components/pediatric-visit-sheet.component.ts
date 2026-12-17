import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { validatePediatricVisitInput } from '../../../domain/growth-sleep/growth-sleep.calculator';
import {
  PediatricVisit,
  PediatricVisitInput,
} from '../../../domain/growth-sleep/growth-sleep.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import {
  parseDateLocalNoonMs,
  parseDateTimeLocalMs,
  toDateLocalValue,
  toDateTimeLocalValue,
} from './growth-sleep-time.util';

export interface PediatricVisitSavedEvent {
  readonly existingId?: string;
  readonly input: PediatricVisitInput;
}

@Component({
  selector: 'app-pediatric-visit-sheet',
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
          <label for="visit-date-time" class="block text-sm font-semibold text-primary">
            Fecha y hora de la consulta
          </label>
          <input
            id="visit-date-time"
            type="datetime-local"
            [value]="visitedAtText()"
            (input)="onVisitedAtInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <label for="visit-doctor" class="block text-sm font-semibold text-primary">
            Profesional (opcional)
          </label>
          <input
            id="visit-doctor"
            type="text"
            maxlength="120"
            [value]="doctorNameText()"
            (input)="onDoctorInput($event)"
            placeholder="Ej: Dra. Gómez"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base"
          />
        </div>

        <div class="space-y-1.5">
          <label for="visit-notes" class="block text-sm font-semibold text-primary">
            Notas clínicas e indicaciones
          </label>
          <textarea
            id="visit-notes"
            rows="3"
            maxlength="600"
            [value]="notesText()"
            (input)="onNotesInput($event)"
            placeholder="Indicaciones, dosis, evolución..."
            class="w-full p-3.5 rounded-2xl bg-app border border-subtle text-primary text-base"
          ></textarea>
        </div>

        <div class="space-y-1.5">
          <label for="visit-next" class="block text-sm font-semibold text-primary">
            Próximo control (opcional)
          </label>
          <input
            id="visit-next"
            type="date"
            [value]="nextVisitText()"
            (input)="onNextVisitInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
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
            Guardar consulta
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class PediatricVisitSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingVisit = input<PediatricVisit | null>(null);
  readonly closed = output<void>();
  readonly saved = output<PediatricVisitSavedEvent>();

  protected readonly visitedAtText = signal<string>('');
  protected readonly doctorNameText = signal<string>('');
  protected readonly notesText = signal<string>('');
  protected readonly nextVisitText = signal<string>('');
  protected readonly errorMsg = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingVisit() ? 'Editar consulta' : 'Nueva consulta pediátrica',
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const existing = this.editingVisit();
      this.errorMsg.set(null);
      if (existing) {
        this.visitedAtText.set(toDateTimeLocalValue(existing.visitedAt));
        this.doctorNameText.set(existing.doctorName ?? '');
        this.notesText.set(existing.notes);
        this.nextVisitText.set(
          existing.nextVisitAt ? toDateLocalValue(existing.nextVisitAt) : '',
        );
      } else {
        this.visitedAtText.set(toDateTimeLocalValue(Date.now()));
        this.doctorNameText.set('');
        this.notesText.set('');
        this.nextVisitText.set('');
      }
    });
  }

  protected onVisitedAtInput(event: Event): void {
    this.visitedAtText.set((event.target as HTMLInputElement).value);
  }

  protected onDoctorInput(event: Event): void {
    this.doctorNameText.set((event.target as HTMLInputElement).value);
  }

  protected onNotesInput(event: Event): void {
    this.notesText.set((event.target as HTMLTextAreaElement).value);
  }

  protected onNextVisitInput(event: Event): void {
    this.nextVisitText.set((event.target as HTMLInputElement).value);
  }

  protected submit(): void {
    const visitedAt = parseDateTimeLocalMs(this.visitedAtText());
    const nextVisitAt = parseDateLocalNoonMs(this.nextVisitText());
    if (nextVisitAt === -1) {
      this.errorMsg.set('La fecha de próximo control no es válida.');
      return;
    }

    const validation = validatePediatricVisitInput({
      visitedAt,
      doctorName: this.doctorNameText(),
      notes: this.notesText(),
      nextVisitAt,
    });
    if (!validation.valid) {
      this.errorMsg.set(validation.error);
      return;
    }

    this.saved.emit({
      existingId: this.editingVisit()?.id,
      input: validation.normalized,
    });
  }
}
