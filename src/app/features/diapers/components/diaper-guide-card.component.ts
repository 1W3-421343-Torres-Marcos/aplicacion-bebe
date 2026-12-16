import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NeonatalDiaperGuide } from '../../../domain/diapers/diapers.model';
import { ModuleCardComponent } from '../../../shared/components/module-card/module-card.component';

const DAY_CHIPS: readonly { readonly day: number; readonly label: string }[] = [
  { day: 1, label: 'Día 1' },
  { day: 2, label: 'Día 2' },
  { day: 3, label: 'Día 3' },
  { day: 4, label: 'Día 4' },
  { day: 5, label: 'Día 5' },
  { day: 6, label: 'Día 6+' },
];

function toDateInputValue(timestampMs: number | null): string {
  if (timestampMs === null) {
    return '';
  }
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-diaper-guide-card',
  standalone: true,
  imports: [ModuleCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-module-card
      title="Guía orientativa neonatal"
      subtitle="Referencia informativa según días de vida (no diagnóstica)"
      accent="diapers"
    >
      <div class="space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label for="emma-birth-date" class="text-xs font-semibold text-muted">
            Fecha de nacimiento (opcional)
          </label>
          <div class="flex items-center gap-2">
            <input
              id="emma-birth-date"
              type="date"
              [value]="birthDateValue()"
              (change)="onBirthDateChange($event)"
              class="min-h-[44px] px-3 rounded-xl bg-app border border-subtle text-xs text-primary tabular-nums"
            />
            @if (birthAtMs() !== null) {
              <button
                type="button"
                (click)="birthDateChanged.emit(null)"
                class="min-h-[44px] px-2.5 rounded-xl border border-subtle bg-app text-xs text-muted"
              >
                Manual
              </button>
            }
          </div>
        </div>

        @if (birthAtMs() === null) {
          <div class="flex flex-wrap gap-1.5" role="group" aria-label="Elegir día de vida">
            @for (chip of dayChips; track chip.day) {
              <button
                type="button"
                (click)="manualDaySelected.emit(chip.day)"
                class="min-h-[44px] px-3 rounded-2xl border text-xs font-semibold transition-colors"
                [class]="
                  selectedDay() === chip.day
                    ? 'bg-app border-2 border-diapers text-primary'
                    : 'bg-card border-subtle text-muted'
                "
              >
                {{ chip.label }}
              </button>
            }
          </div>
        }

        <div class="rounded-2xl bg-app border border-subtle p-3.5 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-primary">{{ guide().dayLabel }}</span>
            <span class="text-xs font-semibold text-primary tabular-nums">
              Hoy: {{ todayWetCount() }} mojados
            </span>
          </div>
          <p class="text-xs text-primary">
            <strong>Pañales mojados esperables:</strong> {{ guide().expectedWetLabel }}
          </p>
          <p class="text-xs text-primary">
            <strong>Deposición habitual:</strong> {{ guide().expectedStoolLabel }}
          </p>
        </div>

        <p class="text-xs text-muted leading-relaxed">
          {{ guide().disclaimer }}
        </p>
      </div>
    </app-module-card>
  `,
})
export class DiaperGuideCardComponent {
  readonly guide = input.required<NeonatalDiaperGuide>();
  readonly todayWetCount = input.required<number>();
  readonly birthAtMs = input<number | null>(null);
  readonly selectedDay = input.required<number>();

  readonly manualDaySelected = output<number>();
  readonly birthDateChanged = output<number | null>();

  protected readonly dayChips = DAY_CHIPS;
  protected readonly birthDateValue = computed(() => toDateInputValue(this.birthAtMs()));

  protected onBirthDateChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (!target.value) {
      this.birthDateChanged.emit(null);
      return;
    }
    const [year, month, day] = target.value.split('-').map(Number);
    if (!year || !month || !day) {
      return;
    }
    const localNoon = new Date(year, month - 1, day, 12, 0, 0).getTime();
    this.birthDateChanged.emit(localNoon);
  }
}
