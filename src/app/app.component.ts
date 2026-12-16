import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/theme/theme.service';
import { BottomNavComponent } from './shared/components/bottom-nav/bottom-nav.component';
import { EmmaLogoComponent } from './shared/components/emma-logo/emma-logo.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, EmmaLogoComponent, BottomNavComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  protected readonly themeService = inject(ThemeService);

  protected onToggleTheme(): void {
    void this.themeService.toggleTheme();
  }
}
