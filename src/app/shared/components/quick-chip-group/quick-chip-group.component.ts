import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface QuickChipOption {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'app-quick-chip-group',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="ariaLabel()">
      @for (option of options(); track option.value) {
        <button
          type="button"
          (click)="selectedChange.emit(option.value)"
          [attr.aria-pressed]="selected() === option.value"
          class="min-h-[48px] px-4 rounded-2xl border text-sm font-semibold transition-colors"
          [class]="
            selected() === option.value
              ? 'bg-app border-2 border-nursing text-primary shadow-card'
              : 'bg-card border border-subtle text-muted hover:text-primary'
          "
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
})
export class QuickChipGroupComponent {
  readonly options = input.required<readonly QuickChipOption[]>();
  readonly selected = input<string | null>(null);
  readonly ariaLabel = input<string>('Opciones');
  readonly selectedChange = output<string>();
}
