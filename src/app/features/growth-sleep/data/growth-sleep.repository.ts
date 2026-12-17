import { SqlDatabasePort } from '../../../core/database/sql-database.port';
import {
  validatePediatricVisitInput,
  validateQuickLogInput,
  validateSleepSessionInput,
  validateWeightRecordInput,
} from '../../../domain/growth-sleep/growth-sleep.calculator';
import {
  PediatricVisit,
  PediatricVisitInput,
  QuickLogCategory,
  QuickLogInput,
  QuickLogRecord,
  SleepSession,
  SleepSessionInput,
  WeightRecord,
  WeightRecordInput,
} from '../../../domain/growth-sleep/growth-sleep.model';

interface WeightRow extends Record<string, unknown> {
  id: string;
  measured_at: number;
  weight_grams: number;
  notes: string | null;
}

interface VisitRow extends Record<string, unknown> {
  id: string;
  visited_at: number;
  doctor_name: string | null;
  notes: string;
  next_visit_at: number | null;
}

interface SleepRow extends Record<string, unknown> {
  id: string;
  started_at: number;
  ended_at: number | null;
  notes: string | null;
}

interface QuickLogRow extends Record<string, unknown> {
  id: string;
  logged_at: number;
  category: QuickLogCategory;
  label: string;
  notes: string | null;
}

function defaultUuid(): string {
  return crypto.randomUUID();
}

/** SQLite repository for Emma's weight, pediatric visits, sleep sessions, and quick logs. */
export class GrowthSleepRepository {
  constructor(
    private readonly db: SqlDatabasePort,
    private readonly idGenerator: () => string = defaultUuid,
  ) {}

  async listWeightRecords(): Promise<WeightRecord[]> {
    const rows = await this.db.query<WeightRow>(
      'SELECT id, measured_at, weight_grams, notes FROM weight_records ORDER BY measured_at DESC, id ASC',
    );
    return rows.map((row) => ({
      id: row.id,
      measuredAt: Number(row.measured_at),
      weightGrams: Number(row.weight_grams),
      notes: row.notes,
    }));
  }

  async saveWeightRecord(
    input: WeightRecordInput,
    existingId?: string,
  ): Promise<WeightRecord> {
    const validation = validateWeightRecordInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    const data = validation.normalized;
    const id = existingId ?? this.idGenerator();

    if (existingId) {
      await this.db.run(
        'UPDATE weight_records SET measured_at = ?, weight_grams = ?, notes = ? WHERE id = ?',
        [data.measuredAt, data.weightGrams, data.notes, id],
      );
    } else {
      await this.db.run(
        'INSERT INTO weight_records (id, measured_at, weight_grams, notes) VALUES (?, ?, ?, ?)',
        [id, data.measuredAt, data.weightGrams, data.notes],
      );
    }

    return { id, ...data };
  }

  async deleteWeightRecord(id: string): Promise<void> {
    await this.db.run('DELETE FROM weight_records WHERE id = ?', [id]);
  }

  async listPediatricVisits(): Promise<PediatricVisit[]> {
    const rows = await this.db.query<VisitRow>(
      'SELECT id, visited_at, doctor_name, notes, next_visit_at FROM pediatric_visits ORDER BY visited_at DESC, id ASC',
    );
    return rows.map((row) => ({
      id: row.id,
      visitedAt: Number(row.visited_at),
      doctorName: row.doctor_name,
      notes: row.notes,
      nextVisitAt: row.next_visit_at === null ? null : Number(row.next_visit_at),
    }));
  }

  async savePediatricVisit(
    input: PediatricVisitInput,
    existingId?: string,
  ): Promise<PediatricVisit> {
    const validation = validatePediatricVisitInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    const data = validation.normalized;
    const id = existingId ?? this.idGenerator();

    if (existingId) {
      await this.db.run(
        'UPDATE pediatric_visits SET visited_at = ?, doctor_name = ?, notes = ?, next_visit_at = ? WHERE id = ?',
        [data.visitedAt, data.doctorName, data.notes, data.nextVisitAt, id],
      );
    } else {
      await this.db.run(
        'INSERT INTO pediatric_visits (id, visited_at, doctor_name, notes, next_visit_at) VALUES (?, ?, ?, ?, ?)',
        [id, data.visitedAt, data.doctorName, data.notes, data.nextVisitAt],
      );
    }

    return { id, ...data };
  }

  async deletePediatricVisit(id: string): Promise<void> {
    await this.db.run('DELETE FROM pediatric_visits WHERE id = ?', [id]);
  }

  async listSleepSessions(): Promise<SleepSession[]> {
    const rows = await this.db.query<SleepRow>(
      'SELECT id, started_at, ended_at, notes FROM sleep_sessions ORDER BY started_at DESC, id ASC',
    );
    return rows.map((row) => ({
      id: row.id,
      startedAt: Number(row.started_at),
      endedAt: row.ended_at === null ? null : Number(row.ended_at),
      notes: row.notes,
    }));
  }

