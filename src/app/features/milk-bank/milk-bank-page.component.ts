import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  formatExtractionSideEs,
  formatStorageLocationEs,
} from '../../domain/milk-bank/milk-bank.formatter';
import {
  BottleFeeding,
  MilkExpiryConfig,
  MilkExtraction,
} from '../../domain/milk-bank/milk-bank.model';
import { BottomSheetComponent } from '../../shared/components/bottom-sheet/bottom-sheet.component';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';
import {
  BottleFeedingSavedEvent,
  BottleFeedingSheetComponent,
} from './components/bottle-feeding-sheet.component';
import { BottleHistoryListComponent } from './components/bottle-history-list.component';
import { ExpirySettingsSheetComponent } from './components/expiry-settings-sheet.component';
import {
  ExtractionSavedEvent,
  ExtractionSheetComponent,
} from './components/extraction-sheet.component';
import { MilkInventoryListComponent } from './components/milk-inventory-list.component';
import { MilkBankService } from './services/milk-bank.service';

type MilkBankTab = 'inventory' | 'extractions' | 'bottles';

function formatExtractionTime(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-milk-bank-page',
  standalone: true,
  imports: [
    ModuleCardComponent,
    MilkInventoryListComponent,
    ExtractionSheetComponent,
    ExpirySettingsSheetComponent,
    BottleFeedingSheetComponent,
    BottleHistoryListComponent,
    BottomSheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h1 class="font-heading text-2xl font-bold text-primary">Banco de leche</h1>
        <button
          type="button"
          (click)="settingsOpen.set(true)"
          class="min-h-[48px] px-3.5 rounded-2xl bg-card border border-subtle shadow-card text-xs font-semibold text-primary"
        >
          Vencimientos
        </button>
      </div>

      @if (milkBank.error()) {
        <div
          role="alert"
          class="rounded-2xl bg-card border border-discomfort px-4 py-3 text-sm text-discomfort"
        >
          {{ milkBank.error() }}
        </div>
      }

      <app-module-card
        title="Stock FIFO disponible"
        subtitle="Prioriza descongelada vigente y luego lotes más antiguos"
        accent="milk"
      >
        <div class="space-y-3">
          <div class="flex items-baseline justify-between gap-2">
            <span class="font-heading text-3xl font-bold text-primary tabular-nums">
              {{ summary().totalAvailableMl }} ml
            </span>
            <span class="text-xs text-muted tabular-nums">
              Hoy: +{{ milkBank.todayExtractedMl() }} ml · Mamadera: {{ milkBank.todayBottleExpressedMl() + milkBank.todayBottleFormulaMl() }} ml
            </span>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center text-xs">
            <div class="rounded-2xl bg-app border border-subtle p-2.5">
              <p class="text-muted">Heladera</p>
              <p class="font-bold text-primary tabular-nums mt-0.5">
                {{ summary().fridgeAvailableMl }} ml
              </p>
            </div>
            <div class="rounded-2xl bg-app border border-subtle p-2.5">
              <p class="text-muted">Descongelada</p>
              <p class="font-bold text-primary tabular-nums mt-0.5">
                {{ summary().thawedAvailableMl }} ml
              </p>
            </div>
            <div class="rounded-2xl bg-app border border-subtle p-2.5">
              <p class="text-muted">Freezer</p>
              <p class="font-bold text-primary tabular-nums mt-0.5">
                {{ summary().freezerAvailableMl }} ml
              </p>
            </div>
          </div>

          @if (summary().expiringSoonCount > 0 || summary().expiredWithStockCount > 0) {
            <p class="text-xs font-medium text-discomfort">
              @if (summary().expiredWithStockCount > 0) {
                {{ summary().expiredWithStockCount }} lote(s) alcanzaron su vencimiento orientativo (revisar/descartar).
              }
              @if (summary().expiringSoonCount > 0) {
                {{ summary().expiringSoonCount }} lote(s) por vencer pronto.
              }
            </p>
          }

          <div class="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              (click)="openCreateExtraction()"
              class="min-h-[52px] px-3 rounded-2xl bg-milk text-primary font-bold text-sm"
            >
              + Extracción
            </button>
            <button
              type="button"
              (click)="openCreateBottle()"
              class="min-h-[52px] px-3 rounded-2xl bg-app border-2 border-milk text-primary font-bold text-sm"
            >
              + Mamadera
            </button>
          </div>
        </div>
      </app-module-card>

      <div class="grid grid-cols-3 gap-2" role="tablist" aria-label="Secciones del banco">
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'inventory'"
          (click)="activeTab.set('inventory')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs sm:text-sm font-semibold transition-colors"
          [class]="
            activeTab() === 'inventory'
              ? 'bg-card border-2 border-milk text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Inventario
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'extractions'"
          (click)="activeTab.set('extractions')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs sm:text-sm font-semibold transition-colors"
          [class]="
            activeTab() === 'extractions'
              ? 'bg-card border-2 border-milk text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Extracciones
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'bottles'"
          (click)="activeTab.set('bottles')"
          class="min-h-[48px] px-2 rounded-2xl border text-xs sm:text-sm font-semibold transition-colors"
          [class]="
            activeTab() === 'bottles'
              ? 'bg-card border-2 border-milk text-primary shadow-card'
              : 'bg-app border-subtle text-muted'
          "
        >
          Mamaderas
        </button>
      </div>

      @switch (activeTab()) {
        @case ('inventory') {
          <app-module-card
            title="Lotes en banco (orden FIFO)"
            subtitle="Los vencimientos son orientativos y configurables"
            accent="milk"
          >
            <app-milk-inventory-list
              [lots]="summary().activeLots"
              (thawRequested)="onThaw($event)"
              (editRequested)="openEditExtraction($event)"
              (discardRequested)="requestDiscard($event)"
            />
          </app-module-card>
        }
        @case ('extractions') {
          <app-module-card
            title="Historial de extracciones"
            subtitle="Incluye consumo inmediato, heladera y freezer"
            accent="milk"
          >
            @if (extractionRows().length === 0) {
              <p class="text-sm text-muted">Todavía no hay extracciones registradas.</p>
            } @else {
              <ul class="space-y-2.5">
                @for (row of extractionRows(); track row.extraction.id) {
                  <li class="rounded-2xl bg-app border border-subtle p-3.5 flex items-start justify-between gap-3">
                    <div class="min-w-0 space-y-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-sm font-semibold text-primary tabular-nums">
                          {{ row.timeLabel }}
                        </span>
                        <span class="px-2.5 py-0.5 rounded-xl bg-card border border-milk text-xs font-bold text-primary tabular-nums">
                          {{ row.extraction.volumeMl }} ml
                        </span>
                        <span class="text-xs text-muted">
                          {{ row.sideLabel }} · {{ row.locationLabel }}
                        </span>
                      </div>
                      @if (row.extraction.notes) {
                        <p class="text-xs text-muted break-words">{{ row.extraction.notes }}</p>
                      }
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        (click)="openEditExtraction(row.extraction)"
                        class="min-h-[44px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-primary"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        (click)="requestDeleteExtraction(row.extraction)"
                        class="min-h-[44px] px-3 rounded-2xl bg-card border border-subtle text-xs font-semibold text-discomfort"
                      >
                        Borrar
                      </button>
                    </div>
                  </li>
                }
              </ul>
            }
          </app-module-card>
        }
        @case ('bottles') {
          <app-module-card
            title="Tomas en mamadera"
            subtitle="Editar o borrar restituye automáticamente el stock FIFO"
            accent="milk"
          >
            <app-bottle-history-list
              [feedings]="milkBank.bottleFeedings()"
              [consumptions]="milkBank.consumptions()"
              (editRequested)="openEditBottle($event)"
              (deleteRequested)="requestDeleteBottle($event)"
            />
          </app-module-card>
        }
      }
    </div>

    <app-extraction-sheet
      [open]="extractionSheetOpen()"
      [editingExtraction]="editingExtraction()"
      (closed)="closeExtractionSheet()"
      (saved)="onSaveExtraction($event)"
    />

    <app-bottle-feeding-sheet
      [open]="bottleSheetOpen()"
      [editingBottle]="editingBottle()"
      (closed)="closeBottleSheet()"
      (saved)="onSaveBottle($event)"
    />

    <app-expiry-settings-sheet
      [open]="settingsOpen()"
      [config]="milkBank.expiryConfig()"
      (closed)="settingsOpen.set(false)"
      (saved)="onSaveExpiryConfig($event)"
    />

    <app-bottom-sheet
      [open]="discardingLot() !== null"
      title="Descartar lote"
      (closed)="discardingLot.set(null)"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés marcar este lote como descartado? Dejará de contarse en el stock FIFO disponible pero conservará su historial.
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="discardingLot.set(null)"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDiscard()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, descartar
          </button>
        </div>
      </div>
    </app-bottom-sheet>

    <app-bottom-sheet
      [open]="deletingExtraction() !== null"
      title="Eliminar extracción"
      (closed)="deletingExtraction.set(null)"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés borrar esta extracción? Si ya tuvo consumo en mamadera, no se podrá borrar para cuidar la integridad del historial.
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="deletingExtraction.set(null)"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteExtraction()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>

    <app-bottom-sheet
      [open]="deletingBottle() !== null"
      title="Eliminar mamadera"
      (closed)="deletingBottle.set(null)"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">
          ¿Querés borrar esta toma en mamadera? Si descontó leche del banco, los ml volverán automáticamente a sus lotes originales.
        </p>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            (click)="deletingBottle.set(null)"
            class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            (click)="confirmDeleteBottle()"
            class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </app-bottom-sheet>
  `,
})
export class MilkBankPageComponent {
  protected readonly milkBank = inject(MilkBankService);

  protected readonly activeTab = signal<MilkBankTab>('inventory');
  protected readonly extractionSheetOpen = signal<boolean>(false);
  protected readonly editingExtraction = signal<MilkExtraction | null>(null);
  protected readonly bottleSheetOpen = signal<boolean>(false);
  protected readonly editingBottle = signal<BottleFeeding | null>(null);
  protected readonly settingsOpen = signal<boolean>(false);
  protected readonly discardingLot = signal<MilkExtraction | null>(null);
  protected readonly deletingExtraction = signal<MilkExtraction | null>(null);
  protected readonly deletingBottle = signal<BottleFeeding | null>(null);

  protected readonly summary = this.milkBank.inventorySummary;

  protected readonly extractionRows = computed(() =>
    this.milkBank.extractions().map((extraction) => ({
      extraction,
      timeLabel: formatExtractionTime(extraction.startedAt),
      sideLabel: formatExtractionSideEs(extraction.side),
      locationLabel: formatStorageLocationEs(
        extraction.storageLocation,
        extraction.thawedAt,
      ),
    })),
  );

  protected openCreateExtraction(): void {
    this.editingExtraction.set(null);
    this.extractionSheetOpen.set(true);
  }

  protected openEditExtraction(extraction: MilkExtraction): void {
    this.editingExtraction.set(extraction);
    this.extractionSheetOpen.set(true);
  }

  protected closeExtractionSheet(): void {
    this.extractionSheetOpen.set(false);
    this.editingExtraction.set(null);
  }

  protected async onSaveExtraction(event: ExtractionSavedEvent): Promise<void> {
    await this.milkBank.saveExtraction(event.input, event.existingId);
    this.closeExtractionSheet();
  }

  protected openCreateBottle(): void {
    this.editingBottle.set(null);
    this.bottleSheetOpen.set(true);
  }

  protected openEditBottle(bottle: BottleFeeding): void {
    this.editingBottle.set(bottle);
    this.bottleSheetOpen.set(true);
  }

  protected closeBottleSheet(): void {
    this.bottleSheetOpen.set(false);
    this.editingBottle.set(null);
  }

  protected async onSaveBottle(event: BottleFeedingSavedEvent): Promise<void> {
    await this.milkBank.saveBottleFeeding(event.input, event.existingId);
    this.closeBottleSheet();
  }

  protected async onSaveExpiryConfig(config: MilkExpiryConfig): Promise<void> {
    await this.milkBank.updateExpiryConfig(config);
    this.settingsOpen.set(false);
  }

  protected onThaw(extraction: MilkExtraction): void {
    void this.milkBank.thawLot(extraction.id);
  }

  protected requestDiscard(extraction: MilkExtraction): void {
    this.discardingLot.set(extraction);
  }

  protected async confirmDiscard(): Promise<void> {
    const target = this.discardingLot();
    this.discardingLot.set(null);
    if (target) {
      await this.milkBank.discardLot(target.id);
    }
  }

  protected requestDeleteExtraction(extraction: MilkExtraction): void {
    this.deletingExtraction.set(extraction);
  }

  protected async confirmDeleteExtraction(): Promise<void> {
    const target = this.deletingExtraction();
    this.deletingExtraction.set(null);
    if (target) {
      await this.milkBank.removeExtraction(target.id);
    }
  }

  protected requestDeleteBottle(bottle: BottleFeeding): void {
    this.deletingBottle.set(bottle);
  }

  protected async confirmDeleteBottle(): Promise<void> {
    const target = this.deletingBottle();
    this.deletingBottle.set(null);
    if (target) {
      await this.milkBank.removeBottleFeeding(target.id);
    }
  }
}
