import { SqlDatabasePort } from '../../../core/database/sql-database.port';
import { validateAndNormalizeDiaperInput } from '../../../domain/diapers/diapers.calculator';
import {
  DiaperAmount,
  DiaperChange,
  DiaperChangeInput,
  DiaperType,
  StoolColor,
} from '../../../domain/diapers/diapers.model';

interface DiaperChangeRow extends Record<string, unknown> {
  id: string;
  changed_at: number;
  type: DiaperType;
  amount: DiaperAmount | null;
  stool_color: StoolColor | null;
  notes: string | null;
}

function defaultUuid(): string {
  return crypto.randomUUID();
}

function mapRow(row: DiaperChangeRow): DiaperChange {
  return {
    id: row.id,
    changedAt: Number(row.changed_at),
    type: row.type,
    amount: row.amount,
    stoolColor: row.stool_color,
    notes: row.notes,
  };
}

/** SQLite repository for raw diaper change events. */
export class DiapersRepository {
  constructor(
    private readonly db: SqlDatabasePort,
    private readonly idGenerator: () => string = defaultUuid,
  ) {}

  async listChanges(limit?: number): Promise<DiaperChange[]> {
    const rows =
      limit !== undefined
        ? await this.db.query<DiaperChangeRow>(
            'SELECT id, changed_at, type, amount, stool_color, notes FROM diaper_changes ORDER BY changed_at DESC LIMIT ?',
            [limit],
          )
        : await this.db.query<DiaperChangeRow>(
            'SELECT id, changed_at, type, amount, stool_color, notes FROM diaper_changes ORDER BY changed_at DESC',
          );
    return rows.map(mapRow);
  }

  async getById(id: string): Promise<DiaperChange | null> {
    const rows = await this.db.query<DiaperChangeRow>(
      'SELECT id, changed_at, type, amount, stool_color, notes FROM diaper_changes WHERE id = ? LIMIT 1',
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async quickCreate(
    type: DiaperType,
    changedAtMs: number = Date.now(),
  ): Promise<DiaperChange> {
    return this.save({
      changedAt: changedAtMs,
      type,
      amount: null,
      stoolColor: null,
      notes: null,
    });
  }

  async save(input: DiaperChangeInput, existingId?: string): Promise<DiaperChange> {
    const validation = validateAndNormalizeDiaperInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const clean = validation.normalized;
    const id = existingId ?? this.idGenerator();

    if (existingId) {
      const existing = await this.getById(existingId);
      if (!existing) {
        throw new Error('El registro de pañal a editar ya no existe.');
      }
      await this.db.run(
        'UPDATE diaper_changes SET changed_at = ?, type = ?, amount = ?, stool_color = ?, notes = ? WHERE id = ?',
        [clean.changedAt, clean.type, clean.amount, clean.stoolColor, clean.notes, existingId],
      );
    } else {
      await this.db.run(
        'INSERT INTO diaper_changes (id, changed_at, type, amount, stool_color, notes) VALUES (?, ?, ?, ?, ?, ?)',
        [id, clean.changedAt, clean.type, clean.amount, clean.stoolColor, clean.notes],
      );
    }

    const saved = await this.getById(id);
    if (!saved) {
      throw new Error('No se pudo leer el pañal guardado.');
    }
    return saved;
  }

  async delete(id: string): Promise<void> {
    await this.db.run('DELETE FROM diaper_changes WHERE id = ?', [id]);
  }
}
