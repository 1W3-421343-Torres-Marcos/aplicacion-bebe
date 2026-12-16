import {
  BreastSide,
  ManualNursingSessionInput,
  NursingSegment,
  NursingSession,
  NursingSessionMetrics,
  NursingStatusSummary,
  SideBalanceSummary,
  ValidationResult,
} from './breastfeeding.model';

const MAX_NOTES_LENGTH = 300;

export function oppositeBreastSide(side: BreastSide): BreastSide {
  return side === 'left' ? 'right' : 'left';
}

export function sortSegmentsChronologically(
  segments: readonly NursingSegment[],
): NursingSegment[] {
  return [...segments].sort((a, b) => a.startedAt - b.startedAt);
}

export function calculateSegmentDurationMs(segment: NursingSegment, nowMs: number): number {
  const end = segment.endedAt ?? nowMs;
  return Math.max(0, end - segment.startedAt);
}

export function calculateSessionMetrics(
  session: NursingSession,
  nowMs: number,
): NursingSessionMetrics {
  const ordered = sortSegmentsChronologically(session.segments);
  const initialSide: BreastSide = ordered[0]?.side ?? 'left';

  let leftDurationMs = 0;
  let rightDurationMs = 0;
  let activeSegment: NursingSegment | null = null;

  for (const segment of ordered) {
    const duration = calculateSegmentDurationMs(segment, nowMs);
    if (segment.side === 'left') {
      leftDurationMs += duration;
    } else {
      rightDurationMs += duration;
    }
    if (segment.endedAt === null) {
      activeSegment = segment;
    }
  }

  const isActive = session.endedAt === null;
  const currentSide: BreastSide =
    activeSegment?.side ?? ordered[ordered.length - 1]?.side ?? initialSide;
  const activeSegmentDurationMs = activeSegment
    ? calculateSegmentDurationMs(activeSegment, nowMs)
    : 0;

  return {
    totalDurationMs: leftDurationMs + rightDurationMs,
    leftDurationMs,
    rightDurationMs,
    activeSegmentDurationMs,
    initialSide,
    currentSide,
    isActive,
  };
}

export function calculateSideBalance(
  sessions: readonly NursingSession[],
  nowMs: number,
): SideBalanceSummary {
  let leftMs = 0;
  let rightMs = 0;
  let leftSegmentsCount = 0;
  let rightSegmentsCount = 0;

  for (const session of sessions) {
    for (const segment of session.segments) {
      const duration = calculateSegmentDurationMs(segment, nowMs);
      if (segment.side === 'left') {
        leftMs += duration;
        leftSegmentsCount += 1;
      } else {
        rightMs += duration;
        rightSegmentsCount += 1;
      }
    }
  }

  const totalMs = leftMs + rightMs;
  if (totalMs === 0) {
    return {
      leftMs: 0,
      rightMs: 0,
      totalMs: 0,
      leftPercent: 0,
      rightPercent: 0,
      leftSegmentsCount,
      rightSegmentsCount,
    };
  }

  const leftPercent = Math.round((leftMs / totalMs) * 100);
  const rightPercent = 100 - leftPercent;

  return {
    leftMs,
    rightMs,
    totalMs,
    leftPercent,
    rightPercent,
    leftSegmentsCount,
    rightSegmentsCount,
  };
}

export function resolveNursingStatus(
  sessions: readonly NursingSession[],
  nowMs: number,
): NursingStatusSummary {
  const activeSession = sessions.find((session) => session.endedAt === null) ?? null;

  const completed = sessions
    .filter((session) => session.endedAt !== null)
    .sort((a, b) => b.startedAt - a.startedAt);
  const lastCompletedSession = completed[0] ?? null;

  const referenceSession = activeSession ?? lastCompletedSession;
  if (!referenceSession) {
    return {
      activeSession: null,
      lastCompletedSession: null,
      timeSinceLastStartMs: null,
      timeSinceLastEndMs: null,
      lastInitialSide: null,
      suggestedNextSide: 'left',
      hasHistory: false,
    };
  }

  const refInitialSide = calculateSessionMetrics(referenceSession, nowMs).initialSide;
  const lastInitialSide = lastCompletedSession
    ? calculateSessionMetrics(lastCompletedSession, nowMs).initialSide
    : refInitialSide;

  return {
    activeSession,
    lastCompletedSession,
    timeSinceLastStartMs: lastCompletedSession
      ? Math.max(0, nowMs - lastCompletedSession.startedAt)
      : null,
    timeSinceLastEndMs:
      lastCompletedSession && lastCompletedSession.endedAt !== null
        ? Math.max(0, nowMs - lastCompletedSession.endedAt)
        : null,
    lastInitialSide,
    suggestedNextSide: oppositeBreastSide(refInitialSide),
    hasHistory: true,
  };
}

export function validateManualNursingSession(
  input: ManualNursingSessionInput,
): ValidationResult {
  if (input.segments.length === 0) {
    return { valid: false, error: 'La toma debe incluir al menos un pecho.' };
  }

  if (input.notes !== null && input.notes.trim().length > MAX_NOTES_LENGTH) {
    return {
      valid: false,
      error: `La nota no puede superar los ${MAX_NOTES_LENGTH} caracteres.`,
    };
  }

  const ordered = [...input.segments].sort((a, b) => a.startedAt - b.startedAt);

  for (let i = 0; i < ordered.length; i += 1) {
    const seg = ordered[i];
    if (seg.side !== 'left' && seg.side !== 'right') {
      return { valid: false, error: 'El pecho seleccionado no es válido.' };
    }
    if (!Number.isFinite(seg.startedAt) || !Number.isFinite(seg.endedAt)) {
      return { valid: false, error: 'Los horarios de la toma no son válidos.' };
    }
    if (seg.startedAt <= 0 || seg.endedAt <= 0) {
      return { valid: false, error: 'Los horarios de la toma deben ser positivos.' };
    }
    if (seg.endedAt <= seg.startedAt) {
      return {
        valid: false,
        error: 'La hora de fin debe ser posterior a la hora de inicio en cada lado.',
      };
    }
    if (i > 0 && ordered[i - 1].endedAt > seg.startedAt) {
      return {
        valid: false,
        error: 'Los segmentos de la toma no pueden superponerse en el tiempo.',
      };
    }
  }

  return { valid: true };
}
