import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ModuleAccent = 'nursing' | 'milk' | 'diapers' | 'discomfort' | 'growth';

const ACCENT_BORDER_MAP: Record<ModuleAccent, string> = {
  nursing: 'border-l-4 border-l-nursing',
  milk: 'border-l-4 border-l-milk',
  diapers: 'border-l-4 border-l-diapers',
  discomfort: 'border-l-4 border-l-discomfort',
  growth: 'border-l-4 border-l-growth',
};

@Component({
  selector: 'app-module-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="rounded-card bg-card border border-subtle shadow-card p-4 sm:p-5"
      [class]="accentBorderClass()"
    >
      @if (title() || subtitle()) {
        <header class="mb-3">
          @if (title()) {
            <h2 class="font-heading text-lg font-semibold text-primary leading-snug">
              {{ title() }}
            </h2>
          }
          @if (subtitle()) {
            <p class="text-sm text-muted mt-0.5">{{ subtitle() }}</p>
          }
        </header>
      }
      <ng-content />
    </section>
  `,
})
export class ModuleCardComponent {
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly accent = input<ModuleAccent | null>(null);

  protected readonly accentBorderClass = computed(() => {
    const key = this.accent();
    return key ? ACCENT_BORDER_MAP[key] : '';
  });
}
