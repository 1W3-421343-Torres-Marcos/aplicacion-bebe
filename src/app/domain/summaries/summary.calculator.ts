import { resolveNursingStatus } from '../breastfeeding/breastfeeding.calculator';
import { NursingSession, SideBalanceSummary } from '../breastfeeding/breastfeeding.model';
import { calculateDiaperCounts } from '../diapers/diapers.calculator';
import { DiaperChange } from '../diapers/diapers.model';
import {
  filterDiscomfortsByRange,
  groupDiscomforts,
} from '../discomforts/discomforts.calculator';
import { BottleFeeding, MilkExtraction } from '../milk-bank/milk-bank.model';
import {
  DailyTrendPoint,
  DateRangeBounds,
  PeriodSummaryInput,
  PeriodSummarySnapshot,
  SummaryPeriod,
} from './summary.model';

interface RangeNursingMetrics {
  readonly leftMs: number;
  readonly rightMs: number;
  readonly totalMs: number;
  readonly leftSegmentsCount: number;
  readonly rightSegmentsCount: number;
  readonly sessionsCount: number;
}

interface RangeMilkMetrics {
  readonly extractionsCount: number;
  readonly extractedMilkMl: number;
  readonly bottleFeedingsCount: number;
  readonly bottleExpressedMilkMl: number;
  readonly bottleFormulaMl: number;
  readonly bottleTotalMl: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function periodDaysCount(period: SummaryPeriod): number {
  return period === 'today' ? 1 : period === '7d' ? 7 : 30;
}

function calculateRangeNursingMetrics(
  sessions: readonly NursingSession[],
  startMs: number,
  endMs: number,
  nowMs: number,
): RangeNursingMetrics {
  const effectiveEnd = Math.min(endMs, nowMs);
  let leftMs = 0;
  let rightMs = 0;
  let leftSegmentsCount = 0;
  let rightSegmentsCount = 0;
  let sessionsCount = 0;

  for (const session of sessions) {
    let hasOverlapInRange = false;

    for (const seg of session.segments) {
      const segEnd = seg.endedAt ?? nowMs;
      const overlapStart = Math.max(seg.startedAt, startMs);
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

    const startedInRange = session.startedAt >= startMs && session.startedAt <= endMs;
    if (startedInRange || hasOverlapInRange) {
      sessionsCount += 1;
    }
  }

  return {
    leftMs,
    rightMs,
    totalMs: leftMs + rightMs,
    leftSegmentsCount,
    rightSegmentsCount,
    sessionsCount,
  };
}

function calculateRangeMilkMetrics(
  extractions: readonly MilkExtraction[],
  bottleFeedings: readonly BottleFeeding[],
  startMs: number,
  endMs: number,
): RangeMilkMetrics {
  let extractionsCount = 0;
  let extractedMilkMl = 0;
  for (const extraction of extractions) {
    if (extraction.startedAt >= startMs && extraction.startedAt <= endMs) {
      extractionsCount += 1;
      extractedMilkMl += extraction.volumeMl;
    }
  }

  let bottleFeedingsCount = 0;
  let bottleExpressedMilkMl = 0;
  let bottleFormulaMl = 0;
  for (const bottle of bottleFeedings) {
    if (bottle.fedAt >= startMs && bottle.fedAt <= endMs) {
      bottleFeedingsCount += 1;
      if (bottle.source === 'expressed_milk') {
        bottleExpressedMilkMl += bottle.volumeMl;
      } else {
        bottleFormulaMl += bottle.volumeMl;
      }
    }
  }

  return {
    extractionsCount,
    extractedMilkMl,
    bottleFeedingsCount,
    bottleExpressedMilkMl,
    bottleFormulaMl,
    bottleTotalMl: bottleExpressedMilkMl + bottleFormulaMl,
  };
}

function buildDailyTrend(
  period: SummaryPeriod,
  nowMs: number,
  sessions: readonly NursingSession[],
  diaperChanges: readonly DiaperChange[],
  extractions: readonly MilkExtraction[],
  bottleFeedings: readonly BottleFeeding[],
): readonly DailyTrendPoint[] {
  const ref = new Date(nowMs);
  const totalDays = periodDaysCount(period);
  const points: DailyTrendPoint[] = [];

  for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
    const dayStart = new Date(
      ref.getFullYear(),
      ref.getMonth(),
      ref.getDate() - offset,
      0,
      0,
      0,
      0,
    );
    const dayStartMs = dayStart.getTime();
    const dayEndMs = new Date(
      dayStart.getFullYear(),
      dayStart.getMonth(),
      dayStart.getDate(),
      23,
      59,
      59,
      999,
    ).getTime();

    const nursing = calculateRangeNursingMetrics(sessions, dayStartMs, dayEndMs, nowMs);
    const milk = calculateRangeMilkMetrics(extractions, bottleFeedings, dayStartMs, dayEndMs);
    const dayDiapers = diaperChanges.filter(
      (item) => item.changedAt >= dayStartMs && item.changedAt <= dayEndMs,
    );
    const diaperCounts = calculateDiaperCounts(dayDiapers);

    const month = pad2(dayStart.getMonth() + 1);
    const day = pad2(dayStart.getDate());

    points.push({
      dateKey: `${dayStart.getFullYear()}-${month}-${day}`,
      shortLabel: `${day}/${month}`,
      dayStartMs,
      dayEndMs,
      nursingSessionsCount: nursing.sessionsCount,
      nursingMinutes: Math.round(nursing.totalMs / 60_000),
      extractedMilkMl: milk.extractedMilkMl,
      bottleTotalMl: milk.bottleTotalMl,
      bottleExpressedMilkMl: milk.bottleExpressedMilkMl,
      bottleFormulaMl: milk.bottleFormulaMl,
      diapersTotal: diaperCounts.total,
      diapersWetCount: diaperCounts.wetCount,
      diapersDirtyCount: diaperCounts.dirtyCount,
    });
  }

  return points;
}

/** Computes local device calendar bounds [startMs, endMs] for today, 7d, or 30d. */
export function resolvePeriodBounds(
  period: SummaryPeriod,
  nowMs: number,
): DateRangeBounds {
  const ref = new Date(nowMs);
  const daysOffset = periodDaysCount(period) - 1;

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
  const extractions = input.milkExtractions ?? [];
  const bottleFeedings = input.bottleFeedings ?? [];

  const nursing = calculateRangeNursingMetrics(
    input.nursingSessions,
    bounds.startMs,
    bounds.endMs,
    input.nowMs,
  );
  const milk = calculateRangeMilkMetrics(
    extractions,
    bottleFeedings,
    bounds.startMs,
    bounds.endMs,
  );

  const sideBalance: SideBalanceSummary =
    nursing.totalMs === 0
      ? {
          leftMs: 0,
          rightMs: 0,
          totalMs: 0,
          leftPercent: 0,
          rightPercent: 0,
          leftSegmentsCount: nursing.leftSegmentsCount,
          rightSegmentsCount: nursing.rightSegmentsCount,
        }
      : {
          leftMs: nursing.leftMs,
          rightMs: nursing.rightMs,
          totalMs: nursing.totalMs,
          leftPercent: Math.round((nursing.leftMs / nursing.totalMs) * 100),
          rightPercent: 100 - Math.round((nursing.leftMs / nursing.totalMs) * 100),
          leftSegmentsCount: nursing.leftSegmentsCount,
          rightSegmentsCount: nursing.rightSegmentsCount,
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

  const dailyTrend = buildDailyTrend(
    input.period,
    input.nowMs,
    input.nursingSessions,
    input.diaperChanges,
    extractions,
    bottleFeedings,
  );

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
      nursingSessionsCount: nursing.sessionsCount,
      nursingTotalMs: nursing.totalMs,
      nursingMinutes: Math.round(nursing.totalMs / 60_000),
      diapers,
      discomfortsCount: rangedDiscomforts.length,
      extractionsCount: milk.extractionsCount,
      extractedMilkMl: milk.extractedMilkMl,
      bottleFeedingsCount: milk.bottleFeedingsCount,
      bottleExpressedMilkMl: milk.bottleExpressedMilkMl,
      bottleFormulaMl: milk.bottleFormulaMl,
      bottleTotalMl: milk.bottleTotalMl,
    },
    sideBalance,
    groupedDiscomforts,
    dailyTrend,
  };
}
