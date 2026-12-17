import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { SqlDatabasePort } from '../../../core/database/sql-database.port';
import {
  allocateMilkFifo,
  evaluateMilkLots,
  sanitizeExpiryConfig,
  validateBottleFeedingInput,
  validateMilkExtractionInput,
} from '../../../domain/milk-bank/milk-bank.calculator';
import {
  BottleFeeding,
  BottleFeedingInput,
  BottleSource,
  DEFAULT_MILK_EXPIRY_CONFIG,
  ExtractionSide,
  MilkExpiryConfig,
  MilkExtraction,
  MilkExtractionInput,
  MilkLotConsumption,
  MilkStorageLocation,
} from '../../../domain/milk-bank/milk-bank.model';

interface MilkExtractionRow extends Record<string, unknown> {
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

interface BottleFeedingRow extends Record<string, unknown> {
  id: string;
  fed_at: number;
  source: BottleSource;
  volume_ml: number;
  notes: string | null;
}

interface MilkConsumptionRow extends Record<string, unknown> {
  id: string;
  bottle_feeding_id: string;
  extraction_id: string;
  volume_ml: number;
}

interface SumRow extends Record<string, unknown> {
  total: number | null;
}

function defaultUuid(): string {
  return crypto.randomUUID();
}

function mapExtraction(row: MilkExtractionRow): MilkExtraction {
  return {
    id: row.id,
    startedAt: Number(row.started_at),
    endedAt: row.ended_at === null ? null : Number(row.ended_at),
    side: row.side,
    volumeMl: Number(row.volume_ml),
    storageLocation: row.storage_location,
    thawedAt: row.thawed_at === null ? null : Number(row.thawed_at),
    discardedAt: row.discarded_at === null ? null : Number(row.discarded_at),
    notes: row.notes,
  };
}

function mapBottle(row: BottleFeedingRow): BottleFeeding {
  return {
    id: row.id,
    fedAt: Number(row.fed_at),
    source: row.source,
    volumeMl: Number(row.volume_ml),
    notes: row.notes,
  };
}

function mapConsumption(row: MilkConsumptionRow): MilkLotConsumption {
  return {
    id: row.id,
    bottleFeedingId: row.bottle_feeding_id,
    extractionId: row.extraction_id,
    volumeMl: Number(row.volume_ml),
  };
}

/** Transactional SQLite repository for pump extractions, FIFO bottles, and expiry settings. */
export class MilkBankRepository {
  constructor(
    private readonly db: SqlDatabasePort,
    private readonly settingsRepo: AppSettingsRepository,
    private readonly idGenerator: () => string = defaultUuid,
  ) {}

  async getExpiryConfig(): Promise<MilkExpiryConfig> {
    const [ambient, fridge, freezer, thawed] = await Promise.all([
      this.settingsRepo.get('milk_expiry_ambient_hours'),
      this.settingsRepo.get('milk_expiry_fridge_days'),
      this.settingsRepo.get('milk_expiry_freezer_days'),
      this.settingsRepo.get('milk_expiry_thawed_hours'),
    ]);

    return sanitizeExpiryConfig({
      ambientHours: ambient !== null ? Number(ambient) : DEFAULT_MILK_EXPIRY_CONFIG.ambientHours,
      fridgeDays: fridge !== null ? Number(fridge) : DEFAULT_MILK_EXPIRY_CONFIG.fridgeDays,
      freezerDays: freezer !== null ? Number(freezer) : DEFAULT_MILK_EXPIRY_CONFIG.freezerDays,
      thawedHours: thawed !== null ? Number(thawed) : DEFAULT_MILK_EXPIRY_CONFIG.thawedHours,
    });
  }

  async saveExpiryConfig(
    config: MilkExpiryConfig,
    nowMs: number = Date.now(),
  ): Promise<MilkExpiryConfig> {
    const safe = sanitizeExpiryConfig(config);
    await Promise.all([
      this.settingsRepo.set('milk_expiry_ambient_hours', String(safe.ambientHours), nowMs),
      this.settingsRepo.set('milk_expiry_fridge_days', String(safe.fridgeDays), nowMs),
      this.settingsRepo.set('milk_expiry_freezer_days', String(safe.freezerDays), nowMs),
      this.settingsRepo.set('milk_expiry_thawed_hours', String(safe.thawedHours), nowMs),
    ]);
    return safe;
  }

