import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-bottom-sheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-40 flex items-end justify-center bg-black/40"
        (click)="closed.emit()"
      >
        <div
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="title()"
          class="w-full max-w-lg rounded-t-sheet bg-card border-t border-subtle p-5 pb-7 safe-bottom"
          (click)="$event.stopPropagation()"
        >
          <div class="w-10 h-1 rounded-full bg-subtle mx-auto mb-4"></div>
          <div class="flex items-center justify-between gap-3 mb-4">
            <h2 class="font-heading text-xl font-bold text-primary">{{ title() }}</h2>
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Cerrar"
              class="min-h-[48px] min-w-[48px] rounded-2xl border border-subtle text-muted flex items-center justify-center"
            >
              ✕
            </button>
          </div>
          <ng-content />
        </div>
      </div>
    }
  `,
})
export class BottomSheetComponent {
  readonly open = input<boolean>(false);
  readonly title = input<string>('');
  readonly closed = output<void>();
}
