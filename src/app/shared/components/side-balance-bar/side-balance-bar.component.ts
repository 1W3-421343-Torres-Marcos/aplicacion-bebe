import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatDurationShortEs } from '../../../domain/breastfeeding/breastfeeding.formatter';
import { SideBalanceSummary } from '../../../domain/breastfeeding/breastfeeding.model';

@Component({
  selector: 'app-side-balance-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (balance().totalMs === 0) {
      <p class="text-sm text-muted">
        Todavía no hay tomas registradas hoy para calcular el balance.
      </p>
    } @else {
      <div class="space-y-2.5">
        <div class="flex items-center justify-between text-sm">
          <span class="font-semibold text-primary tabular-nums">
            Izquierdo {{ balance().leftPercent }}%
            <span class="font-normal text-muted">({{ leftDurationText() }})</span>
          </span>
          <span class="font-semibold text-primary tabular-nums">
            Derecho {{ balance().rightPercent }}%
            <span class="font-normal text-muted">({{ rightDurationText() }})</span>
          </span>
        </div>

        <div
          class="h-3.5 w-full rounded-full overflow-hidden bg-app border border-subtle flex"
          role="img"
          [attr.aria-label]="ariaText()"
        >
          @if (balance().leftPercent > 0) {
            <div
              class="h-full bg-nursing transition-all duration-300"
              [style.width.%]="balance().leftPercent"
            ></div>
          }
          @if (balance().rightPercent > 0) {
            <div
              class="h-full bg-milk transition-all duration-300"
              [style.width.%]="balance().rightPercent"
            ></div>
          }
        </div>
      </div>
    }
  `,
})
export class SideBalanceBarComponent {
  readonly balance = input.required<SideBalanceSummary>();

  protected readonly leftDurationText = computed(() =>
    formatDurationShortEs(this.balance().leftMs),
  );
  protected readonly rightDurationText = computed(() =>
    formatDurationShortEs(this.balance().rightMs),
  );
  protected readonly ariaText = computed(
    () =>
      `Balance izquierdo ${this.balance().leftPercent} por ciento, derecho ${this.balance().rightPercent} por ciento`,
  );
}
