import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ThemeService } from '../../../core/theme/theme.service';
import {
  BackupValidationResult,
  EmmaBackupEnvelope,
} from '../../../domain/backup/backup.model';
import {
  parseAndValidateBackupJson,
  serializeBackupEnvelope,
} from '../../../domain/backup/backup.validator';
import { DiapersService } from '../../diapers/services/diapers.service';
import { DiscomfortsService } from '../../discomforts/services/discomforts.service';
import { GrowthSleepService } from '../../growth-sleep/services/growth-sleep.service';
import { MilkBankService } from '../../milk-bank/services/milk-bank.service';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';
import { BackupRepository } from '../data/backup.repository';

function buildBackupFileName(nowMs: number): string {
  const d = new Date(nowMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `emma-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

@Injectable({ providedIn: 'root' })
export class BackupService {
  constructor(
    private readonly repository: BackupRepository,
    private readonly themeService: ThemeService,
    private readonly nursingTimer: NursingTimerService,
    private readonly diapersService: DiapersService,
    private readonly discomfortsService: DiscomfortsService,
    private readonly milkBankService: MilkBankService,
    private readonly growthSleepService: GrowthSleepService,
  ) {}

  previewBackup(rawJson: string): BackupValidationResult {
    return parseAndValidateBackupJson(
      rawJson,
      this.repository.getCurrentSchemaVersion(),
    );
  }

  async createExportJson(nowMs: number = Date.now()): Promise<{
    readonly fileName: string;
    readonly json: string;
    readonly envelope: EmmaBackupEnvelope;
  }> {
    const envelope = await this.repository.exportDatabase(nowMs);
    return {
      fileName: buildBackupFileName(nowMs),
      json: serializeBackupEnvelope(envelope),
      envelope,
    };
  }

  async exportBackup(nowMs: number = Date.now()): Promise<string> {
    const { fileName, json } = await this.createExportJson(nowMs);

    if (Capacitor.isNativePlatform()) {
      const writeResult = await Filesystem.writeFile({
        path: fileName,
        data: json,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: 'Respaldo de Emma',
        text: 'Respaldo completo de registros de Emma en formato JSON',
        url: writeResult.uri,
        dialogTitle: 'Guardar o compartir respaldo',
      });
      return fileName;
    }

    this.triggerBrowserDownload(fileName, json);
    return fileName;
  }

  async restoreBackup(rawJson: string): Promise<EmmaBackupEnvelope> {
    const restored = await this.repository.restoreDatabase(rawJson);
    await Promise.all([
      this.themeService.hydrate(),
      this.nursingTimer.refresh(),
      this.diapersService.refresh(),
      this.discomfortsService.refresh(),
      this.milkBankService.refresh(),
      this.growthSleepService.refresh(),
    ]);
    return restored;
  }

  private triggerBrowserDownload(fileName: string, content: string): void {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      return;
    }
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  }
}
