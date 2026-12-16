import { Routes } from '@angular/router';
import { HomePageComponent } from './features/home/home-page.component';
import {
  LogPageComponent,
  MilkBankPageComponent,
  SummariesPageComponent,
} from './features/shell/shell-pages';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: 'home', component: HomePageComponent },
  { path: 'log', component: LogPageComponent },
  { path: 'milk-bank', component: MilkBankPageComponent },
  { path: 'summaries', component: SummariesPageComponent },
  { path: '**', redirectTo: 'home' },
];
