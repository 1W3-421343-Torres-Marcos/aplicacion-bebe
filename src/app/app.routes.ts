import { Routes } from '@angular/router';
import { GrowthSleepPageComponent } from './features/growth-sleep/growth-sleep-page.component';
import { HomePageComponent } from './features/home/home-page.component';
import { MilkBankPageComponent } from './features/milk-bank/milk-bank-page.component';
import { LogPageComponent } from './features/shell/shell-pages';
import { SummariesPageComponent } from './features/summaries/summaries-page.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: 'home', component: HomePageComponent },
  { path: 'log', component: LogPageComponent },
  { path: 'milk-bank', component: MilkBankPageComponent },
  { path: 'growth', component: GrowthSleepPageComponent },
  { path: 'summaries', component: SummariesPageComponent },
  { path: '**', redirectTo: 'home' },
];
