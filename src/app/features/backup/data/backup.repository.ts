import { AppSettingKey } from '../../../core/database/app-settings.repository';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlDatabasePort } from '../../../core/database/sql-database.port';
import {
  AppSettingBackupRecord,
  CURRENT_BACKUP_FORMAT_VERSION,
  EmmaBackupEnvelope,
  NursingSessionRawRecord,
} from '../../../domain/backup/backup.model';
import { parseAndValidateBackupJson } from '../../../domain/backup/backup.validator';
import { BreastSide, NursingSegment } from '../../../domain/breastfeeding/breastfeeding.model';
import {
  DiaperAmount,
  DiaperChange,
  DiaperType,
  StoolColor,
} from '../../../domain/diapers/diapers.model';
import {
  AffectedSide,
  DiscomfortSeverity,
  DiscomfortSymptomType,
  MaternalDiscomfort,
} from '../../../domain/discomforts/discomforts.model';

interface AppSettingDbRow extends Record<string, unknown> {
  key: AppSettingKey;
  value: string;
  updated_at: number;
}

interface NursingSessionDbRow extends Record<string, unknown> {
  id: string;
  started_at: number;
  ended_at: number | null;
  notes: string | null;
}

interface NursingSegmentDbRow extends Record<string, unknown> {
  id: string;
  session_id: string;
  side: BreastSide;
  started_at: number;
  ended_at: number | null;
}

interface DiaperDbRow extends Record<string, unknown> {
  id: string;
  changed_at: number;
  type: DiaperType;
  amount: DiaperAmount | null;
  stool_color: StoolColor | null;
  notes: string | null;
}

interface DiscomfortDbRow extends Record<string, unknown> {
  id: string;
  recorded_at: number;
  symptom_type: DiscomfortSymptomType;
  affected_side: AffectedSide;
  severity: DiscomfortSeverity;
  note: string | null;
}

/** Transactional SQLite exporter and atomic restorer for full JSON backups. */
export class BackupRepository {
  constructor(private readonly db: SqlDatabasePort) {}

  getCurrentSchemaVersion(): number {
    return ALL_MIGRATIONS[ALL_MIGRATIONS.length - 1]?.version ?? 1;
  }

  async exportDatabase(nowMs: number = Date.now()): Promise<EmmaBackupEnvelope> {
    const [settingRows, sessionRows, segmentRows, diaperRows, discomfortRows] =
      await Promise.all([
        this.db.query<AppSettingDbRow>(
          'SELECT key, value, updated_at FROM app_settings ORDER BY key ASC',
        ),
        this.db.query<NursingSessionDbRow>(
          'SELECT id, started_at, ended_at, notes FROM nursing_sessions ORDER BY started_at ASC, id ASC',
        ),
        this.db.query<NursingSegmentDbRow>(
          'SELECT id, session_id, side, started_at, ended_at FROM nursing_segments ORDER BY started_at ASC, id ASC',
        ),
        this.db.query<DiaperDbRow>(
          'SELECT id, changed_at, type, amount, stool_color, notes FROM diaper_changes ORDER BY changed_at ASC, id ASC',
        ),
        this.db.query<DiscomfortDbRow>(
          'SELECT id, recorded_at, symptom_type, affected_side, severity, note FROM maternal_discomforts ORDER BY recorded_at ASC, id ASC',
        ),
      ]);

    const appSettings: AppSettingBackupRecord[] = settingRows.map((row) => ({
      key: row.key,
      value: String(row.value),
      updatedAt: Number(row.updated_at),
    }));

    const nursingSessions: NursingSessionRawRecord[] = sessionRows.map((row) => ({
      id: row.id,
      startedAt: Number(row.started_at),
      endedAt: row.ended_at === null ? null : Number(row.ended_at),
      notes: row.notes,
    }));

    const nursingSegments: NursingSegment[] = segmentRows.map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      side: row.side,
      startedAt: Number(row.started_at),
      endedAt: row.ended_at === null ? null : Number(row.ended_at),
    }));

    const diaperChanges: DiaperChange[] = diaperRows.map((row) => ({
      id: row.id,
      changedAt: Number(row.changed_at),
      type: row.type,
      amount: row.amount,
      stoolColor: row.stool_color,
      notes: row.notes,
    }));

    const maternalDiscomforts: MaternalDiscomfort[] = discomfortRows.map((row) => ({
      id: row.id,
      recordedAt: Number(row.recorded_at),
      symptomType: row.symptom_type,
      affectedSide: row.affected_side,
      severity: row.severity,
      note: row.note,
    }));

    return {
      app: 'emma-app',
      backupFormatVersion: CURRENT_BACKUP_FORMAT_VERSION,
      schemaVersion: this.getCurrentSchemaVersion(),
      exportedAt: Math.floor(nowMs),
      counts: {
        appSettings: appSettings.length,
        nursingSessions: nursingSessions.length,
        nursingSegments: nursingSegments.length,
        diaperChanges: diaperChanges.length,
        maternalDiscomforts: maternalDiscomforts.length,
      },
      data: {
        appSettings,
        nursingSessions,
        nursingSegments,
        diaperChanges,
        maternalDiscomforts,
      },
    };
  }

  async restoreDatabase(rawJson: string): Promise<EmmaBackupEnvelope> {
    const validation = parseAndValidateBackupJson(
      rawJson,
      this.getCurrentSchemaVersion(),
    );
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const { data } = validation.envelope;

    await this.db.beginTransaction();
    try {
      // Clear tables in reverse FK dependency order.
      await this.db.run('DELETE FROM nursing_segments');
      await this.db.run('DELETE FROM nursing_sessions');
      await this.db.run('DELETE FROM diaper_changes');
      await this.db.run('DELETE FROM maternal_discomforts');
      await this.db.run('DELETE FROM app_settings');

      // Insert parent tables before child tables.
      for (const setting of data.appSettings) {
        await this.db.run(
          'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)',
          [setting.key, setting.value, setting.updatedAt],
        );
      }

      for (const session of data.nursingSessions) {
        await this.db.run(
          'INSERT INTO nursing_sessions (id, started_at, ended_at, notes) VALUES (?, ?, ?, ?)',
          [session.id, session.startedAt, session.endedAt, session.notes],
        );
      }

      for (const segment of data.nursingSegments) {
        await this.db.run(
          'INSERT INTO nursing_segments (id, session_id, side, started_at, ended_at) VALUES (?, ?, ?, ?, ?)',
          [segment.id, segment.sessionId, segment.side, segment.startedAt, segment.endedAt],
        );
      }

      for (const diaper of data.diaperChanges) {
        await this.db.run(
          'INSERT INTO diaper_changes (id, changed_at, type, amount, stool_color, notes) VALUES (?, ?, ?, ?, ?, ?)',
          [
            diaper.id,
            diaper.changedAt,
            diaper.type,
            diaper.amount,
            diaper.stoolColor,
            diaper.notes,
          ],
        );
      }

      for (const discomfort of data.maternalDiscomforts) {
        await this.db.run(
          'INSERT INTO maternal_discomforts (id, recorded_at, symptom_type, affected_side, severity, note) VALUES (?, ?, ?, ?, ?, ?)',
          [
            discomfort.id,
            discomfort.recordedAt,
            discomfort.symptomType,
            discomfort.affectedSide,
            discomfort.severity,
            discomfort.note,
          ],
        );
      }

      await this.db.commitTransaction();
    } catch (error) {
      try {
        await this.db.rollbackTransaction();
      } catch {
        // Keep original restore error.
      }
      throw error;
    }

    return validation.envelope;
  }
}
