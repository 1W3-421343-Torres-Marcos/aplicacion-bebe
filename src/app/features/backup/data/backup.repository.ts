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
import {
  PediatricVisit,
  QuickLogCategory,
  QuickLogRecord,
  SleepSession,
  WeightRecord,
} from '../../../domain/growth-sleep/growth-sleep.model';
import {
  BottleFeeding,
  BottleSource,
  ExtractionSide,
  MilkExtraction,
  MilkLotConsumption,
  MilkStorageLocation,
} from '../../../domain/milk-bank/milk-bank.model';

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

interface MilkExtractionDbRow extends Record<string, unknown> {
  id: string;
  started_at: number;
  ended_at: number | null;
  side: ExtractionSide;
  volume_ml: number;
  storage_location: MilkStorageLocation;
  thawed_at: number | null;
  discarded_at: number | null;
  notes: string | null;
}

interface BottleFeedingDbRow extends Record<string, unknown> {
  id: string;
  fed_at: number;
  source: BottleSource;
  volume_ml: number;
  notes: string | null;
}

interface MilkConsumptionDbRow extends Record<string, unknown> {
  id: string;
  bottle_feeding_id: string;
  extraction_id: string;
  volume_ml: number;
}

interface WeightDbRow extends Record<string, unknown> {
  id: string;
  measured_at: number;
  weight_grams: number;
  notes: string | null;
}

interface PediatricVisitDbRow extends Record<string, unknown> {
  id: string;
  visited_at: number;
  doctor_name: string | null;
  notes: string;
  next_visit_at: number | null;
}

interface SleepSessionDbRow extends Record<string, unknown> {
  id: string;
  started_at: number;
  ended_at: number | null;
  notes: string | null;
}

interface QuickLogDbRow extends Record<string, unknown> {
  id: string;
  logged_at: number;
  category: QuickLogCategory;
  label: string;
  notes: string | null;
}

/** Transactional SQLite exporter and atomic restorer for full JSON backups. */
export class BackupRepository {
  constructor(private readonly db: SqlDatabasePort) {}

  getCurrentSchemaVersion(): number {
    return ALL_MIGRATIONS[ALL_MIGRATIONS.length - 1]?.version ?? 1;
  }

