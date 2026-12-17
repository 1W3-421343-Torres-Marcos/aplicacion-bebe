import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { oppositeBreastSide } from '../../domain/breastfeeding/breastfeeding.calculator';
import {
  formatDurationShortEs,
  formatRelativeElapsedEs,
  formatSideLabelEs,
  formatTimerMmSs,
} from '../../domain/breastfeeding/breastfeeding.formatter';
import { BreastSide, NursingSession } from '../../domain/breastfeeding/breastfeeding.model';
import { DiaperChange, DiaperType } from '../../domain/diapers/diapers.model';
import {
  formatAffectedSideEs,
  formatSeverityEs,
  formatSymptomTypeEs,
} from '../../domain/discomforts/discomforts.formatter';
import { MaternalDiscomfort } from '../../domain/discomforts/discomforts.model';
import { BottomSheetComponent } from '../../shared/components/bottom-sheet/bottom-sheet.component';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';
import { SideBalanceBarComponent } from '../../shared/components/side-balance-bar/side-balance-bar.component';
import { DiaperQuickBarComponent } from '../diapers/components/diaper-quick-bar.component';
import {
  DiaperSavedEvent,
  DiaperSheetComponent,
} from '../diapers/components/diaper-sheet.component';
import { DiapersService } from '../diapers/services/diapers.service';
import {
  DiscomfortSavedEvent,
  DiscomfortSheetComponent,
} from '../discomforts/components/discomfort-sheet.component';
import { DiscomfortsService } from '../discomforts/services/discomforts.service';
import { formatWeightKgEs } from '../../domain/growth-sleep/growth-sleep.formatter';
import { GrowthSleepService } from '../growth-sleep/services/growth-sleep.service';
import { NursingHistoryListComponent } from '../nursing/components/nursing-history-list.component';
import {
  NursingSessionSavedEvent,
  NursingSessionSheetComponent,
} from '../nursing/components/nursing-session-sheet.component';
import { NursingTimerService } from '../nursing/services/nursing-timer.service';
import { MilkBankService } from '../milk-bank/services/milk-bank.service';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    ModuleCardComponent,
    SideBalanceBarComponent,
    NursingHistoryListComponent,
    NursingSessionSheetComponent,
    DiaperQuickBarComponent,
    DiaperSheetComponent,
    DiscomfortSheetComponent,
    BottomSheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h1 class="font-heading text-2xl font-bold text-primary">Inicio</h1>
        @if (!activeMetrics()) {
          <button
            type="button"
            (click)="openManualCreate()"
            class="min-h-[48px] px-4 rounded-2xl bg-card border border-subtle shadow-card text-sm font-semibold text-primary"
          >
            + Toma manual
          </button>
        }
      </div>

      @if (nursingTimer.error()) {
        <div
          role="alert"
          class="rounded-2xl bg-card border border-discomfort px-4 py-3 text-sm text-discomfort"
        >
          {{ nursingTimer.error() }}
        </div>
      }

      @if (activeMetrics(); as live) {
        <app-module-card
          title="Toma en curso"
          [subtitle]="activeSubtitle()"
          accent="nursing"
        >
          <div class="space-y-4">
            <div class="rounded-2xl bg-app border border-subtle p-4 text-center space-y-2">
              <p class="text-xs font-semibold uppercase tracking-wide text-muted">
                Pecho actual: {{ currentSideLabel() }}
              </p>
              <p class="font-heading text-[36px] leading-[40px] font-bold text-primary tabular-nums">
                {{ totalTimerText() }}
              </p>
              <div class="flex items-center justify-center gap-4 text-xs text-muted tabular-nums">
                <span>Este lado: {{ activeSegmentTimerText() }}</span>
                <span>Izq: {{ leftLiveText() }} · Der: {{ rightLiveText() }}</span>
              </div>
            </div>

            <div class="space-y-1.5">
              <label for="live-nursing-note" class="block text-xs font-semibold text-muted">
                Nota de la toma (opcional)
              </label>
              <input
                id="live-nursing-note"
                type="text"
                maxlength="300"
                [value]="liveNotes()"
                (input)="onLiveNotesInput($event)"
                placeholder="Ej: buen agarre, sin dolor"
                class="w-full min-h-[48px] px-3.5 rounded-2xl bg-app border border-subtle text-sm text-primary"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                (click)="onSwitchSide()"
                class="min-h-[56px] px-4 rounded-2xl border-2 border-nursing bg-card text-primary font-semibold text-base"
              >
                Cambiar a {{ oppositeSideLabel() }}
              </button>
              <button
                type="button"
                (click)="onStopFeeding()"
                class="min-h-[56px] px-4 rounded-2xl bg-nursing text-primary font-bold text-base"
              >
                Finalizar toma
              </button>
            </div>
          </div>
        </app-module-card>
      } @else {
        <app-module-card
          [title]="nextSideTitle()"
          [subtitle]="lastFeedingSubtitle()"
          accent="nursing"
        >
          <div class="space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <button
                type="button"
                (click)="onStartFeeding('left')"
                class="min-h-[56px] px-4 rounded-2xl font-semibold text-base transition-colors"
                [class]="
                  suggestedNextSide() === 'left'
                    ? 'bg-nursing text-primary font-bold'
                    : 'bg-app border border-subtle text-primary'
                "
              >
                Iniciar Izquierdo
              </button>
              <button
                type="button"
                (click)="onStartFeeding('right')"
                class="min-h-[56px] px-4 rounded-2xl font-semibold text-base transition-colors"
                [class]="
                  suggestedNextSide() === 'right'
                    ? 'bg-nursing text-primary font-bold'
                    : 'bg-app border border-subtle text-primary'
                "
              >
                Iniciar Derecho
              </button>
            </div>

            <button
              type="button"
              (click)="openManualCreate()"
              class="w-full min-h-[48px] px-4 rounded-2xl bg-app border border-subtle text-sm font-semibold text-muted hover:text-primary"
            >
              Cargar toma manual
            </button>
          </div>
        </app-module-card>
      }

      <app-module-card
        title="Pañales de hoy"
        [subtitle]="diapersSummarySubtitle()"
        accent="diapers"
      >
        <div class="space-y-3">
          <app-diaper-quick-bar
            [lastQuickChange]="diapersService.lastQuickCreatedChange()"
            (quickLogged)="onQuickDiaper($event)"
            (detailRequested)="openDiaperEdit($event)"
          />
          <button
            type="button"
            (click)="openDiaperCreate()"
            class="w-full min-h-[44px] px-4 rounded-2xl bg-app border border-subtle text-xs font-semibold text-muted hover:text-primary"
          >
            Registrar pañal con hora o detalle
          </button>
        </div>
      </app-module-card>

      <app-module-card
        title="Molestias maternas"
        [subtitle]="discomfortsSummarySubtitle()"
        accent="discomfort"
      >
        <button
          type="button"
          (click)="openDiscomfortCreate()"
          class="w-full min-h-[48px] px-4 rounded-2xl bg-discomfort text-primary font-bold text-sm"
        >
          + Registrar molestia
        </button>
      </app-module-card>

      <app-module-card
        title="Banco de leche"
        [subtitle]="milkBankSubtitle()"
        accent="milk"
      >
        <a
          routerLink="/milk-bank"
          class="w-full min-h-[48px] px-4 rounded-2xl bg-app border border-milk text-primary font-semibold text-sm flex items-center justify-center"
        >
          Abrir banco y mamadera
        </a>
      </app-module-card>

      <app-module-card
        title="Sueño, peso y salud"
        [subtitle]="growthSleepSubtitle()"
        accent="growth"
      >
        <a
          routerLink="/growth"
          class="w-full min-h-[48px] px-4 rounded-2xl bg-app border border-growth text-primary font-semibold text-sm flex items-center justify-center"
        >
          Abrir salud y sueño
        </a>
      </app-module-card>

      <app-module-card
        title="Balance de hoy"
        subtitle="Proporción Izquierdo vs. Derecho"
        accent="nursing"
      >
        <app-side-balance-bar [balance]="nursingTimer.todaySideBalance()" />
      </app-module-card>

      <app-module-card
        title="Últimas tomas"
        subtitle="Tocá editar o borrar para corregir cualquier registro"
        accent="nursing"
      >
        <app-nursing-history-list
          [sessions]="nursingTimer.sessions()"
          [nowMs]="nursingTimer.nowMs()"
          [maxItems]="5"
          (editRequested)="openEdit($event)"
          (deleteRequested)="requestDelete($event)"
        />
      </app-module-card>
    </div>

    <app-nursing-session-sheet
      [open]="sheetOpen()"
      [editingSession]="editingSession()"
      (closed)="closeSheet()"
      (saved)="onSaveManual($event)"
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
          ¿Querés borrar esta toma? Los indicadores y el próximo pecho sugerido se recalcularán automáticamente.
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
export class HomePageComponent {
  protected readonly nursingTimer = inject(NursingTimerService);
  protected readonly diapersService = inject(DiapersService);
  protected readonly discomfortsService = inject(DiscomfortsService);
  protected readonly milkBankService = inject(MilkBankService);
  protected readonly growthSleepService = inject(GrowthSleepService);

