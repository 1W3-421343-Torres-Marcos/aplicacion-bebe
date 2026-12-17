import { SqlDatabasePort } from '../../../core/database/sql-database.port';
import { validateDiscomfortInput } from '../../../domain/discomforts/discomforts.calculator';
import {
  AffectedSide,
  DiscomfortSeverity,
  DiscomfortSymptomType,
  MaternalDiscomfort,
  MaternalDiscomfortInput,
} from '../../../domain/discomforts/discomforts.model';

interface DiscomfortRow extends Record<string, unknown> {
  id: string;
  recorded_at: number;
  symptom_type: DiscomfortSymptomType;
  affected_side: AffectedSide;
  severity: DiscomfortSeverity;
  note: string | null;
}

function defaultUuid(): string {
  return crypto.randomUUID();
}

function mapRow(row: DiscomfortRow): MaternalDiscomfort {
  return {
    id: row.id,
    recordedAt: Number(row.recorded_at),
    symptomType: row.symptom_type,
    affectedSide: row.affected_side,
    severity: row.severity,
    note: row.note,
  };
}

/** SQLite repository for raw maternal discomfort records. */
export class DiscomfortsRepository {
  constructor(
    private readonly db: SqlDatabasePort,
    private readonly idGenerator: () => string = defaultUuid,
  ) {}

  async listAll(limit?: number): Promise<MaternalDiscomfort[]> {
    const rows =
      limit !== undefined
        ? await this.db.query<DiscomfortRow>(
            'SELECT id, recorded_at, symptom_type, affected_side, severity, note FROM maternal_discomforts ORDER BY recorded_at DESC LIMIT ?',
            [limit],
          )
        : await this.db.query<DiscomfortRow>(
            'SELECT id, recorded_at, symptom_type, affected_side, severity, note FROM maternal_discomforts ORDER BY recorded_at DESC',
          );
    return rows.map(mapRow);
  }

  async getById(id: string): Promise<MaternalDiscomfort | null> {
    const rows = await this.db.query<DiscomfortRow>(
      'SELECT id, recorded_at, symptom_type, affected_side, severity, note FROM maternal_discomforts WHERE id = ? LIMIT 1',
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async save(
    input: MaternalDiscomfortInput,
    existingId?: string,
  ): Promise<MaternalDiscomfort> {
    const validation = validateDiscomfortInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const clean = validation.normalized;
    const id = existingId ?? this.idGenerator();

    if (existingId) {
      const existing = await this.getById(existingId);
      if (!existing) {
        throw new Error('El registro de molestia a editar ya no existe.');
      }
      await this.db.run(
        'UPDATE maternal_discomforts SET recorded_at = ?, symptom_type = ?, affected_side = ?, severity = ?, note = ? WHERE id = ?',
        [
          clean.recordedAt,
          clean.symptomType,
          clean.affectedSide,
          clean.severity,
          clean.note,
          existingId,
        ],
      );
    } else {
      await this.db.run(
        'INSERT INTO maternal_discomforts (id, recorded_at, symptom_type, affected_side, severity, note) VALUES (?, ?, ?, ?, ?, ?)',
        [
          id,
          clean.recordedAt,
          clean.symptomType,
          clean.affectedSide,
          clean.severity,
          clean.note,
        ],
      );
    }

    const saved = await this.getById(id);
    if (!saved) {
      throw new Error('No se pudo leer la molestia guardada.');
    }
    return saved;
  }

  async delete(id: string): Promise<void> {
    await this.db.run('DELETE FROM maternal_discomforts WHERE id = ?', [id]);
  }
}