  async exportDatabase(nowMs: number = Date.now()): Promise<EmmaBackupEnvelope> {
    const [
      settingRows,
      sessionRows,
      segmentRows,
      diaperRows,
      discomfortRows,
      extractionRows,
      bottleRows,
      consumptionRows,
      weightRows,
      visitRows,
      sleepRows,
      quickLogRows,
    ] = await Promise.all([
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
      this.db.query<MilkExtractionDbRow>(
        'SELECT id, started_at, ended_at, side, volume_ml, storage_location, thawed_at, discarded_at, notes FROM milk_extractions ORDER BY started_at ASC, id ASC',
      ),
      this.db.query<BottleFeedingDbRow>(
        'SELECT id, fed_at, source, volume_ml, notes FROM bottle_feedings ORDER BY fed_at ASC, id ASC',
      ),
      this.db.query<MilkConsumptionDbRow>(
        'SELECT id, bottle_feeding_id, extraction_id, volume_ml FROM milk_lot_consumptions ORDER BY id ASC',
      ),
      this.db.query<WeightDbRow>(
        'SELECT id, measured_at, weight_grams, notes FROM weight_records ORDER BY measured_at ASC, id ASC',
      ),
      this.db.query<PediatricVisitDbRow>(
        'SELECT id, visited_at, doctor_name, notes, next_visit_at FROM pediatric_visits ORDER BY visited_at ASC, id ASC',
      ),
      this.db.query<SleepSessionDbRow>(
        'SELECT id, started_at, ended_at, notes FROM sleep_sessions ORDER BY started_at ASC, id ASC',
      ),
      this.db.query<QuickLogDbRow>(
        'SELECT id, logged_at, category, label, notes FROM quick_logs ORDER BY logged_at ASC, id ASC',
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

    const milkExtractions: MilkExtraction[] = extractionRows.map((row) => ({
      id: row.id,
      startedAt: Number(row.started_at),
      endedAt: row.ended_at === null ? null : Number(row.ended_at),
      side: row.side,
      volumeMl: Number(row.volume_ml),
      storageLocation: row.storage_location,
      thawedAt: row.thawed_at === null ? null : Number(row.thawed_at),
      discardedAt: row.discarded_at === null ? null : Number(row.discarded_at),
      notes: row.notes,
    }));

    const bottleFeedings: BottleFeeding[] = bottleRows.map((row) => ({
      id: row.id,
      fedAt: Number(row.fed_at),
      source: row.source,
      volumeMl: Number(row.volume_ml),
      notes: row.notes,
    }));

    const milkLotConsumptions: MilkLotConsumption[] = consumptionRows.map((row) => ({
      id: row.id,
      bottleFeedingId: row.bottle_feeding_id,
      extractionId: row.extraction_id,
      volumeMl: Number(row.volume_ml),
    }));

    const weightRecords: WeightRecord[] = weightRows.map((row) => ({
      id: row.id,
      measuredAt: Number(row.measured_at),
      weightGrams: Number(row.weight_grams),
      notes: row.notes,
    }));

    const pediatricVisits: PediatricVisit[] = visitRows.map((row) => ({
      id: row.id,
      visitedAt: Number(row.visited_at),
      doctorName: row.doctor_name,
      notes: row.notes,
      nextVisitAt: row.next_visit_at === null ? null : Number(row.next_visit_at),
    }));

    const sleepSessions: SleepSession[] = sleepRows.map((row) => ({
      id: row.id,
      startedAt: Number(row.started_at),
      endedAt: row.ended_at === null ? null : Number(row.ended_at),
      notes: row.notes,
    }));

    const quickLogs: QuickLogRecord[] = quickLogRows.map((row) => ({
      id: row.id,
      loggedAt: Number(row.logged_at),
      category: row.category,
      label: row.label,
      notes: row.notes,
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
        milkExtractions: milkExtractions.length,
        bottleFeedings: bottleFeedings.length,
        milkLotConsumptions: milkLotConsumptions.length,
        weightRecords: weightRecords.length,
        pediatricVisits: pediatricVisits.length,
        sleepSessions: sleepSessions.length,
        quickLogs: quickLogs.length,
      },
      data: {
        appSettings,
        nursingSessions,
        nursingSegments,
        diaperChanges,
        maternalDiscomforts,
        milkExtractions,
        bottleFeedings,
        milkLotConsumptions,
        weightRecords,
        pediatricVisits,
        sleepSessions,
        quickLogs,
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
      // Clear tables in reverse FK dependency order (respecting ON DELETE RESTRICT).
      await this.db.run('DELETE FROM milk_lot_consumptions');
      await this.db.run('DELETE FROM bottle_feedings');
      await this.db.run('DELETE FROM milk_extractions');
      await this.db.run('DELETE FROM nursing_segments');
      await this.db.run('DELETE FROM nursing_sessions');
      await this.db.run('DELETE FROM diaper_changes');
      await this.db.run('DELETE FROM maternal_discomforts');
      await this.db.run('DELETE FROM weight_records');
      await this.db.run('DELETE FROM pediatric_visits');
      await this.db.run('DELETE FROM sleep_sessions');
      await this.db.run('DELETE FROM quick_logs');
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

      for (const extraction of data.milkExtractions) {
        await this.db.run(
          `INSERT INTO milk_extractions (id, started_at, ended_at, side, volume_ml, storage_location, thawed_at, discarded_at, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            extraction.id,
            extraction.startedAt,
            extraction.endedAt,
            extraction.side,
            extraction.volumeMl,
            extraction.storageLocation,
            extraction.thawedAt,
            extraction.discardedAt,
            extraction.notes,
          ],
        );
      }

      for (const bottle of data.bottleFeedings) {
        await this.db.run(
          'INSERT INTO bottle_feedings (id, fed_at, source, volume_ml, notes) VALUES (?, ?, ?, ?, ?)',
          [bottle.id, bottle.fedAt, bottle.source, bottle.volumeMl, bottle.notes],
        );
      }

      for (const consumption of data.milkLotConsumptions) {
        await this.db.run(
          'INSERT INTO milk_lot_consumptions (id, bottle_feeding_id, extraction_id, volume_ml) VALUES (?, ?, ?, ?)',
          [
            consumption.id,
            consumption.bottleFeedingId,
            consumption.extractionId,
            consumption.volumeMl,
          ],
        );
      }

      for (const weight of data.weightRecords) {
        await this.db.run(
          'INSERT INTO weight_records (id, measured_at, weight_grams, notes) VALUES (?, ?, ?, ?)',
          [weight.id, weight.measuredAt, weight.weightGrams, weight.notes],
        );
      }

      for (const visit of data.pediatricVisits) {
        await this.db.run(
          'INSERT INTO pediatric_visits (id, visited_at, doctor_name, notes, next_visit_at) VALUES (?, ?, ?, ?, ?)',
          [visit.id, visit.visitedAt, visit.doctorName, visit.notes, visit.nextVisitAt],
        );
      }

      for (const sleep of data.sleepSessions) {
        await this.db.run(
          'INSERT INTO sleep_sessions (id, started_at, ended_at, notes) VALUES (?, ?, ?, ?)',
          [sleep.id, sleep.startedAt, sleep.endedAt, sleep.notes],
        );
      }

      for (const quickLog of data.quickLogs) {
        await this.db.run(
          'INSERT INTO quick_logs (id, logged_at, category, label, notes) VALUES (?, ?, ?, ?, ?)',
          [
            quickLog.id,
            quickLog.loggedAt,
            quickLog.category,
            quickLog.label,
            quickLog.notes,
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
