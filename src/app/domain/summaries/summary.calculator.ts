import { resolveNursingStatus } from '../breastfeeding/breastfeeding.calculator';
import { SideBalanceSummary } from '../breastfeeding/breastfeeding.model';
import { calculateDiaperCounts } from '../diapers/diapers.calculator';
import {
  filterDiscomfortsByRange,
  groupDiscomforts,
} from '../discomforts/discomforts.calculator';
import {
  DateRangeBounds,
  PeriodSummaryInput,
  PeriodSummarySnapshot,
  SummaryPeriod,
} from './summary.model';

/** Computes local device calendar bounds [startMs, endMs] for today, 7d, or 30d. */
export function resolvePeriodBounds(
  period: SummaryPeriod,
  nowMs: number,
): DateRangeBounds {
  const ref = new Date(nowMs);
  const daysOffset = period === 'today' ? 0 : period === '7d' ? 6 : 29;

  const startMs = new Date(
    ref.getFullYear(),
    ref.getMonth(),
    ref.getDate() - daysOffset,
    0,
    0,
    0,
    0,
  ).getTime();

  const endMs = new Date(
    ref.getFullYear(),
    ref.getMonth(),
    ref.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();

  return { startMs, endMs };
}

export function calculatePeriodSummary(
  input: PeriodSummaryInput,
): PeriodSummarySnapshot {
  const bounds = resolvePeriodBounds(input.period, input.nowMs);
  const effectiveEnd = Math.min(bounds.endMs, input.nowMs);

  let leftMs = 0;
  let rightMs = 0;
  let leftSegmentsCount = 0;
  let rightSegmentsCount = 0;
  let nursingSessionsCount = 0;

  for (const session of input.nursingSessions) {
    let hasOverlapInRange = false;

    for (const seg of session.segments) {
      const segEnd = seg.endedAt ?? input.nowMs;
      const overlapStart = Math.max(seg.startedAt, bounds.startMs);
      const overlapEnd = Math.min(segEnd, effectiveEnd);
      const duration = Math.max(0, overlapEnd - overlapStart);

      if (duration > 0) {
        hasOverlapInRange = true;
        if (seg.side === 'left') {
          leftMs += duration;
          leftSegmentsCount += 1;
        } else {
          rightMs += duration;
          rightSegmentsCount += 1;
        }
      }
    }

    const startedInRange =
      session.startedAt >= bounds.startMs && session.startedAt <= bounds.endMs;
    if (startedInRange || hasOverlapInRange) {
      nursingSessionsCount += 1;
    }
  }

  const nursingTotalMs = leftMs + rightMs;
  const sideBalance: SideBalanceSummary =
    nursingTotalMs === 0
      ? {
          leftMs: 0,
          rightMs: 0,
          totalMs: 0,
          leftPercent: 0,
          rightPercent: 0,
          leftSegmentsCount,
          rightSegmentsCount,
        }
      : {
          leftMs,
          rightMs,
          totalMs: nursingTotalMs,
          leftPercent: Math.round((leftMs / nursingTotalMs) * 100),
          rightPercent: 100 - Math.round((leftMs / nursingTotalMs) * 100),
          leftSegmentsCount,
          rightSegmentsCount,
        };

  const rangedDiapers = input.diaperChanges.filter(
    (item) => item.changedAt >= bounds.startMs && item.changedAt <= bounds.endMs,
  );
  const diapers = calculateDiaperCounts(rangedDiapers);

  const rangedDiscomforts = filterDiscomfortsByRange(
    input.maternalDiscomforts,
    bounds.startMs,
    bounds.endMs,
  );
  const groupedDiscomforts = groupDiscomforts(rangedDiscomforts);

  const sortedDiapersDesc = [...input.diaperChanges].sort(
    (a, b) => b.changedAt - a.changedAt,
  );
  const latestDiaper = sortedDiapersDesc[0] ?? null;

  return {
    period: input.period,
    bounds,
    currentStatus: {
      nursing: resolveNursingStatus(input.nursingSessions, input.nowMs),
      latestDiaper,
      timeSinceLastDiaperMs: latestDiaper
        ? Math.max(0, input.nowMs - latestDiaper.changedAt)
        : null,
    },
    totals: {
      nursingSessionsCount,
      nursingTotalMs,
      nursingMinutes: Math.round(nursingTotalMs / 60_000),
      diapers,
      discomfortsCount: rangedDiscomforts.length,
      extractedMilkMl: 0,
      bottleExpressedMilkMl: 0,
      bottleFormulaMl: 0,
    },
    sideBalance,
    groupedDiscomforts,
  };
}
