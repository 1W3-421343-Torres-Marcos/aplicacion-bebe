import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-live-timer-banner',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="fixed bottom-[72px] inset-x-0 z-20 px-4 pointer-events-none safe-bottom">
        <div class="max-w-lg mx-auto pointer-events-auto">
          <a
            [routerLink]="routePath()"
            class="min-h-[52px] px-4 py-2.5 rounded-2xl bg-card border-2 shadow-card flex items-center justify-between gap-3 text-primary"
            [class]="borderClass()"
          >
            <span class="inline-flex items-center gap-2.5 min-w-0">
              <span
                class="w-2.5 h-2.5 rounded-full animate-pulse shrink-0"
                [class]="dotClass()"
              ></span>
              <span class="text-sm font-semibold truncate">
                {{ bannerText() }}
              </span>
            </span>
            <span class="font-heading text-lg font-bold tabular-nums text-primary shrink-0">
              {{ elapsedFormatted() }}
            </span>
          </a>
        </div>
      </div>
    }
  `,
})
export class LiveTimerBannerComponent {
  readonly visible = input<boolean>(false);
  readonly sideLabel = input<string>('');
  readonly titlePrefix = input<string>('Toma activa');
  readonly accent = input<'nursing' | 'growth'>('nursing');
  readonly elapsedFormatted = input<string>('00:00');
  readonly routePath = input<string>('/home');

  protected readonly borderClass = computed(() =>
    this.accent() === 'growth' ? 'border-growth' : 'border-nursing',
  );

  protected readonly dotClass = computed(() =>
    this.accent() === 'growth' ? 'bg-growth' : 'bg-nursing',
  );

  protected readonly bannerText = computed(() => {
    const suffix = this.sideLabel().trim();
    return suffix.length > 0 ? `${this.titlePrefix()} · ${suffix}` : this.titlePrefix();
  });
}
