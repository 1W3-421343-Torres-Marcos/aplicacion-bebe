import {
  ActiveSleepMetrics,
  EvaluatedWeightRecord,
  GrowthValidationResult,
  PediatricVisit,
  PediatricVisitInput,
  PediatricVisitsSummary,
  QuickLogCategory,
  QuickLogInput,
  SleepSession,
  SleepSessionInput,
  SleepSummary,
  WeightRecord,
  WeightRecordInput,
  WeightSummary,
} from './growth-sleep.model';

export const VALID_QUICK_LOG_CATEGORIES: readonly QuickLogCategory[] = [
  'medication',
  'vitamin',
  'note',
];

const MAX_WEIGHT_GRAMS = 30_000;

function normalizeNullableText(value: string | null, maxLength: number): string | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return trimmed.slice(0, maxLength);
}

function isPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function startOfLocalDayMs(nowMs: number): number {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function endOfLocalDayMs(nowMs: number): number {
  const date = new Date(nowMs);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();
}

export function validateWeightRecordInput(
  input: WeightRecordInput,
): GrowthValidationResult<WeightRecordInput> {
  if (!isPositiveInt(input.measuredAt)) {
    return { valid: false, error: 'La fecha de medición de peso no es válida.' };
  }
  if (!isPositiveInt(input.weightGrams) || input.weightGrams > MAX_WEIGHT_GRAMS) {
    return {
      valid: false,
      error: `Ingresá un peso entero válido en gramos (1 a ${MAX_WEIGHT_GRAMS} g).`,
    };
  }

  return {
    valid: true,
    normalized: {
      measuredAt: input.measuredAt,
      weightGrams: input.weightGrams,
      notes: normalizeNullableText(input.notes, 300),
    },
  };
}

/** Evaluates weights chronologically in integer grams and returns newest-first list. */
export function evaluateWeightRecords(records: readonly WeightRecord[]): WeightSummary {
  if (records.length === 0) {
    return {
      latest: null,
      minGrams: null,
      maxGrams: null,
      recordsDesc: [],
    };
  }

  const asc = [...records].sort((a, b) =>
    a.measuredAt !== b.measuredAt
      ? a.measuredAt - b.measuredAt
      : a.id.localeCompare(b.id),
  );

  const firstGrams = asc[0].weightGrams;
  let minGrams = firstGrams;
  let maxGrams = firstGrams;

  const evaluatedAsc: EvaluatedWeightRecord[] = asc.map((record, index) => {
    if (record.weightGrams < minGrams) {
      minGrams = record.weightGrams;
    }
    if (record.weightGrams > maxGrams) {
      maxGrams = record.weightGrams;
    }

    const previous = index > 0 ? asc[index - 1] : null;
    return {
      record,
      deltaFromPreviousGrams: previous
        ? record.weightGrams - previous.weightGrams
        : null,
      deltaFromFirstGrams: index > 0 ? record.weightGrams - firstGrams : null,
    };
  });

  const recordsDesc = [...evaluatedAsc].reverse();

  return {
    latest: recordsDesc[0] ?? null,
    minGrams,
    maxGrams,
    recordsDesc,
  };
}

export function validatePediatricVisitInput(
  input: PediatricVisitInput,
): GrowthValidationResult<PediatricVisitInput> {
  if (!isPositiveInt(input.visitedAt)) {
    return { valid: false, error: 'La fecha de la consulta no es válida.' };
  }
  const notes = input.notes.trim().slice(0, 600);
  if (notes.length === 0) {
    return { valid: false, error: 'Ingresá una nota de la consulta pediátrica.' };
  }
  if (
    input.nextVisitAt !== null &&
    (!isPositiveInt(input.nextVisitAt) || input.nextVisitAt < input.visitedAt)
  ) {
    return {
      valid: false,
      error: 'El próximo control no puede ser anterior a la consulta actual.',
    };
  }

  return {
    valid: true,
    normalized: {
      visitedAt: input.visitedAt,
      doctorName: normalizeNullableText(input.doctorName, 120),
      notes,
      nextVisitAt: input.nextVisitAt,
    },
  };
}

export function summarizePediatricVisits(
  visits: readonly PediatricVisit[],
  nowMs: number,
): PediatricVisitsSummary {
  const visitsDesc = [...visits].sort((a, b) =>
    b.visitedAt !== a.visitedAt ? b.visitedAt - a.visitedAt : b.id.localeCompare(a.id),
  );

  const dayStart = startOfLocalDayMs(nowMs);
  const upcoming = visits
    .filter((visit) => visit.nextVisitAt !== null && visit.nextVisitAt >= dayStart)
    .sort((a, b) => (a.nextVisitAt ?? 0) - (b.nextVisitAt ?? 0));

  return {
    lastVisit: visitsDesc[0] ?? null,
    nextScheduledVisit: upcoming[0] ?? null,
    visitsDesc,
  };
}

export function validateSleepSessionInput(
  input: SleepSessionInput,
): GrowthValidationResult<SleepSessionInput> {
  if (!isPositiveInt(input.startedAt)) {
    return { valid: false, error: 'La hora de inicio de sueño no es válida.' };
  }
  if (
    input.endedAt !== null &&
    (!isPositiveInt(input.endedAt) || input.endedAt < input.startedAt)
  ) {
    return {
      valid: false,
      error: 'La hora de despertar no puede ser anterior al inicio del sueño.',
    };
  }

  return {
    valid: true,
    normalized: {
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      notes: normalizeNullableText(input.notes, 300),
    },
  };
}

export function calculateSleepDurationMs(
  session: SleepSession,
  nowMs: number,
): number {
  const end = session.endedAt ?? nowMs;
  return Math.max(0, end - session.startedAt);
}

export function calculateActiveSleepMetrics(
  session: SleepSession,
  nowMs: number,
): ActiveSleepMetrics {
  return {
    session,
    elapsedMs: calculateSleepDurationMs(session, nowMs),
  };
}

/** Summarizes active sleep, last completed sleep, and today's sleep clipped to local midnight. */
export function resolveSleepSummary(
  sessions: readonly SleepSession[],
  nowMs: number,
): SleepSummary {
  const activeSession =
    sessions.find((session) => session.endedAt === null) ?? null;

  const completedDesc = sessions
    .filter((session) => session.endedAt !== null)
    .sort((a, b) => b.startedAt - a.startedAt);

  const dayStart = startOfLocalDayMs(nowMs);
  const effectiveDayEnd = Math.min(endOfLocalDayMs(nowMs), nowMs);

  let todaySleepTotalMs = 0;
  let todayCompletedCount = 0;

  for (const session of sessions) {
    const end = session.endedAt ?? nowMs;
    const overlapStart = Math.max(session.startedAt, dayStart);
    const overlapEnd = Math.min(end, effectiveDayEnd);
    const duration = Math.max(0, overlapEnd - overlapStart);
    if (duration > 0) {
      todaySleepTotalMs += duration;
      if (session.endedAt !== null) {
        todayCompletedCount += 1;
      }
    }
  }

  return {
    activeSession,
    lastCompletedSession: completedDesc[0] ?? null,
    todaySleepTotalMs,
    todayCompletedCount,
  };
}

export function validateQuickLogInput(
  input: QuickLogInput,
): GrowthValidationResult<QuickLogInput> {
  if (!isPositiveInt(input.loggedAt)) {
    return { valid: false, error: 'La fecha del registro rápido no es válida.' };
  }
  if (!VALID_QUICK_LOG_CATEGORIES.includes(input.category)) {
    return { valid: false, error: 'La categoría de nota rápida no es válida.' };
  }
  const label = input.label.trim().slice(0, 120);
  if (label.length === 0) {
    return { valid: false, error: 'Ingresá un título breve (ej: Vitamina D).' };
  }

  return {
    valid: true,
    normalized: {
      loggedAt: input.loggedAt,
      category: input.category,
      label,
      notes: normalizeNullableText(input.notes, 300),
    },
  };
}
