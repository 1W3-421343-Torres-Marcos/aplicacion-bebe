import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NursingSession } from '../../domain/breastfeeding/breastfeeding.model';
import { DiaperChange, DiaperType } from '../../domain/diapers/diapers.model';
import { MaternalDiscomfort } from '../../domain/discomforts/discomforts.model';
import { BottomSheetComponent } from '../../shared/components/bottom-sheet/bottom-sheet.component';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';
import { DiaperGuideCardComponent } from '../diapers/components/diaper-guide-card.component';
import { DiaperHistoryListComponent } from '../diapers/components/diaper-history-list.component';
import { DiaperQuickBarComponent } from '../diapers/components/diaper-quick-bar.component';
import {
  DiaperSavedEvent,
  DiaperSheetComponent,
} from '../diapers/components/diaper-sheet.component';
import { DiapersService } from '../diapers/services/diapers.service';
import { DiscomfortHistoryListComponent } from '../discomforts/components/discomfort-history-list.component';
import {
  DiscomfortSavedEvent,
  DiscomfortSheetComponent,
} from '../discomforts/components/discomfort-sheet.component';
import { DiscomfortsService } from '../discomforts/services/discomforts.service';
import { NursingHistoryListComponent } from '../nursing/components/nursing-history-list.component';
import {
  NursingSessionSavedEvent,
  NursingSessionSheetComponent,
} from '../nursing/components/nursing-session-sheet.component';
import { NursingTimerService } from '../nursing/services/nursing-timer.service';

type LogSectionTab = 'nursing' | 'diapers' | 'discomforts';

