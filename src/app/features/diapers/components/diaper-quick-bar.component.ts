import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { formatDiaperTypeEs } from '../../../domain/diapers/diapers.formatter';
import { DiaperChange, DiaperType } from '../../../domain/diapers/diapers.model';

@Component({
  selector: 'app-diaper-quick-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3">
      <div class="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          (click)="quickLogged.emit('wet')"
          class="min-h-[52px] px-2 rounded-2xl bg-diapers text-primary font-bold text-sm transition-transform active:scale-[0.98]"
        >
          + Pis
        </button>
        <button
          type="button"
          (click)="quickLogged.emit('dirty')"
          class="min-h-[52px] px-2 rounded-2xl bg-diapers/85 text-primary font-bold text-sm border border-subtle transition-transform active:scale-[0.98]"
        >
          + Caca
        </button>
        <button
          type="button"
          (click)="quickLogged.emit('both')"
          class="min-h-[52px] px-2 rounded-2xl bg-app border-2 border-diapers text-primary font-bold text-sm transition-transform active:scale-[0.98]"
        >
          + Ambos
        </button>
      </div>

      @if (lastQuickChange(); as recent) {
        <div class="rounded-2xl bg-app border border-subtle px-3.5 py-2 flex items-center justify-between gap-2">
          <span class="text-xs text-muted">
            Registrado: <strong class="text-primary">{{ typeLabel(recent.type) }}</strong>
          </span>
          <button
            type="button"
            (click)="detailRequested.emit(recent)"
            class="min-h-[40px] px-3 rounded-xl bg-card border border-subtle text-xs font-semibold text-primary shrink-0"
          >
            Agregar detalle
          </button>
        </div>
      }
    </div>
  `,
})
export class DiaperQuickBarComponent {
  readonly lastQuickChange = input<DiaperChange | null>(null);
  readonly quickLogged = output<DiaperType>();
  readonly detailRequested = output<DiaperChange>();

  protected typeLabel(type: DiaperType): string {
    return formatDiaperTypeEs(type);
  }
}
