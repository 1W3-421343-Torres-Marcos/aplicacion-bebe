import { SqlDatabasePort } from '../../../core/database/sql-database.port';
import {
  oppositeBreastSide,
  validateManualNursingSession,
} from '../../../domain/breastfeeding/breastfeeding.calculator';
import {
  BreastSide,
  ManualNursingSessionInput,
  NursingSegment,
  NursingSession,
} from '../../../domain/breastfeeding/breastfeeding.model';

interface NursingSessionRow extends Record<string, unknown> {
  id: string;
  started_at: number;
  ended_at: number | null;
  notes: string | null;
}

interface NursingSegmentRow extends Record<string, unknown> {
  id: string;
  session_id: string;
  side: BreastSide;
  started_at: number;
  ended_at: number | null;
}

function defaultUuid(): string {
  return crypto.randomUUID();
}

function normalizeNotes(notes: string | null | undefined): string | null {
  if (notes === undefined || notes === null) {
    return null;
  }
  const trimmed = notes.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Transactional SQLite repository for raw breastfeeding sessions and segments. */
export class NursingRepository {
  constructor(
    private readonly db: SqlDatabasePort,
    private readonly idGenerator: () => string = defaultUuid,
  ) {}

  async getActiveSession(): Promise<NursingSession | null> {
    const rows = await this.db.query<NursingSessionRow>(
      'SELECT id, started_at, ended_at, notes FROM nursing_sessions WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
    );
    if (rows.length === 0) {
      return null;
    }
    const hydrated = await this.hydrateSessions(rows);
    return hydrated[0] ?? null;
  }

  async getSessionById(id: string): Promise<NursingSession | null> {
    const rows = await this.db.query<NursingSessionRow>(
      'SELECT id, started_at, ended_at, notes FROM nursing_sessions WHERE id = ? LIMIT 1',
      [id],
    );
    if (rows.length === 0) {
      return null;
    }
    const hydrated = await this.hydrateSessions(rows);
    return hydrated[0] ?? null;
  }

  async listSessions(limit?: number): Promise<NursingSession[]> {
    const rows =
      limit !== undefined
        ? await this.db.query<NursingSessionRow>(
            'SELECT id, started_at, ended_at, notes FROM nursing_sessions ORDER BY started_at DESC LIMIT ?',
            [limit],
          )
        : await this.db.query<NursingSessionRow>(
            'SELECT id, started_at, ended_at, notes FROM nursing_sessions ORDER BY started_at DESC',
          );

    return this.hydrateSessions(rows);
  }

  async startLiveSession(
    initialSide: BreastSide,
    startedAtMs: number = Date.now(),
    notes: string | null = null,
  ): Promise<NursingSession> {
    const sessionId = this.idGenerator();
    const segmentId = this.idGenerator();
    const cleanNotes = normalizeNotes(notes);

    await this.db.beginTransaction();
    try {
      const existingActive = await this.db.query<NursingSessionRow>(
        'SELECT id, started_at, ended_at, notes FROM nursing_sessions WHERE ended_at IS NULL LIMIT 1',
      );
      if (existingActive.length > 0) {
        throw new Error('Ya existe una toma activa en curso.');
      }

      await this.db.run(
        'INSERT INTO nursing_sessions (id, started_at, ended_at, notes) VALUES (?, ?, ?, ?)',
        [sessionId, startedAtMs, null, cleanNotes],
      );
      await this.db.run(
        'INSERT INTO nursing_segments (id, session_id, side, started_at, ended_at) VALUES (?, ?, ?, ?, ?)',
        [segmentId, sessionId, initialSide, startedAtMs, null],
      );

      await this.db.commitTransaction();
    } catch (error) {
      await this.safeRollback();
      throw error;
    }

    const created = await this.getSessionById(sessionId);
    if (!created) {
      throw new Error('No se pudo leer la toma recién iniciada.');
    }
    return created;
  }

  async switchLiveSide(switchedAtMs: number = Date.now()): Promise<NursingSession> {
    let targetSessionId: string;

    await this.db.beginTransaction();
    try {
      const activeRows = await this.db.query<NursingSessionRow>(
        'SELECT id, started_at, ended_at, notes FROM nursing_sessions WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
      );
      if (activeRows.length === 0) {
        throw new Error('No hay una toma activa para cambiar de lado.');
      }
      targetSessionId = activeRows[0].id;

      const openSegments = await this.db.query<NursingSegmentRow>(
        'SELECT id, session_id, side, started_at, ended_at FROM nursing_segments WHERE session_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
        [targetSessionId],
      );
      if (openSegments.length === 0) {
        throw new Error('La toma activa no tiene un segmento abierto.');
      }

      const openSeg = openSegments[0];
      const switchTime = Math.max(switchedAtMs, Number(openSeg.started_at));
      const nextSide = oppositeBreastSide(openSeg.side);
      const newSegmentId = this.idGenerator();

      await this.db.run('UPDATE nursing_segments SET ended_at = ? WHERE id = ?', [
        switchTime,
        openSeg.id,
      ]);
      await this.db.run(
        'INSERT INTO nursing_segments (id, session_id, side, started_at, ended_at) VALUES (?, ?, ?, ?, ?)',
        [newSegmentId, targetSessionId, nextSide, switchTime, null],
      );

      await this.db.commitTransaction();
    } catch (error) {
      await this.safeRollback();
      throw error;
    }

    const updated = await this.getSessionById(targetSessionId);
    if (!updated) {
      throw new Error('No se pudo recuperar la toma tras el cambio de lado.');
    }
    return updated;
  }

  async finishLiveSession(
    endedAtMs: number = Date.now(),
    notes?: string | null,
  ): Promise<NursingSession> {
    let targetSessionId: string;

    await this.db.beginTransaction();
    try {
      const activeRows = await this.db.query<NursingSessionRow>(
        'SELECT id, started_at, ended_at, notes FROM nursing_sessions WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
      );
      if (activeRows.length === 0) {
        throw new Error('No hay una toma activa para finalizar.');
      }

      const active = activeRows[0];
      targetSessionId = active.id;

      const openSegments = await this.db.query<NursingSegmentRow>(
        'SELECT id, session_id, side, started_at, ended_at FROM nursing_segments WHERE session_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
        [targetSessionId],
      );

      const minEnd = Math.max(
        Number(active.started_at),
        openSegments[0] ? Number(openSegments[0].started_at) : Number(active.started_at),
      );
      const endTime = Math.max(endedAtMs, minEnd);
      const resolvedNotes = notes !== undefined ? normalizeNotes(notes) : active.notes;

      if (openSegments[0]) {
        await this.db.run('UPDATE nursing_segments SET ended_at = ? WHERE id = ?', [
          endTime,
          openSegments[0].id,
        ]);
      }

      await this.db.run('UPDATE nursing_sessions SET ended_at = ?, notes = ? WHERE id = ?', [
        endTime,
        resolvedNotes,
        targetSessionId,
      ]);

      await this.db.commitTransaction();
    } catch (error) {
      await this.safeRollback();
      throw error;
    }

    const finished = await this.getSessionById(targetSessionId);
    if (!finished) {
      throw new Error('No se pudo recuperar la toma finalizada.');
    }
    return finished;
  }

  async saveManualSession(
    input: ManualNursingSessionInput,
    existingId?: string,
  ): Promise<NursingSession> {
    const validation = validateManualNursingSession(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const ordered = [...input.segments].sort((a, b) => a.startedAt - b.startedAt);
    const sessionStartedAt = ordered[0].startedAt;
    const sessionEndedAt = ordered[ordered.length - 1].endedAt;
    const cleanNotes = normalizeNotes(input.notes);
    const sessionId = existingId ?? this.idGenerator();

    await this.db.beginTransaction();
    try {
      if (existingId) {
        const existing = await this.db.query<NursingSessionRow>(
          'SELECT id, started_at, ended_at, notes FROM nursing_sessions WHERE id = ? LIMIT 1',
          [existingId],
        );
        if (existing.length === 0) {
          throw new Error('La toma a editar ya no existe.');
        }

        await this.db.run(
          'UPDATE nursing_sessions SET started_at = ?, ended_at = ?, notes = ? WHERE id = ?',
          [sessionStartedAt, sessionEndedAt, cleanNotes, existingId],
        );
        await this.db.run('DELETE FROM nursing_segments WHERE session_id = ?', [existingId]);
      } else {
        await this.db.run(
          'INSERT INTO nursing_sessions (id, started_at, ended_at, notes) VALUES (?, ?, ?, ?)',
          [sessionId, sessionStartedAt, sessionEndedAt, cleanNotes],
        );
      }

      for (const seg of ordered) {
        await this.db.run(
          'INSERT INTO nursing_segments (id, session_id, side, started_at, ended_at) VALUES (?, ?, ?, ?, ?)',
          [this.idGenerator(), sessionId, seg.side, seg.startedAt, seg.endedAt],
        );
      }

      await this.db.commitTransaction();
    } catch (error) {
      await this.safeRollback();
      throw error;
    }

    const saved = await this.getSessionById(sessionId);
    if (!saved) {
      throw new Error('No se pudo leer la toma guardada.');
    }
    return saved;
  }

  async deleteSession(id: string): Promise<void> {
    await this.db.run('DELETE FROM nursing_sessions WHERE id = ?', [id]);
  }

  private async hydrateSessions(rows: readonly NursingSessionRow[]): Promise<NursingSession[]> {
    if (rows.length === 0) {
      return [];
    }

    const ids = rows.map((row) => row.id);
    const placeholders = ids.map(() => '?').join(', ');
    const segmentRows = await this.db.query<NursingSegmentRow>(
      `SELECT id, session_id, side, started_at, ended_at
       FROM nursing_segments
       WHERE session_id IN (${placeholders})
       ORDER BY started_at ASC`,
      ids,
    );

    const segmentsBySession = new Map<string, NursingSegment[]>();
    for (const segRow of segmentRows) {
      const list = segmentsBySession.get(segRow.session_id) ?? [];
      list.push({
        id: segRow.id,
        sessionId: segRow.session_id,
        side: segRow.side,
        startedAt: Number(segRow.started_at),
        endedAt: segRow.ended_at === null ? null : Number(segRow.ended_at),
      });
      segmentsBySession.set(segRow.session_id, list);
    }

    return rows.map((row) => ({
      id: row.id,
      startedAt: Number(row.started_at),
      endedAt: row.ended_at === null ? null : Number(row.ended_at),
      notes: row.notes,
      segments: segmentsBySession.get(row.id) ?? [],
    }));
  }

  private async safeRollback(): Promise<void> {
    try {
      await this.db.rollbackTransaction();
    } catch {
      // Preserve original error if rollback itself fails.
    }
  }
}
