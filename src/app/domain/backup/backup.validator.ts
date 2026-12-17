import { AppSettingKey } from '../../core/database/app-settings.repository';
import { BreastSide, NursingSegment } from '../breastfeeding/breastfeeding.model';
import { validateAndNormalizeDiaperInput } from '../diapers/diapers.calculator';
import {
  DiaperAmount,
  DiaperChange,
  DiaperType,
  StoolColor,
} from '../diapers/diapers.model';
import { validateDiscomfortInput } from '../discomforts/discomforts.calculator';
import {
  AffectedSide,
  DiscomfortSeverity,
  DiscomfortSymptomType,
  MaternalDiscomfort,
} from '../discomforts/discomforts.model';
import {
  AppSettingBackupRecord,
  BackupCounts,
  BackupValidationResult,
  CURRENT_BACKUP_FORMAT_VERSION,
  EmmaBackupEnvelope,
  NursingSessionRawRecord,
} from './backup.model';

const VALID_SETTING_KEYS: readonly AppSettingKey[] = [
  'theme',
  'baby_birth_at',
  'milk_expiry_ambient_hours',
  'milk_expiry_fridge_days',
  'milk_expiry_freezer_days',
  'milk_expiry_thawed_hours',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function fail(error: string): BackupValidationResult {
  return { valid: false, error };
}

function resolveTableArray(
  data: Record<string, unknown>,
  field: keyof BackupCounts,
  minSchemaVersion: number,
  schemaVersion: number,
): unknown[] | null {
  const raw = data[field];
  if (raw === undefined) {
    return schemaVersion < minSchemaVersion ? [] : null;
  }
  return Array.isArray(raw) ? raw : null;
}

export function serializeBackupEnvelope(envelope: EmmaBackupEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}

export function parseAndValidateBackupJson(
  rawJson: string,
  currentSchemaVersion: number,
): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return fail('El archivo no contiene un JSON válido.');
  }

  if (!isRecord(parsed)) {
    return fail('La estructura raíz del respaldo debe ser un objeto JSON.');
  }
  if (parsed['app'] !== 'emma-app') {
    return fail('El archivo no pertenece a emma-app.');
  }
  if (parsed['backupFormatVersion'] !== CURRENT_BACKUP_FORMAT_VERSION) {
    return fail('La versión del formato de respaldo no es compatible.');
  }

  const schemaVersion = parsed['schemaVersion'];
  if (
    !isPositiveInt(schemaVersion) ||
    schemaVersion > currentSchemaVersion
  ) {
    return fail(
      `La versión de esquema (${String(schemaVersion)}) no es compatible con esta versión de la app.`,
    );
  }

  const exportedAt = parsed['exportedAt'];
  if (!isPositiveInt(exportedAt)) {
    return fail('La fecha de exportación del respaldo no es válida.');
  }

  const countsRaw = parsed['counts'];
  const dataRaw = parsed['data'];
  if (!isRecord(countsRaw) || !isRecord(dataRaw)) {
    return fail('Faltan las secciones counts o data del respaldo.');
  }

  const rawSettings = resolveTableArray(dataRaw, 'appSettings', 1, schemaVersion);
  const rawSessions = resolveTableArray(dataRaw, 'nursingSessions', 2, schemaVersion);
  const rawSegments = resolveTableArray(dataRaw, 'nursingSegments', 2, schemaVersion);
  const rawDiapers = resolveTableArray(dataRaw, 'diaperChanges', 3, schemaVersion);
  const rawDiscomforts = resolveTableArray(dataRaw, 'maternalDiscomforts', 4, schemaVersion);

  if (
    !rawSettings ||
    !rawSessions ||
    !rawSegments ||
    !rawDiapers ||
    !rawDiscomforts
  ) {
    return fail('Una o más tablas del respaldo faltan o no son arreglos válidos.');
  }

  const expectedCounts: BackupCounts = {
    appSettings: rawSettings.length,
    nursingSessions: rawSessions.length,
    nursingSegments: rawSegments.length,
    diaperChanges: rawDiapers.length,
    maternalDiscomforts: rawDiscomforts.length,
  };

  for (const key of Object.keys(expectedCounts) as (keyof BackupCounts)[]) {
    const declared = countsRaw[key];
    if (declared !== undefined && declared !== expectedCounts[key]) {
      return fail(`El conteo declarado para ${key} no coincide con los datos.`);
    }
  }

  const appSettings: AppSettingBackupRecord[] = [];
  const settingKeys = new Set<string>();
  for (const item of rawSettings) {
    if (!isRecord(item)) {
      return fail('Registro inválido en appSettings.');
    }
    const key = item['key'];
    const value = item['value'];
    const updatedAt = item['updatedAt'];
    if (
      typeof key !== 'string' ||
      !VALID_SETTING_KEYS.includes(key as AppSettingKey) ||
      typeof value !== 'string' ||
      !isPositiveInt(updatedAt)
    ) {
      return fail('Ajuste inválido en appSettings.');
    }
    if (settingKeys.has(key)) {
      return fail(`Clave duplicada en appSettings: ${key}.`);
    }
    settingKeys.add(key);
    appSettings.push({ key: key as AppSettingKey, value, updatedAt });
  }

  const nursingSessions: NursingSessionRawRecord[] = [];
  const sessionById = new Map<string, NursingSessionRawRecord>();
  let openSessionsCount = 0;

  for (const item of rawSessions) {
    if (!isRecord(item)) {
      return fail('Registro inválido en nursingSessions.');
    }
    const id = item['id'];
    const startedAt = item['startedAt'];
    const endedAt = item['endedAt'];
    const notes = item['notes'];

    if (
      !isNonEmptyString(id) ||
      !isPositiveInt(startedAt) ||
      (endedAt !== null && (!isPositiveInt(endedAt) || endedAt < startedAt)) ||
      !isNullableString(notes)
    ) {
      return fail('Sesión de lactancia con campos o timestamps inválidos.');
    }
    if (sessionById.has(id)) {
      return fail(`ID duplicado en nursingSessions: ${id}.`);
    }
    if (endedAt === null) {
      openSessionsCount += 1;
      if (openSessionsCount > 1) {
        return fail('El respaldo contiene más de una sesión de lactancia activa.');
      }
    }

    const rec: NursingSessionRawRecord = { id, startedAt, endedAt, notes };
    sessionById.set(id, rec);
    nursingSessions.push(rec);
  }

  const nursingSegments: NursingSegment[] = [];
  const segmentIds = new Set<string>();
  for (const item of rawSegments) {
    if (!isRecord(item)) {
      return fail('Registro inválido en nursingSegments.');
    }
    const id = item['id'];
    const sessionId = item['sessionId'];
    const side = item['side'];
    const startedAt = item['startedAt'];
    const endedAt = item['endedAt'];

    if (
      !isNonEmptyString(id) ||
      !isNonEmptyString(sessionId) ||
      (side !== 'left' && side !== 'right') ||
      !isPositiveInt(startedAt) ||
      (endedAt !== null && (!isPositiveInt(endedAt) || endedAt < startedAt))
    ) {
      return fail('Segmento de lactancia con campos o timestamps inválidos.');
    }
    if (segmentIds.has(id)) {
      return fail(`ID duplicado en nursingSegments: ${id}.`);
    }
    const parentSession = sessionById.get(sessionId);
    if (!parentSession) {
      return fail(`Referencia huérfana en nursingSegments hacia sesión ${sessionId}.`);
    }
    if (endedAt === null && parentSession.endedAt !== null) {
      return fail('Un segmento abierto no puede pertenecer a una sesión ya finalizada.');
    }
    segmentIds.add(id);
    nursingSegments.push({
      id,
      sessionId,
      side: side as BreastSide,
      startedAt,
      endedAt,
    });
  }

  const diaperChanges: DiaperChange[] = [];
  const diaperIds = new Set<string>();
  for (const item of rawDiapers) {
    if (!isRecord(item)) {
      return fail('Registro inválido en diaperChanges.');
    }
    const id = item['id'];
    const changedAt = item['changedAt'];
    const type = item['type'];
    const amount = item['amount'];
    const stoolColor = item['stoolColor'];
    const notes = item['notes'];

    if (
      !isNonEmptyString(id) ||
      typeof changedAt !== 'number' ||
      typeof type !== 'string' ||
      (amount !== null && typeof amount !== 'string') ||
      (stoolColor !== null && typeof stoolColor !== 'string') ||
      !isNullableString(notes)
    ) {
      return fail('Registro de pañal con tipos inválidos.');
    }
    if (diaperIds.has(id)) {
      return fail(`ID duplicado en diaperChanges: ${id}.`);
    }

    const validation = validateAndNormalizeDiaperInput({
      changedAt,
      type: type as DiaperType,
      amount: amount as DiaperAmount | null,
      stoolColor: stoolColor as StoolColor | null,
      notes,
    });
    if (!validation.valid) {
      return fail(`Pañal inválido (${id}): ${validation.error}`);
    }

    diaperIds.add(id);
    diaperChanges.push({
      id,
      ...validation.normalized,
    });
  }

  const maternalDiscomforts: MaternalDiscomfort[] = [];
  const discomfortIds = new Set<string>();
  for (const item of rawDiscomforts) {
    if (!isRecord(item)) {
      return fail('Registro inválido en maternalDiscomforts.');
    }
    const id = item['id'];
    const recordedAt = item['recordedAt'];
    const symptomType = item['symptomType'];
    const affectedSide = item['affectedSide'];
    const severity = item['severity'];
    const note = item['note'];

    if (
      !isNonEmptyString(id) ||
      typeof recordedAt !== 'number' ||
      typeof symptomType !== 'string' ||
      typeof affectedSide !== 'string' ||
      typeof severity !== 'string' ||
      !isNullableString(note)
    ) {
      return fail('Registro de molestia materna con tipos inválidos.');
    }
    if (discomfortIds.has(id)) {
      return fail(`ID duplicado en maternalDiscomforts: ${id}.`);
    }

    const validation = validateDiscomfortInput({
      recordedAt,
      symptomType: symptomType as DiscomfortSymptomType,
      affectedSide: affectedSide as AffectedSide,
      severity: severity as DiscomfortSeverity,
      note,
    });
    if (!validation.valid) {
      return fail(`Molestia inválida (${id}): ${validation.error}`);
    }

    discomfortIds.add(id);
    maternalDiscomforts.push({
      id,
      ...validation.normalized,
    });
  }

  return {
    valid: true,
    envelope: {
      app: 'emma-app',
      backupFormatVersion: CURRENT_BACKUP_FORMAT_VERSION,
      schemaVersion,
      exportedAt,
      counts: expectedCounts,
      data: {
        appSettings,
        nursingSessions,
        nursingSegments,
        diaperChanges,
        maternalDiscomforts,
      },
    },
  };
}
