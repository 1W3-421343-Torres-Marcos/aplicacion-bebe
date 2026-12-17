import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { sanitizeExpiryConfig } from '../../../domain/milk-bank/milk-bank.calculator';
import {
  DEFAULT_MILK_EXPIRY_CONFIG,
  MilkExpiryConfig,
} from '../../../domain/milk-bank/milk-bank.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';

@Component({
  selector: 'app-expiry-settings-sheet',
  standalone: true,
  imports: [BottomSheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-bottom-sheet
      [open]="open()"
      title="Vencimientos orientativos"
      (closed)="closed.emit()"
    >
      <div class="space-y-4">
        <p class="text-xs text-muted leading-relaxed">
          Referencia orientativa configurable según la guía del hospital o tu pediatra (por defecto: 4 h ambiente, 4 días heladera, 180 días freezer y 24 h una vez descongelada).
        </p>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1">
            <label for="cfg-ambient" class="text-xs font-semibold text-primary">
              Ambiente (horas)
            </label>
            <input
              id="cfg-ambient"
              type="number"
              min="1"
              [value]="ambientHours()"
              (input)="ambientHours.set(readInt($event))"
              class="w-full min-h-[48px] px-3 rounded-2xl bg-app border border-subtle text-sm text-primary tabular-nums"
            />
          </div>

          <div class="space-y-1">
            <label for="cfg-fridge" class="text-xs font-semibold text-primary">
              Heladera (días)
            </label>
            <input
              id="cfg-fridge"
              type="number"
              min="1"
              [value]="fridgeDays()"
              (input)="fridgeDays.set(readInt($event))"
              class="w-full min-h-[48px] px-3 rounded-2xl bg-app border border-subtle text-sm text-primary tabular-nums"
            />
          </div>

          <div class="space-y-1">
            <label for="cfg-freezer" class="text-xs font-semibold text-primary">
              Freezer (días)
            </label>
            <input
              id="cfg-freezer"
              type="number"
              min="1"
              [value]="freezerDays()"
              (input)="freezerDays.set(readInt($event))"
              class="w-full min-h-[48px] px-3 rounded-2xl bg-app border border-subtle text-sm text-primary tabular-nums"
            />
          </div>

          <div class="space-y-1">
            <label for="cfg-thawed" class="text-xs font-semibold text-primary">
              Descongelada (horas)
            </label>
            <input
              id="cfg-thawed"
              type="number"
              min="1"
              [value]="thawedHours()"
              (input)="thawedHours.set(readInt($event))"
              class="w-full min-h-[48px] px-3 rounded-2xl bg-app border border-subtle text-sm text-primary tabular-nums"
            />
          </div>
        </div>

        <button
          type="button"
          (click)="resetDefaults()"
          class="text-xs text-muted underline"
        >
          Restablecer valores recomendados (4 h / 4 d / 180 d / 24 h)
        </button>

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
            Guardar ajustes
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class ExpirySettingsSheetComponent {
  readonly open = input<boolean>(false);
  readonly config = input.required<MilkExpiryConfig>();
  readonly closed = output<void>();
  readonly saved = output<MilkExpiryConfig>();

  protected readonly ambientHours = signal<number>(DEFAULT_MILK_EXPIRY_CONFIG.ambientHours);
  protected readonly fridgeDays = signal<number>(DEFAULT_MILK_EXPIRY_CONFIG.fridgeDays);
  protected readonly freezerDays = signal<number>(DEFAULT_MILK_EXPIRY_CONFIG.freezerDays);
  protected readonly thawedHours = signal<number>(DEFAULT_MILK_EXPIRY_CONFIG.thawedHours);

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const cfg = this.config();
      this.ambientHours.set(cfg.ambientHours);
      this.fridgeDays.set(cfg.fridgeDays);
      this.freezerDays.set(cfg.freezerDays);
      this.thawedHours.set(cfg.thawedHours);
    });
  }

  protected readInt(event: Event): number {
    const target = event.target as HTMLInputElement;
    const parsed = Math.floor(Number(target.value));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }

  protected resetDefaults(): void {
    this.ambientHours.set(DEFAULT_MILK_EXPIRY_CONFIG.ambientHours);
    this.fridgeDays.set(DEFAULT_MILK_EXPIRY_CONFIG.fridgeDays);
    this.freezerDays.set(DEFAULT_MILK_EXPIRY_CONFIG.freezerDays);
    this.thawedHours.set(DEFAULT_MILK_EXPIRY_CONFIG.thawedHours);
  }

  protected submit(): void {
    this.saved.emit(
      sanitizeExpiryConfig({
        ambientHours: this.ambientHours(),
        fridgeDays: this.fridgeDays(),
        freezerDays: this.freezerDays(),
        thawedHours: this.thawedHours(),
      }),
    );
  }
}
