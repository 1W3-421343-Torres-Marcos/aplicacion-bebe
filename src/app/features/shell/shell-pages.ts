import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NursingSession } from '../../domain/breastfeeding/breastfeeding.model';
import { BottomSheetComponent } from '../../shared/components/bottom-sheet/bottom-sheet.component';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';
import { NursingHistoryListComponent } from '../nursing/components/nursing-history-list.component';
import {
  NursingSessionSavedEvent,
  NursingSessionSheetComponent,
} from '../nursing/components/nursing-session-sheet.component';
import { NursingTimerService } from '../nursing/services/nursing-timer.service';

@Component({
  selector: 'app-log-page',
  standalone: true,
  imports: [
    ModuleCardComponent,
    NursingHistoryListComponent,
    NursingSessionSheetComponent,
    BottomSheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h1 class="font-heading text-2xl font-bold text-primary">Registro</h1>
        <button
          type="button"
          (click)="openCreate()"
          class="min-h-[48px] px-4 rounded-2xl bg-nursing text-primary font-bold text-sm"
        >
          + Nueva toma
        </button>
      </div>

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

      <app-module-card
        title="Pañales y molestias"
        subtitle="Próximos módulos en Fase F3"
        accent="diapers"
      >
        <p class="text-sm text-muted">
          Acá se sumará el registro rápido de un toque para pañales y molestias maternas.
        </p>
      </app-module-card>
    </div>

    <app-nursing-session-sheet
      [open]="sheetOpen()"
      [editingSession]="editingSession()"
      (closed)="closeSheet()"
      (saved)="onSave($event)"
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
  `,
})
export class LogPageComponent {
  protected readonly nursingTimer = inject(NursingTimerService);

  protected readonly sheetOpen = signal<boolean>(false);
  protected readonly editingSession = signal<NursingSession | null>(null);
  protected readonly deletingSession = signal<NursingSession | null>(null);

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