  async listExtractions(): Promise<MilkExtraction[]> {
    const rows = await this.db.query<MilkExtractionRow>(
      `SELECT id, started_at, ended_at, side, volume_ml, storage_location, thawed_at, discarded_at, notes
       FROM milk_extractions
       ORDER BY started_at DESC, id DESC`,
    );
    return rows.map(mapExtraction);
  }

  async getExtractionById(id: string): Promise<MilkExtraction | null> {
    const rows = await this.db.query<MilkExtractionRow>(
      `SELECT id, started_at, ended_at, side, volume_ml, storage_location, thawed_at, discarded_at, notes
       FROM milk_extractions
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    return rows[0] ? mapExtraction(rows[0]) : null;
  }

  async listBottleFeedings(): Promise<BottleFeeding[]> {
    const rows = await this.db.query<BottleFeedingRow>(
      'SELECT id, fed_at, source, volume_ml, notes FROM bottle_feedings ORDER BY fed_at DESC, id DESC',
    );
    return rows.map(mapBottle);
  }

  async getBottleFeedingById(id: string): Promise<BottleFeeding | null> {
    const rows = await this.db.query<BottleFeedingRow>(
      'SELECT id, fed_at, source, volume_ml, notes FROM bottle_feedings WHERE id = ? LIMIT 1',
      [id],
    );
    return rows[0] ? mapBottle(rows[0]) : null;
  }

  async listLotConsumptions(): Promise<MilkLotConsumption[]> {
    const rows = await this.db.query<MilkConsumptionRow>(
      'SELECT id, bottle_feeding_id, extraction_id, volume_ml FROM milk_lot_consumptions',
    );
    return rows.map(mapConsumption);
  }

  async saveExtraction(
    input: MilkExtractionInput,
    existingId?: string,
  ): Promise<MilkExtraction> {
    const validation = validateMilkExtractionInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    const clean = validation.normalized;
    const id = existingId ?? this.idGenerator();

    if (existingId) {
      const existing = await this.getExtractionById(existingId);
      if (!existing) {
        throw new Error('La extracción a editar ya no existe.');
      }

      const consumedRows = await this.db.query<SumRow>(
        'SELECT COALESCE(SUM(volume_ml), 0) AS total FROM milk_lot_consumptions WHERE extraction_id = ?',
        [existingId],
      );
      const consumedMl = Number(consumedRows[0]?.total ?? 0);
      if (clean.volumeMl < consumedMl) {
        throw new Error(
          `Este lote ya tiene ${consumedMl} ml consumidos en mamadera; el volumen no puede ser menor.`,
        );
      }

      await this.db.run(
        `UPDATE milk_extractions
         SET started_at = ?, ended_at = ?, side = ?, volume_ml = ?, storage_location = ?, thawed_at = ?, discarded_at = ?, notes = ?
         WHERE id = ?`,
        [
          clean.startedAt,
          clean.endedAt,
          clean.side,
          clean.volumeMl,
          clean.storageLocation,
          clean.thawedAt,
          clean.discardedAt,
          clean.notes,
          existingId,
        ],
      );
    } else {
      await this.db.run(
        `INSERT INTO milk_extractions (id, started_at, ended_at, side, volume_ml, storage_location, thawed_at, discarded_at, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          clean.startedAt,
          clean.endedAt,
          clean.side,
          clean.volumeMl,
          clean.storageLocation,
          clean.thawedAt,
          clean.discardedAt,
          clean.notes,
        ],
      );
    }

    const saved = await this.getExtractionById(id);
    if (!saved) {
      throw new Error('No se pudo leer la extracción guardada.');
    }
    return saved;
  }

  async thawExtraction(
    id: string,
    thawedAtMs: number = Date.now(),
  ): Promise<MilkExtraction> {
    const existing = await this.getExtractionById(id);
    if (!existing) {
      throw new Error('El lote a descongelar no existe.');
    }
    if (existing.discardedAt !== null) {
      throw new Error('No se puede descongelar un lote descartado.');
    }
    if (existing.storageLocation !== 'freezer') {
      throw new Error('Solo se pueden descongelar lotes guardados en freezer.');
    }

    await this.db.run(
      'UPDATE milk_extractions SET storage_location = ?, thawed_at = ? WHERE id = ?',
      ['fridge', Math.floor(thawedAtMs), id],
    );

    const updated = await this.getExtractionById(id);
    if (!updated) {
      throw new Error('No se pudo leer el lote descongelado.');
    }
    return updated;
  }

