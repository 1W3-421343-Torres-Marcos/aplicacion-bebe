import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-emma-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inline-flex items-center gap-2.5 select-none">
      <svg
        [attr.width]="iconSize()"
        [attr.height]="iconSize()"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        class="text-nursing shrink-0"
      >
        <rect
          x="3"
          y="3"
          width="34"
          height="34"
          rx="12"
          stroke="currentColor"
          stroke-width="2"
        />
        <path
          d="M20 28.5c-4.9-3.2-8-6.4-8-10.2 0-2.6 2-4.6 4.5-4.6 1.5 0 2.8.8 3.5 2 .7-1.2 2-2 3.5-2 2.5 0 4.5 2 4.5 4.6 0 3.8-3.1 7-8 10.2Z"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      @if (showWordmark()) {
        <span class="font-heading text-xl font-bold tracking-tight text-primary">
          Emma
        </span>
      }
    </div>
  `,
})
export class EmmaLogoComponent {
  readonly iconSize = input<number>(32);
  readonly showWordmark = input<boolean>(true);
}
