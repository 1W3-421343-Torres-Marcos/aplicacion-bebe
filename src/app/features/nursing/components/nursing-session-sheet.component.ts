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
  oppositeBreastSide,
  sortSegmentsChronologically,
  validateManualNursingSession,
} from '../../../domain/breastfeeding/breastfeeding.calculator';
import { formatSideLabelEs } from '../../../domain/breastfeeding/breastfeeding.formatter';
import {
  BreastSide,
  ManualNursingSegmentInput,
  ManualNursingSessionInput,
  NursingSession,
} from '../../../domain/breastfeeding/breastfeeding.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import {
  QuickChipGroupComponent,
  QuickChipOption,
} from '../../../shared/components/quick-chip-group/quick-chip-group.component';

export interface NursingSessionSavedEvent {
  readonly existingId?: string;
  readonly input: ManualNursingSessionInput;
}

const SIDE_OPTIONS: readonly QuickChipOption[] = [
  { value: 'left', label: 'Izquierdo' },
  { value: 'right', label: 'Derecho' },
];

const QUICK_MINUTES: readonly number[] = [5, 10, 15, 20];
const MIN_MS = 60_000;

function toDateTimeLocalValue(timestampMs: number): string {
  const date = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

@Component({
  selector: 'app-nursing-session-sheet',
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
          <label for="nursing-start-time" class="block text-sm font-semibold text-primary">
            Hora de inicio
          </label>
          <input
            id="nursing-start-time"
            type="datetime-local"
            [value]="startTimeText()"
            (input)="onStartTimeInput($event)"
            class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-primary text-base tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <span class="block text-sm font-semibold text-primary">Pecho inicial</span>
          <app-quick-chip-group
            ariaLabel="Pecho inicial"
            [options]="sideOptions"
            [selected]="initialSide()"
            (selectedChange)="onSideSelected($event)"
          />
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-semibold text-primary">
              Duración 1er pecho ({{ initialSideLabel() }})
            </span>
            <span class="text-sm font-bold text-primary tabular-nums">
              {{ firstMinutes() }} min
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            @for (preset of quickMinutes; track preset) {
              <button
                type="button"
                (click)="firstMinutes.set(preset)"
                class="min-h-[48px] px-3.5 rounded-2xl border text-sm font-semibold tabular-nums transition-colors"
                [class]="
                  firstMinutes() === preset
                    ? 'bg-app border-2 border-nursing text-primary'
                    : 'bg-card border-subtle text-muted'
                "
              >
                {{ preset }}m
              </button>
            }
            <button
              type="button"
              (click)="adjustFirstMinutes(-1)"
              aria-label="Restar 1 minuto al primer pecho"
              class="min-h-[48px] min-w-[48px] rounded-2xl border border-subtle bg-app text-primary font-bold"
            >
              -1
            </button>
            <button
              type="button"
              (click)="adjustFirstMinutes(1)"
              aria-label="Sumar 1 minuto al primer pecho"
              class="min-h-[48px] min-w-[48px] rounded-2xl border border-subtle bg-app text-primary font-bold"
            >
              +1
            </button>
          </div>
        </div>

        <div class="rounded-2xl bg-app border border-subtle p-3.5 space-y-3">
          <button
            type="button"
            (click)="toggleSecondSide()"
            [attr.aria-pressed]="hasSecondSide()"
            class="w-full min-h-[48px] flex items-center justify-between gap-3 text-left"
          >
            <span class="text-sm font-semibold text-primary">
              Hubo cambio de lado ({{ secondSideLabel() }})
            </span>
            <span
              class="px-3 py-1 rounded-xl text-xs font-semibold border"
              [class]="
                hasSecondSide()
                  ? 'bg-card border-nursing text-primary'
                  : 'bg-card border-subtle text-muted'
              "
            >
              {{ hasSecondSide() ? 'Sí' : 'No' }}
            </span>
          </button>

          @if (hasSecondSide()) {
            <div class="space-y-2 pt-1 border-t border-subtle">
              <div class="flex items-center justify-between">
                <span class="text-sm text-muted">Duración 2do pecho</span>
                <span class="text-sm font-bold text-primary tabular-nums">
                  {{ secondMinutes() }} min
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                @for (preset of quickMinutes; track preset) {
                  <button
                    type="button"
                    (click)="secondMinutes.set(preset)"
                    class="min-h-[48px] px-3.5 rounded-2xl border text-sm font-semibold tabular-nums transition-colors"
                    [class]="
                      secondMinutes() === preset
                        ? 'bg-card border-2 border-nursing text-primary'
                        : 'bg-card border-subtle text-muted'
                    "
                  >
                    {{ preset }}m
                  </button>
                }
                <button
                  type="button"
                  (click)="adjustSecondMinutes(-1)"
                  aria-label="Restar 1 minuto al segundo pecho"
                  class="min-h-[48px] min-w-[48px] rounded-2xl border border-subtle bg-card text-primary font-bold"
                >
                  -1
                </button>
                <button
                  type="button"
                  (click)="adjustSecondMinutes(1)"
                  aria-label="Sumar 1 minuto al segundo pecho"
                  class="min-h-[48px] min-w-[48px] rounded-2xl border border-subtle bg-card text-primary font-bold"
                >
                  +1
                </button>
              </div>
            </div>
          }
        </div>

        <div class="space-y-1.5">
          <label for="nursing-notes" class="block text-sm font-semibold text-primary">
            Nota breve (opcional)
          </label>
          <textarea
            id="nursing-notes"
            rows="2"
            maxlength="300"
            [value]="notesText()"
            (input)="onNotesInput($event)"
            placeholder="Ej: buen agarre, se quedó dormida"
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
            class="min-h-[52px] rounded-2xl bg-nursing text-primary font-bold text-sm"
          >
            Guardar toma
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class NursingSessionSheetComponent {
  readonly open = input<boolean>(false);
  readonly editingSession = input<NursingSession | null>(null);
  readonly closed = output<void>();
  readonly saved = output<NursingSessionSavedEvent>();

  protected readonly sideOptions = SIDE_OPTIONS;
  protected readonly quickMinutes = QUICK_MINUTES;

  protected readonly startTimeText = signal<string>(toDateTimeLocalValue(Date.now() - 15 * MIN_MS));
  protected readonly initialSide = signal<BreastSide>('left');
  protected readonly firstMinutes = signal<number>(15);
  protected readonly hasSecondSide = signal<boolean>(false);
  protected readonly secondMinutes = signal<number>(10);
  protected readonly notesText = signal<string>('');
  protected readonly errorText = signal<string | null>(null);

  protected readonly sheetTitle = computed(() =>
    this.editingSession() ? 'Editar toma' : 'Cargar toma manual',
  );
  protected readonly initialSideLabel = computed(() => formatSideLabelEs(this.initialSide()));
  protected readonly secondSideLabel = computed(() =>
    formatSideLabelEs(oppositeBreastSide(this.initialSide())),
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const editing = this.editingSession();
      this.errorText.set(null);

      if (!editing) {
        this.startTimeText.set(toDateTimeLocalValue(Date.now() - 15 * MIN_MS));
        this.initialSide.set('left');
        this.firstMinutes.set(15);
        this.hasSecondSide.set(false);
        this.secondMinutes.set(10);
        this.notesText.set('');
        return;
      }

      const ordered = sortSegmentsChronologically(editing.segments);
      const first = ordered[0];
      const second = ordered[1];

      this.startTimeText.set(toDateTimeLocalValue(editing.startedAt));
      this.initialSide.set(first?.side ?? 'left');

      const firstMin = first
        ? Math.max(1, Math.round(((first.endedAt ?? Date.now()) - first.startedAt) / MIN_MS))
        : 10;
      this.firstMinutes.set(firstMin);

      if (second) {
        this.hasSecondSide.set(true);
        const secondMin = Math.max(
          1,
          Math.round(((second.endedAt ?? Date.now()) - second.startedAt) / MIN_MS),
        );
        this.secondMinutes.set(secondMin);
      } else {
        this.hasSecondSide.set(false);
        this.secondMinutes.set(10);
      }

      this.notesText.set(editing.notes ?? '');
    });
  }

  protected onStartTimeInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.startTimeText.set(target.value);
  }

  protected onSideSelected(value: string): void {
    if (value === 'left' || value === 'right') {
      this.initialSide.set(value);
    }
  }

  protected adjustFirstMinutes(delta: number): void {
    this.firstMinutes.update((prev) => Math.max(1, prev + delta));
  }

  protected adjustSecondMinutes(delta: number): void {
    this.secondMinutes.update((prev) => Math.max(1, prev + delta));
  }

  protected toggleSecondSide(): void {
    this.hasSecondSide.update((prev) => !prev);
  }

  protected onNotesInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.notesText.set(target.value);
  }

  protected submit(): void {
    const parsedStart = new Date(this.startTimeText()).getTime();
    if (!Number.isFinite(parsedStart) || parsedStart <= 0) {
      this.errorText.set('Ingresá una fecha y hora de inicio válida.');
      return;
    }

    const firstEnd = parsedStart + this.firstMinutes() * MIN_MS;
    const segments: ManualNursingSegmentInput[] = [
      {
        side: this.initialSide(),
        startedAt: parsedStart,
        endedAt: firstEnd,
      },
    ];

    if (this.hasSecondSide()) {
      segments.push({
        side: oppositeBreastSide(this.initialSide()),
        startedAt: firstEnd,
        endedAt: firstEnd + this.secondMinutes() * MIN_MS,
      });
    }

    const notesTrimmed = this.notesText().trim();
    const input: ManualNursingSessionInput = {
      segments,
      notes: notesTrimmed.length > 0 ? notesTrimmed : null,
    };

    const validation = validateManualNursingSession(input);
    if (!validation.valid) {
      this.errorText.set(validation.error);
      return;
    }

    const editing = this.editingSession();
    this.saved.emit(editing ? { existingId: editing.id, input } : { input });
  }
}