  async discardExtraction(
    id: string,
    discardedAtMs: number = Date.now(),
  ): Promise<MilkExtraction> {
    const existing = await this.getExtractionById(id);
    if (!existing) {
      throw new Error('El lote a descartar no existe.');
    }
    await this.db.run('UPDATE milk_extractions SET discarded_at = ? WHERE id = ?', [
      Math.floor(discardedAtMs),
      id,
    ]);
    const updated = await this.getExtractionById(id);
    if (!updated) {
      throw new Error('No se pudo leer el lote descartado.');
    }
    return updated;
  }

  async deleteExtraction(id: string): Promise<void> {
    const consumedRows = await this.db.query<SumRow>(
      'SELECT COUNT(*) AS total FROM milk_lot_consumptions WHERE extraction_id = ?',
      [id],
    );
    if (Number(consumedRows[0]?.total ?? 0) > 0) {
      throw new Error(
        'No se puede borrar este lote porque ya fue utilizado en una mamadera. Podés descartar el remanente si venció.',
      );
    }
    await this.db.run('DELETE FROM milk_extractions WHERE id = ?', [id]);
  }

  async saveBottleFeeding(
    input: BottleFeedingInput,
    existingId?: string,
    nowMs: number = Date.now(),
  ): Promise<BottleFeeding> {
    const validation = validateBottleFeedingInput(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const clean = validation.normalized;
    const bottleId = existingId ?? this.idGenerator();
    const expiryConfig = await this.getExpiryConfig();

    await this.db.beginTransaction();
    try {
      if (existingId) {
        const existing = await this.getBottleFeedingById(existingId);
        if (!existing) {
          throw new Error('La toma en mamadera a editar ya no existe.');
        }
        await this.db.run(
          'DELETE FROM milk_lot_consumptions WHERE bottle_feeding_id = ?',
          [existingId],
        );
      }

      let allocations: readonly { extractionId: string; volumeMl: number }[] = [];

      if (clean.source === 'expressed_milk') {
        const [extractions, consumptions] = await Promise.all([
          this.listExtractions(),
          this.listLotConsumptions(),
        ]);
        const evaluated = evaluateMilkLots(extractions, consumptions, nowMs, expiryConfig);
        const allocation = allocateMilkFifo(clean.volumeMl, evaluated);
        if (!allocation.ok) {
          throw new Error(allocation.error);
        }
        allocations = allocation.allocations;
      }

      if (existingId) {
        await this.db.run(
          'UPDATE bottle_feedings SET fed_at = ?, source = ?, volume_ml = ?, notes = ? WHERE id = ?',
          [clean.fedAt, clean.source, clean.volumeMl, clean.notes, existingId],
        );
      } else {
        await this.db.run(
          'INSERT INTO bottle_feedings (id, fed_at, source, volume_ml, notes) VALUES (?, ?, ?, ?, ?)',
          [bottleId, clean.fedAt, clean.source, clean.volumeMl, clean.notes],
        );
      }

      for (const slice of allocations) {
        await this.db.run(
          'INSERT INTO milk_lot_consumptions (id, bottle_feeding_id, extraction_id, volume_ml) VALUES (?, ?, ?, ?)',
          [this.idGenerator(), bottleId, slice.extractionId, slice.volumeMl],
        );
      }

      await this.db.commitTransaction();
    } catch (error) {
      try {
        await this.db.rollbackTransaction();
      } catch {
        // Keep original error.
      }
      throw error;
    }

    const saved = await this.getBottleFeedingById(bottleId);
    if (!saved) {
      throw new Error('No se pudo leer la mamadera guardada.');
    }
    return saved;
  }

  async deleteBottleFeeding(id: string): Promise<void> {
    await this.db.run('DELETE FROM bottle_feedings WHERE id = ?', [id]);
  }
}
