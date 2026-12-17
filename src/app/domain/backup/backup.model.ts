import { AppSettingKey } from '../../core/database/app-settings.repository';
import { NursingSegment } from '../breastfeeding/breastfeeding.model';
import { DiaperChange } from '../diapers/diapers.model';
import { MaternalDiscomfort } from '../discomforts/discomforts.model';
import {
  BottleFeeding,
  MilkExtraction,
  MilkLotConsumption,
} from '../milk-bank/milk-bank.model';

export const CURRENT_BACKUP_FORMAT_VERSION = 1;

export interface AppSettingBackupRecord {
  readonly key: AppSettingKey;
  readonly value: string;
  readonly updatedAt: number;
}

export interface NursingSessionRawRecord {
  readonly id: string;
  readonly startedAt: number;
  readonly endedAt: number | null;
  readonly notes: string | null;
}

export interface EmmaBackupData {
  readonly appSettings: readonly AppSettingBackupRecord[];
  readonly nursingSessions: readonly NursingSessionRawRecord[];
  readonly nursingSegments: readonly NursingSegment[];
  readonly diaperChanges: readonly DiaperChange[];
  readonly maternalDiscomforts: readonly MaternalDiscomfort[];
  readonly milkExtractions: readonly MilkExtraction[];
  readonly bottleFeedings: readonly BottleFeeding[];
  readonly milkLotConsumptions: readonly MilkLotConsumption[];
}

export interface BackupCounts {
  readonly appSettings: number;
  readonly nursingSessions: number;
  readonly nursingSegments: number;
  readonly diaperChanges: number;
  readonly maternalDiscomforts: number;
  readonly milkExtractions: number;
  readonly bottleFeedings: number;
  readonly milkLotConsumptions: number;
}

export interface EmmaBackupEnvelope {
  readonly app: 'emma-app';
  readonly backupFormatVersion: 1;
  readonly schemaVersion: number;
  readonly exportedAt: number;
  readonly counts: BackupCounts;
  readonly data: EmmaBackupData;
}

export type BackupValidationResult =
  | { readonly valid: true; readonly envelope: EmmaBackupEnvelope }
  | { readonly valid: false; readonly error: string };
