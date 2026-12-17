import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface NavTabItem {
  readonly path: string;
  readonly label: string;
  readonly key: 'home' | 'log' | 'milk-bank' | 'growth' | 'summaries';
}

const NAV_TABS: readonly NavTabItem[] = [
  { path: '/home', label: 'Inicio', key: 'home' },
  { path: '/log', label: 'Registro', key: 'log' },
  { path: '/milk-bank', label: 'Banco', key: 'milk-bank' },
  { path: '/growth', label: 'Salud', key: 'growth' },
  { path: '/summaries', label: 'Resumen', key: 'summaries' },
];

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav
      aria-label="Navegación principal"
      class="fixed bottom-0 inset-x-0 z-30 bg-card border-t border-subtle safe-bottom"
    >
      <div class="max-w-lg mx-auto grid grid-cols-5 px-1.5 py-1">
        @for (tab of tabs; track tab.key) {
          <a
            [routerLink]="tab.path"
            routerLinkActive="text-primary font-semibold bg-app"
            class="min-h-[56px] rounded-2xl flex flex-col items-center justify-center gap-1 text-muted transition-colors"
          >
            @switch (tab.key) {
              @case ('home') {
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 10.5 12 3l9 7.5" />
                  <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
                </svg>
              }
              @case ('log') {
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v8M8 12h8" />
                </svg>
              }
              @case ('milk-bank') {
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 3h6v3l2 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9l2-3V3Z" />
                  <path d="M7 13h10" />
                </svg>
              }
              @case ('growth') {
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z" />
                  <path d="M9.5 12h2l1-2 1.5 4 1-2h1.5" />
                </svg>
              }
              @case ('summaries') {
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 19h16" />
                  <path d="M7 16v-5M12 16V8M17 16v-7" />
                </svg>
              }
            }
            <span class="text-xs leading-none">{{ tab.label }}</span>
          </a>
        }
      </div>
    </nav>
  `,
})
export class BottomNavComponent {
  protected readonly tabs = NAV_TABS;
}