  protected readonly liveNotes = signal<string>('');
  protected readonly sheetOpen = signal<boolean>(false);
  protected readonly editingSession = signal<NursingSession | null>(null);
  protected readonly deletingSession = signal<NursingSession | null>(null);

  protected readonly diaperSheetOpen = signal<boolean>(false);
  protected readonly editingDiaper = signal<DiaperChange | null>(null);

  protected readonly discomfortSheetOpen = signal<boolean>(false);
  protected readonly editingDiscomfort = signal<MaternalDiscomfort | null>(null);

  protected readonly activeMetrics = this.nursingTimer.activeMetrics;
  protected readonly statusSummary = this.nursingTimer.statusSummary;

  protected readonly suggestedNextSide = computed(() => this.statusSummary().suggestedNextSide);

  protected readonly nextSideTitle = computed(
    () => `Ofrecer pecho ${formatSideLabelEs(this.suggestedNextSide())}`,
  );

  protected readonly lastFeedingSubtitle = computed(() => {
    const status = this.statusSummary();
    if (!status.lastCompletedSession || status.timeSinceLastStartMs === null) {
      return 'Sin tomas registradas todavía. Tocá un pecho para empezar.';
    }
    const elapsed = formatRelativeElapsedEs(status.timeSinceLastStartMs);
    const side = status.lastInitialSide
      ? formatSideLabelEs(status.lastInitialSide).toLowerCase()
      : 'izquierdo';
    return `Última toma ${elapsed} · empezó con ${side}`;
  });

