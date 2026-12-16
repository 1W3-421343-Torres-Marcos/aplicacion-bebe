import {
  DiaperAmount,
  DiaperChange,
  DiaperChangeInput,
  DiaperCountsSummary,
  DiaperType,
  DiaperValidationResult,
  NeonatalDiaperGuide,
  StoolColor,
} from './diapers.model';

const MAX_NOTES_LENGTH = 300;
const VALID_TYPES: readonly DiaperType[] = ['wet', 'dirty', 'both'];
const VALID_AMOUNTS: readonly DiaperAmount[] = ['light', 'medium', 'heavy'];
const VALID_STOOL_COLORS: readonly StoolColor[] = [
  'meconium',
  'transitional',
  'mustard_yellow',
  'alert',
];

const ORIENTATIVE_DISCLAIMER =
  'Guía orientativa informativa; no es diagnóstica ni reemplaza la evaluación del pediatra. Ante señales de alerta o dudas, consultá al equipo médico.';

export function sanitizeStoolColorForType(
  type: DiaperType,
  stoolColor: StoolColor | null,
): StoolColor | null {
  return type === 'wet' ? null : stoolColor;
}

export function validateAndNormalizeDiaperInput(
  input: DiaperChangeInput,
): DiaperValidationResult {
  if (!Number.isFinite(input.changedAt) || input.changedAt <= 0) {
    return { valid: false, error: 'La fecha y hora del pañal deben ser válidas.' };
  }
  if (!VALID_TYPES.includes(input.type)) {
    return { valid: false, error: 'El tipo de pañal no es válido.' };
  }
  if (input.amount !== null && !VALID_AMOUNTS.includes(input.amount)) {
    return { valid: false, error: 'La cantidad seleccionada no es válida.' };
  }
  if (input.type === 'wet' && input.stoolColor !== null) {
    return {
      valid: false,
      error: 'El color de deposición solo aplica cuando hay caca o ambos.',
    };
  }
  if (input.stoolColor !== null && !VALID_STOOL_COLORS.includes(input.stoolColor)) {
    return { valid: false, error: 'El color de deposición seleccionado no es válido.' };
  }

  const trimmedNotes = input.notes !== null ? input.notes.trim() : '';
  if (trimmedNotes.length > MAX_NOTES_LENGTH) {
    return {
      valid: false,
      error: `La nota no puede superar los ${MAX_NOTES_LENGTH} caracteres.`,
    };
  }

  return {
    valid: true,
    normalized: {
      changedAt: Math.floor(input.changedAt),
      type: input.type,
      amount: input.amount,
      stoolColor: sanitizeStoolColorForType(input.type, input.stoolColor),
      notes: trimmedNotes.length > 0 ? trimmedNotes : null,
    },
  };
}

export function calculateDiaperCounts(
  changes: readonly DiaperChange[],
): DiaperCountsSummary {
  let wetCount = 0;
  let dirtyCount = 0;
  let bothCount = 0;
  let alertCount = 0;

  for (const item of changes) {
    if (item.type === 'wet' || item.type === 'both') {
      wetCount += 1;
    }
    if (item.type === 'dirty' || item.type === 'both') {
      dirtyCount += 1;
    }
    if (item.type === 'both') {
      bothCount += 1;
    }
    if (item.stoolColor === 'alert') {
      alertCount += 1;
    }
  }

  return {
    total: changes.length,
    wetCount,
    dirtyCount,
    bothCount,
    alertCount,
  };
}

/** Computes 1-based neonatal day of life using local calendar dates, or null if unavailable. */
export function calculateBabyDayOfLife(
  birthAtMs: number | null,
  nowMs: number,
): number | null {
  if (birthAtMs === null || !Number.isFinite(birthAtMs) || birthAtMs <= 0) {
    return null;
  }
  const birth = new Date(birthAtMs);
  const now = new Date(nowMs);
  const birthMidnight = new Date(
    birth.getFullYear(),
    birth.getMonth(),
    birth.getDate(),
  ).getTime();
  const nowMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();

  if (nowMidnight < birthMidnight) {
    return null;
  }
  const diffDays = Math.round((nowMidnight - birthMidnight) / 86_400_000);
  return diffDays + 1;
}

export function getNeonatalDiaperGuide(dayOfLife: number): NeonatalDiaperGuide {
  const safeDay = Number.isFinite(dayOfLife) ? Math.max(1, Math.floor(dayOfLife)) : 1;

  if (safeDay === 1) {
    return {
      dayOfLife: 1,
      dayLabel: 'Día 1 de vida',
      expectedWetTarget: 1,
      expectedWetLabel: '~1 pañal mojado',
      expectedStoolLabel: 'Meconio (oscuro/verdoso)',
      isDiagnostic: false,
      disclaimer: ORIENTATIVE_DISCLAIMER,
    };
  }
  if (safeDay === 2) {
    return {
      dayOfLife: 2,
      dayLabel: 'Día 2 de vida',
      expectedWetTarget: 2,
      expectedWetLabel: '~2 pañales mojados',
      expectedStoolLabel: 'Meconio o inicio de transición',
      isDiagnostic: false,
      disclaimer: ORIENTATIVE_DISCLAIMER,
    };
  }
  if (safeDay === 3) {
    return {
      dayOfLife: 3,
      dayLabel: 'Día 3 de vida',
      expectedWetTarget: 3,
      expectedWetLabel: '~3 pañales mojados',
      expectedStoolLabel: 'Transición (verdoso-amarronado)',
      isDiagnostic: false,
      disclaimer: ORIENTATIVE_DISCLAIMER,
    };
  }
  if (safeDay === 4) {
    return {
      dayOfLife: 4,
      dayLabel: 'Día 4 de vida',
      expectedWetTarget: 4,
      expectedWetLabel: '~4 pañales mojados',
      expectedStoolLabel: 'Transición hacia amarillo',
      isDiagnostic: false,
      disclaimer: ORIENTATIVE_DISCLAIMER,
    };
  }
  if (safeDay === 5) {
    return {
      dayOfLife: 5,
      dayLabel: 'Día 5 de vida',
      expectedWetTarget: 5,
      expectedWetLabel: '5 a 6 pañales mojados',
      expectedStoolLabel: 'Amarillo mostaza blando',
      isDiagnostic: false,
      disclaimer: ORIENTATIVE_DISCLAIMER,
    };
  }

  return {
    dayOfLife: safeDay,
    dayLabel: safeDay === 6 ? 'Día 6+ de vida' : `Día ${safeDay} de vida (6+)`,
    expectedWetTarget: 6,
    expectedWetLabel: '6+ pañales mojados',
    expectedStoolLabel: 'Amarillo mostaza frecuente',
    isDiagnostic: false,
    disclaimer: ORIENTATIVE_DISCLAIMER,
  };
}
