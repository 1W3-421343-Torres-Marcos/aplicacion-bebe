import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EmmaBackupEnvelope } from '../../../domain/backup/backup.model';
import { BottomSheetComponent } from '../../../shared/components/bottom-sheet/bottom-sheet.component';
import { ModuleCardComponent } from '../../../shared/components/module-card/module-card.component';
import { BackupService } from '../services/backup.service';

@Component({
  selector: 'app-backup-card',
  standalone: true,
  imports: [ModuleCardComponent, BottomSheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-module-card
      title="Respaldo local (JSON)"
      subtitle="Exportá tus registros o restauralos en otro teléfono"
      accent="growth"
    >
      <div class="space-y-3">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            [disabled]="busy()"
            (click)="onExport()"
            class="min-h-[52px] px-4 rounded-2xl bg-growth text-primary font-bold text-sm"
          >
            Exportar respaldo JSON
          </button>

          <label
            class="min-h-[52px] px-4 rounded-2xl bg-app border border-subtle text-primary font-semibold text-sm flex items-center justify-center cursor-pointer"
          >
            <span>Importar respaldo JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              class="sr-only"
              (change)="onFileSelected($event)"
            />
          </label>
        </div>

        @if (statusMessage()) {
          <p class="text-xs font-medium text-primary" role="status">
            {{ statusMessage() }}
          </p>
        }
        @if (errorMessage()) {
          <p class="text-xs font-medium text-discomfort" role="alert">
            {{ errorMessage() }}
          </p>
        }
      </div>
    </app-module-card>

    <app-bottom-sheet
      [open]="pendingEnvelope() !== null"
      title="Confirmar restauración"
      (closed)="cancelRestore()"
    >
      @if (pendingEnvelope(); as preview) {
        <div class="space-y-4">
          <p class="text-sm text-primary">
            Esta acción <strong>reemplazará todos los datos locales actuales</strong> por el contenido del respaldo seleccionado.
          </p>

          <div class="rounded-2xl bg-app border border-subtle p-3.5 space-y-1.5 text-xs text-muted">
            <p><strong class="text-primary">Fecha del respaldo:</strong> {{ exportedAtText() }}</p>
            <p class="tabular-nums">
              <strong class="text-primary">Contenido:</strong>
              {{ preview.counts.nursingSessions }} toma(s),
              {{ preview.counts.diaperChanges }} pañal(es),
              {{ preview.counts.maternalDiscomforts }} molestia(s),
              {{ preview.counts.milkExtractions }} lote(s),
              {{ preview.counts.bottleFeedings }} mamadera(s)
            </p>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              (click)="cancelRestore()"
              class="min-h-[52px] rounded-2xl border border-subtle bg-app text-primary font-semibold text-sm"
            >
              Cancelar
            </button>
            <button
              type="button"
              [disabled]="busy()"
              (click)="confirmRestore()"
              class="min-h-[52px] rounded-2xl bg-discomfort text-primary font-bold text-sm"
            >
              Sí, restaurar
            </button>
          </div>
        </div>
      }
    </app-bottom-sheet>
  `,
})
export class BackupCardComponent {
  private readonly backupService = inject(BackupService);

  protected readonly busy = signal<boolean>(false);
  protected readonly statusMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly pendingRawJson = signal<string | null>(null);
  protected readonly pendingEnvelope = signal<EmmaBackupEnvelope | null>(null);

  protected readonly exportedAtText = computed(() => {
    const env = this.pendingEnvelope();
    if (!env) {
      return '';
    }
    return new Date(env.exportedAt).toLocaleString('es-AR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  });

  protected async onExport(): Promise<void> {
    this.busy.set(true);
    this.statusMessage.set(null);
    this.errorMessage.set(null);
    try {
      const fileName = await this.backupService.exportBackup();
      this.statusMessage.set(`Respaldo generado: ${fileName}`);
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo exportar el respaldo.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) {
      return;
    }

    this.statusMessage.set(null);
    this.errorMessage.set(null);

    try {
      const rawJson = await file.text();
      const preview = this.backupService.previewBackup(rawJson);
      if (!preview.valid) {
        this.errorMessage.set(preview.error);
        return;
      }
      this.pendingRawJson.set(rawJson);
      this.pendingEnvelope.set(preview.envelope);
    } catch {
      this.errorMessage.set('No se pudo leer el archivo seleccionado.');
    }
  }

  protected cancelRestore(): void {
    this.pendingRawJson.set(null);
    this.pendingEnvelope.set(null);
  }

  protected async confirmRestore(): Promise<void> {
    const rawJson = this.pendingRawJson();
    if (!rawJson) {
      return;
    }
    this.busy.set(true);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    try {
      const restored = await this.backupService.restoreBackup(rawJson);
      this.cancelRestore();
      this.statusMessage.set(
        `Respaldo restaurado (${restored.counts.nursingSessions} tomas, ${restored.counts.diaperChanges} pañales).`,
      );
    } catch (err) {
      this.cancelRestore();
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Error al restaurar el respaldo.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
