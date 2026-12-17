import {
  AffectedSide,
  DiscomfortGroupSummary,
  DiscomfortSeverity,
  DiscomfortSymptomType,
  DiscomfortValidationResult,
  MaternalDiscomfort,
  MaternalDiscomfortInput,
} from './discomforts.model';

const MAX_NOTE_LENGTH = 200;

const VALID_SYMPTOMS: readonly DiscomfortSymptomType[] = [
  'latch_pain',
  'cracks',
  'engorgement',
  'redness',
  'other',
];

const VALID_SIDES: readonly AffectedSide[] = ['left', 'right', 'both'];

const VALID_SEVERITIES: readonly DiscomfortSeverity[] = ['mild', 'moderate', 'high'];

const SEVERITY_RANK: Record<DiscomfortSeverity, number> = {
  mild: 1,
  moderate: 2,
  high: 3,
};

export function validateDiscomfortInput(
  input: MaternalDiscomfortInput,
): DiscomfortValidationResult {
  if (!Number.isFinite(input.recordedAt) || input.recordedAt <= 0) {
    return { valid: false, error: 'La fecha y hora deben ser válidas.' };
  }
  if (!VALID_SYMPTOMS.includes(input.symptomType)) {
    return { valid: false, error: 'El tipo de molestia no es válido.' };
  }
  if (!VALID_SIDES.includes(input.affectedSide)) {
    return { valid: false, error: 'El pecho afectado no es válido.' };
  }
  if (!VALID_SEVERITIES.includes(input.severity)) {
    return { valid: false, error: 'La intensidad seleccionada no es válida.' };
  }

  const trimmedNote = input.note !== null ? input.note.trim() : '';
  if (trimmedNote.length > MAX_NOTE_LENGTH) {
    return {
      valid: false,
      error: `La nota no puede superar los ${MAX_NOTE_LENGTH} caracteres.`,
    };
  }

  return {
    valid: true,
    normalized: {
      recordedAt: Math.floor(input.recordedAt),
      symptomType: input.symptomType,
      affectedSide: input.affectedSide,
      severity: input.severity,
      note: trimmedNote.length > 0 ? trimmedNote : null,
    },
  };
}

export function filterDiscomfortsByRange(
  records: readonly MaternalDiscomfort[],
  startMs: number,
  endMs: number,
): MaternalDiscomfort[] {
  return records.filter(
    (item) => item.recordedAt >= startMs && item.recordedAt <= endMs,
  );
}

export function groupDiscomforts(
  records: readonly MaternalDiscomfort[],
): DiscomfortGroupSummary[] {
  const groups = new Map<string, DiscomfortGroupSummary>();

  for (const record of records) {
    const key = `${record.symptomType}::${record.affectedSide}`;
    const existing = groups.get(key);

    if (!existing) {
      groups.set(key, {
        symptomType: record.symptomType,
        affectedSide: record.affectedSide,
        count: 1,
        maxSeverity: record.severity,
        latestRecordedAt: record.recordedAt,
      });
      continue;
    }

    const maxSeverity =
      SEVERITY_RANK[record.severity] > SEVERITY_RANK[existing.maxSeverity]
        ? record.severity
        : existing.maxSeverity;

    groups.set(key, {
      symptomType: existing.symptomType,
      affectedSide: existing.affectedSide,
      count: existing.count + 1,
      maxSeverity,
      latestRecordedAt: Math.max(existing.latestRecordedAt, record.recordedAt),
    });
  }

  return [...groups.values()].sort((a, b) => {
    const sevDiff = SEVERITY_RANK[b.maxSeverity] - SEVERITY_RANK[a.maxSeverity];
    if (sevDiff !== 0) {
      return sevDiff;
    }
    if (b.count !== a.count) {
      return b.count - a.count;
    }
    return b.latestRecordedAt - a.latestRecordedAt;
  });
}
