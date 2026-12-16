import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { ThemeService } from './core/theme/theme.service';
import { formatSideLabelEs, formatTimerMmSs } from './domain/breastfeeding/breastfeeding.formatter';
import { NursingTimerService } from './features/nursing/services/nursing-timer.service';
import { BottomNavComponent } from './shared/components/bottom-nav/bottom-nav.component';
import { EmmaLogoComponent } from './shared/components/emma-logo/emma-logo.component';
import { LiveTimerBannerComponent } from './shared/components/live-timer-banner/live-timer-banner.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, EmmaLogoComponent, BottomNavComponent, LiveTimerBannerComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly router = inject(Router);
  protected readonly themeService = inject(ThemeService);
  protected readonly nursingTimer = inject(NursingTimerService);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url || '/home'),
    ),
    { initialValue: '/home' },
  );

  protected readonly showLiveBanner = computed(() => {
    const active = this.nursingTimer.activeMetrics();
    const url = this.currentUrl();
    const onHome = url === '/' || url.startsWith('/home');
    return active !== null && !onHome;
  });

  protected readonly liveBannerSide = computed(() => {
    const active = this.nursingTimer.activeMetrics();
    return active ? formatSideLabelEs(active.currentSide) : '';
  });

  protected readonly liveBannerElapsed = computed(() => {
    const active = this.nursingTimer.activeMetrics();
    return active ? formatTimerMmSs(active.totalDurationMs) : '00:00';
  });

  protected onToggleTheme(): void {
    void this.themeService.toggleTheme();
  }
}