  async startLiveSleep(
    startedAtMs: number = Date.now(),
    notes: string | null = null,
  ): Promise<SleepSession> {
    const validation = validateSleepSessionInput({
      startedAt: Math.floor(startedAtMs),
      endedAt: null,
      notes,
    });
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const data = validation.normalized;
    const id = this.idGenerator();

    await this.db.beginTransaction();
    try {
      const existing = await this.db.query<SleepRow>(
        'SELECT id FROM sleep_sessions WHERE ended_at IS NULL LIMIT 1',
      );
      if (existing.length > 0) {
        throw new Error('Ya hay un registro de sueño activo en curso.');
      }

      await this.db.run(
        'INSERT INTO sleep_sessions (id, started_at, ended_at, notes) VALUES (?, ?, NULL, ?)',
        [id, data.startedAt, data.notes],
      );
      await this.db.commitTransaction();
    } catch (error) {
      try {
        await this.db.rollbackTransaction();
      } catch {
        // Ignore rollback errors.
      }
      throw error;
    }

    return { id, ...data };
  }

  async stopLiveSleep(
    endedAtMs: number = Date.now(),
    notes?: string | null,
  ): Promise<SleepSession> {
    await this.db.beginTransaction();
    try {
      const activeRows = await this.db.query<SleepRow>(
        'SELECT id, started_at, ended_at, notes FROM sleep_sessions WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
      );
      const active = activeRows[0];
      if (!active) {
        throw new Error('No hay un sueño en curso para finalizar.');
      }

      const endedAt = Math.max(Number(active.started_at), Math.floor(endedAtMs));
      const finalNotes =
        notes !== undefined
          ? notes?.trim()
            ? notes.trim().slice(0, 300)
            : null
          : active.notes;

      await this.db.run(
        'UPDATE sleep_sessions SET ended_at = ?, notes = ? WHERE id = ?',
        [endedAt, finalNotes, active.id],
      );
      await this.db.commitTransaction();

      return {
        id: active.id,
        startedAt: Number(active.started_at),
        endedAt,
        notes: finalNotes,
      };
    } catch (error) {
      try {
        await this.db.rollbackTransaction();
      } catch {
        // Ignore rollback errors.
      }
      throw error;
    }
  }

  async saveManualSleepSession(
    input: SleepSessionInput,
    existingId?: string,
  ): Promise<SleepSession> {
    const validation = validateSleepSessionInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    const data = validation.normalized;
    const id = existingId ?? this.idGenerator();

    if (data.endedAt === null) {
      const activeRows = await this.db.query<SleepRow>(
        'SELECT id FROM sleep_sessions WHERE ended_at IS NULL',
      );
      const anotherOpen = activeRows.some((row) => row.id !== id);
      if (anotherOpen) {
        throw new Error('Ya existe otro registro de sueño activo en curso.');
      }
    }

    if (existingId) {
      await this.db.run(
        'UPDATE sleep_sessions SET started_at = ?, ended_at = ?, notes = ? WHERE id = ?',
        [data.startedAt, data.endedAt, data.notes, id],
      );
    } else {
      await this.db.run(
        'INSERT INTO sleep_sessions (id, started_at, ended_at, notes) VALUES (?, ?, ?, ?)',
        [id, data.startedAt, data.endedAt, data.notes],
      );
    }

    return { id, ...data };
  }

  async deleteSleepSession(id: string): Promise<void> {
    await this.db.run('DELETE FROM sleep_sessions WHERE id = ?', [id]);
  }

  async listQuickLogs(): Promise<QuickLogRecord[]> {
    const rows = await this.db.query<QuickLogRow>(
      'SELECT id, logged_at, category, label, notes FROM quick_logs ORDER BY logged_at DESC, id ASC',
    );
    return rows.map((row) => ({
      id: row.id,
      loggedAt: Number(row.logged_at),
      category: row.category,
      label: row.label,
      notes: row.notes,
    }));
  }

  async saveQuickLog(
    input: QuickLogInput,
    existingId?: string,
  ): Promise<QuickLogRecord> {
    const validation = validateQuickLogInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    const data = validation.normalized;
    const id = existingId ?? this.idGenerator();

    if (existingId) {
      await this.db.run(
        'UPDATE quick_logs SET logged_at = ?, category = ?, label = ?, notes = ? WHERE id = ?',
        [data.loggedAt, data.category, data.label, data.notes, id],
      );
    } else {
      await this.db.run(
        'INSERT INTO quick_logs (id, logged_at, category, label, notes) VALUES (?, ?, ?, ?, ?)',
        [id, data.loggedAt, data.category, data.label, data.notes],
      );
    }

    return { id, ...data };
  }

  async deleteQuickLog(id: string): Promise<void> {
    await this.db.run('DELETE FROM quick_logs WHERE id = ?', [id]);
  }
}