  protected readonly diapersSummarySubtitle = computed(() => {
    const counts = this.diapersService.todayCounts();
    const guide = this.diapersService.activeGuide();
    return `Pis: ${counts.wetCount} · Caca: ${counts.dirtyCount} (Ref. ${guide.dayLabel}: ${guide.expectedWetLabel})`;
  });

  protected readonly discomfortsSummarySubtitle = computed(() => {
    const grouped = this.discomfortsService.groupedToday();
    const totalToday = this.discomfortsService.todayRecords().length;
    if (totalToday === 0 || grouped.length === 0) {
      return 'Sin molestias registradas hoy';
    }
    const top = grouped[0];
    return `Hoy: ${totalToday} registro(s) · principal: ${formatSymptomTypeEs(top.symptomType)} (${formatAffectedSideEs(top.affectedSide)}, ${formatSeverityEs(top.maxSeverity)})`;
  });

  protected readonly milkBankSubtitle = computed(() => {
    const summary = this.milkBankService.inventorySummary();
    return `Stock FIFO: ${summary.totalAvailableMl} ml disponibles · Extraído hoy: ${this.milkBankService.todayExtractedMl()} ml`;
  });

  protected readonly growthSleepSubtitle = computed(() => {
    const activeSleep = this.growthSleepService.activeSleepMetrics();
    if (activeSleep) {
      return `Durmiendo ahora: ${formatTimerMmSs(activeSleep.elapsedMs)}`;
    }
    const sleepTotal = formatDurationShortEs(
      this.growthSleepService.sleepSummary().todaySleepTotalMs,
    );
    const latestWeight = this.growthSleepService.weightSummary().latest;
    const weightText = latestWeight
      ? `Último peso: ${formatWeightKgEs(latestWeight.record.weightGrams)}`
      : 'Sin pesajes';
    return `Sueño hoy: ${sleepTotal} · ${weightText}`;
  });

  protected readonly activeSubtitle = computed(() => {
    const live = this.activeMetrics();
    if (!live) {
      return '';
    }
    return `Empezó con ${formatSideLabelEs(live.initialSide).toLowerCase()}`;
  });

  protected readonly currentSideLabel = computed(() => {
    const live = this.activeMetrics();
    return live ? formatSideLabelEs(live.currentSide) : '';
  });

  protected readonly oppositeSideLabel = computed(() => {
    const live = this.activeMetrics();
    return live ? formatSideLabelEs(oppositeBreastSide(live.currentSide)) : '';
  });

  protected readonly totalTimerText = computed(() => {
    const live = this.activeMetrics();
    return live ? formatTimerMmSs(live.totalDurationMs) : '00:00';
  });

  protected readonly activeSegmentTimerText = computed(() => {
    const live = this.activeMetrics();
    return live ? formatTimerMmSs(live.activeSegmentDurationMs) : '00:00';
  });

  protected readonly leftLiveText = computed(() => {
    const live = this.activeMetrics();
    return live ? formatDurationShortEs(live.leftDurationMs) : '0 s';
  });

  protected readonly rightLiveText = computed(() => {
    const live = this.activeMetrics();
    return live ? formatDurationShortEs(live.rightDurationMs) : '0 s';
  });

  protected onStartFeeding(side: BreastSide): void {
    this.liveNotes.set('');
    void this.nursingTimer.startFeeding(side);
  }

  protected onSwitchSide(): void {
    void this.nursingTimer.switchSide();
  }

  protected onStopFeeding(): void {
    const notes = this.liveNotes().trim();
    this.liveNotes.set('');
    void this.nursingTimer.stopFeeding(notes.length > 0 ? notes : null);
  }

  protected onLiveNotesInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.liveNotes.set(target.value);
  }

  protected openManualCreate(): void {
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

  protected async onSaveManual(event: NursingSessionSavedEvent): Promise<void> {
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

  protected openDiscomfortCreate(): void {
    this.editingDiscomfort.set(null);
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
}