@Component({
  selector: 'app-log-page',
  standalone: true,
  imports: [
    ModuleCardComponent,
    NursingHistoryListComponent,
    NursingSessionSheetComponent,
    DiaperQuickBarComponent,
    DiaperGuideCardComponent,
    DiaperHistoryListComponent,
    DiaperSheetComponent,
    DiscomfortHistoryListComponent,
    DiscomfortSheetComponent,
    BottomSheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h1 class="font-heading text-2xl font-bold text-primary">Registro</h1>
        @if (activeTab() === 'nursing') {
          <button
            type="button"
            (click)="openCreate()"
            class="min-h-[48px] px-4 rounded-2xl bg-nursing text-primary font-bold text-sm"
          >
            + Nueva toma
          </button>
        } @else if (activeTab() === 'diapers') {
          <button
            type="button"
            (click)="openDiaperCreate()"
            class="min-h-[48px] px-4 rounded-2xl bg-diapers text-primary font-bold text-sm"
          >
            + Pañal detalle
          </button>
        } @else {
          <button
            type="button"
            (click)="openDiscomfortCreate()"
            class="min-h-[48px] px-4 rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            + Nueva molestia
          </button>
        }
      </div>

      <div class="grid grid-cols-3 gap-2" role="tablist" aria-label="Secciones de registro">
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'nursing'"
          (click)="activeTab.set('nursing')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs sm:text-sm font-semibold transition-colors"
          [class]="
            activeTab() === 'nursing'
              ? 'bg-card border-2 border-nursing text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Lactancia
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'diapers'"
          (click)="activeTab.set('diapers')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs sm:text-sm font-semibold transition-colors"
          [class]="
            activeTab() === 'diapers'
              ? 'bg-card border-2 border-diapers text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Pañales
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'discomforts'"
          (click)="activeTab.set('discomforts')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs sm:text-sm font-semibold transition-colors"
          [class]="
            activeTab() === 'discomforts'
              ? 'bg-card border-2 border-discomfort text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Molestias
        </button>
      </div>

      @switch (activeTab()) {
        @case ('nursing') {
          <app-module-card
            title="Historial de lactancia"
            subtitle="Todas las tomas a pecho natural registradas"
            accent="nursing"
          >
            <app-nursing-history-list
              [sessions]="nursingTimer.sessions()"
              [nowMs]="nursingTimer.nowMs()"
              (editRequested)="openEdit($event)"
              (deleteRequested)="requestDelete($event)"
            />
          </app-module-card>
        }
        @case ('diapers') {
          <app-module-card
            title="Registro rápido de pañales"
            [subtitle]="
              'Hoy: ' +
              diapersService.todayCounts().wetCount +
              ' pis · ' +
              diapersService.todayCounts().dirtyCount +
              ' caca'
            "
            accent="diapers"
          >
            <app-diaper-quick-bar
              [lastQuickChange]="diapersService.lastQuickCreatedChange()"
              (quickLogged)="onQuickDiaper($event)"
              (detailRequested)="openDiaperEdit($event)"
            />
          </app-module-card>

          <app-diaper-guide-card
            [guide]="diapersService.activeGuide()"
            [todayWetCount]="diapersService.todayCounts().wetCount"
            [birthAtMs]="diapersService.babyBirthAtMs()"
            [selectedDay]="diapersService.activeGuideDay()"
            (manualDaySelected)="diapersService.setManualGuideDay($event)"
            (birthDateChanged)="onBirthDateChanged($event)"
          />

          <app-module-card
            title="Historial de pañales"
            subtitle="Editá hora, cantidad, color o eliminá registros"
            accent="diapers"
          >
            <app-diaper-history-list
              [changes]="diapersService.changes()"
              [nowMs]="diapersService.nowMs()"
              (editRequested)="openDiaperEdit($event)"
              (deleteRequested)="requestDeleteDiaper($event)"
            />
          </app-module-card>
        }
        @case ('discomforts') {
          <app-module-card
            title="Molestias de la madre"
            subtitle="Agrupadas por tipo, pecho afectado e intensidad máxima"
            accent="discomfort"
          >
            <app-discomfort-history-list
              [records]="discomfortsService.records()"
              [grouped]="discomfortsService.groupedAll()"
              [nowMs]="discomfortsService.nowMs()"
              (editRequested)="openDiscomfortEdit($event)"
              (deleteRequested)="requestDeleteDiscomfort($event)"
            />
          </app-module-card>
        }
      }
    </div>

    <app-nursing-session-sheet
      [open]="sheetOpen()"
      [editingSession]="editingSession()"
      (closed)="closeSheet()"
      (saved)="onSave($event)"
    />

    <app-diaper-sheet
      [open]="diaperSheetOpen()"
      [editingChange]="editingDiaper()"
      (closed)="closeDiaperSheet()"
      (saved)="onSaveDiaper($event)"
    />

    <app-discomfort-sheet
      [open]="discomfortSheetOpen()"
      [editingRecord]="editingDiscomfort()"
      (closed)="closeDiscomfortSheet()"
      (saved)="onSaveDiscomfort($event)"
    />

    <app-bottom-sheet
      [open]="deletingSession() !== null"
      title="Eliminar toma"
      (closed)="cancelDelete()"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés eliminar este registro de lactancia?
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="cancelDelete()"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDelete()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>

    <app-bottom-sheet
      [open]="deletingDiaper() !== null"
      title="Eliminar pañal"
      (closed)="cancelDeleteDiaper()"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés eliminar este pañal? Los conteos del día se recalcularán al instante.
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="cancelDeleteDiaper()"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteDiaper()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>

    <app-bottom-sheet
      [open]="deletingDiscomfort() !== null"
      title="Eliminar molestia"
      (closed)="cancelDeleteDiscomfort()"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés eliminar este registro de molestia materna?
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="cancelDeleteDiscomfort()"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteDiscomfort()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class LogPageComponent {
  protected readonly nursingTimer = inject(NursingTimerService);
  protected readonly diapersService = inject(DiapersService);
  protected readonly discomfortsService = inject(DiscomfortsService);

  protected readonly activeTab = signal<LogSectionTab>('nursing');

  protected readonly sheetOpen = signal<boolean>(false);
  protected readonly editingSession = signal<NursingSession | null>(null);
  protected readonly deletingSession = signal<NursingSession | null>(null);

  protected readonly diaperSheetOpen = signal<boolean>(false);
  protected readonly editingDiaper = signal<DiaperChange | null>(null);
  protected readonly deletingDiaper = signal<DiaperChange | null>(null);

  protected readonly discomfortSheetOpen = signal<boolean>(false);
  protected readonly editingDiscomfort = signal<MaternalDiscomfort | null>(null);
  protected readonly deletingDiscomfort = signal<MaternalDiscomfort | null>(null);

  protected openCreate(): void {
    this.editingSession.set(null);
    this.sheetOpen.set(true);
  }

  protected openEdit(session: NursingSession): void {
    this.editingSession.set(session);
    this.sheetOpen.set(true);
  }

  protected closeSheet(): void {
    this.sheetOpen.set(false);
    this.editingSession.set(null);
  }

  protected async onSave(event: NursingSessionSavedEvent): Promise<void> {
    if (event.existingId) {
      await this.nursingTimer.updateManualFeeding(event.existingId, event.input);
    } else {
      await this.nursingTimer.createManualFeeding(event.input);
    }
    this.closeSheet();
  }

  protected requestDelete(session: NursingSession): void {
    this.deletingSession.set(session);
  }

  protected cancelDelete(): void {
    this.deletingSession.set(null);
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deletingSession();
    this.deletingSession.set(null);
    if (target) {
      await this.nursingTimer.removeFeeding(target.id);
    }
  }

  protected onQuickDiaper(type: DiaperType): void {
    void this.diapersService.quickLog(type);
  }

  protected openDiaperCreate(): void {
    this.editingDiaper.set(null);
    this.diaperSheetOpen.set(true);
  }

  protected openDiaperEdit(change: DiaperChange): void {
    this.editingDiaper.set(change);
    this.diaperSheetOpen.set(true);
  }

  protected closeDiaperSheet(): void {
    this.diaperSheetOpen.set(false);
    this.editingDiaper.set(null);
  }

  protected async onSaveDiaper(event: DiaperSavedEvent): Promise<void> {
    await this.diapersService.saveChange(event.input, event.existingId);
    this.closeDiaperSheet();
  }

  protected requestDeleteDiaper(change: DiaperChange): void {
    this.deletingDiaper.set(change);
  }

  protected cancelDeleteDiaper(): void {
    this.deletingDiaper.set(null);
  }

  protected async confirmDeleteDiaper(): Promise<void> {
    const target = this.deletingDiaper();
    this.deletingDiaper.set(null);
    if (target) {
      await this.diapersService.removeChange(target.id);
    }
  }

  protected onBirthDateChanged(birthAtMs: number | null): void {
    void this.diapersService.setBabyBirthDate(birthAtMs);
  }

  protected openDiscomfortCreate(): void {
    this.editingDiscomfort.set(null);
    this.discomfortSheetOpen.set(true);
  }

  protected openDiscomfortEdit(record: MaternalDiscomfort): void {
    this.editingDiscomfort.set(record);
    this.discomfortSheetOpen.set(true);
  }

  protected closeDiscomfortSheet(): void {
    this.discomfortSheetOpen.set(false);
    this.editingDiscomfort.set(null);
  }

  protected async onSaveDiscomfort(event: DiscomfortSavedEvent): Promise<void> {
    await this.discomfortsService.saveRecord(event.input, event.existingId);
    this.closeDiscomfortSheet();
  }

  protected requestDeleteDiscomfort(record: MaternalDiscomfort): void {
    this.deletingDiscomfort.set(record);
  }

  protected cancelDeleteDiscomfort(): void {
    this.deletingDiscomfort.set(null);
  }

  protected async confirmDeleteDiscomfort(): Promise<void> {
    const target = this.deletingDiscomfort();
    this.deletingDiscomfort.set(null);
    if (target) {
      await this.discomfortsService.removeRecord(target.id);
    }
  }
}

@Component({
  selector: 'app-milk-bank-page',
  standalone: true,
  imports: [ModuleCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <h1 class="font-heading text-2xl font-bold text-primary">Banco de leche</h1>
      <app-module-card
        title="Sacaleches, stock FIFO y mamadera"
        subtitle="Módulo planificado para F5"
        accent="milk"
      >
        <p class="text-sm text-muted">
          Control de extracciones, vencimientos orientativos y consumo en orden FIFO.
        </p>
      </app-module-card>
    </div>
  `,
})
export class MilkBankPageComponent {}

@Component({
  selector: 'app-summaries-page',
  standalone: true,
  imports: [ModuleCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <h1 class="font-heading text-2xl font-bold text-primary">Resúmenes y respaldo</h1>
      <app-module-card
        title="Hoy, 7 días, 30 días y WhatsApp"
        subtitle="Módulos planificados para F4 y F6"
        accent="growth"
      >
        <p class="text-sm text-muted">
          Métricas calculadas dinámicamente desde eventos crudos y exportación JSON/WhatsApp.
        </p>
      </app-module-card>
    </div>
  `,
})
export class SummariesPageComponent {}
