import {
  NursingStatusSummary,
  NursingSession,
  SideBalanceSummary,
} from '../breastfeeding/breastfeeding.model';
import { DiaperChange, DiaperCountsSummary } from '../diapers/diapers.model';
import {
  DiscomfortGroupSummary,
  MaternalDiscomfort,
} from '../discomforts/discomforts.model';
import { BottleFeeding, MilkExtraction } from '../milk-bank/milk-bank.model';

export type SummaryPeriod = 'today' | '7d' | '30d';

export interface DateRangeBounds {
  readonly startMs: number;
  readonly endMs: number;
}

export interface SummaryCurrentStatus {
  readonly nursing: NursingStatusSummary;
  readonly latestDiaper: DiaperChange | null;
  readonly timeSinceLastDiaperMs: number | null;
}

export interface SummaryPeriodTotals {
  readonly nursingSessionsCount: number;
  readonly nursingTotalMs: number;
  readonly nursingMinutes: number;
  readonly diapers: DiaperCountsSummary;
  readonly discomfortsCount: number;
  readonly extractionsCount: number;
  readonly extractedMilkMl: number;
  readonly bottleFeedingsCount: number;
  readonly bottleExpressedMilkMl: number;
  readonly bottleFormulaMl: number;
  readonly bottleTotalMl: number;
}

export interface DailyTrendPoint {
  readonly dateKey: string;
  readonly shortLabel: string;
  readonly dayStartMs: number;
  readonly dayEndMs: number;
  readonly nursingSessionsCount: number;
  readonly nursingMinutes: number;
  readonly extractedMilkMl: number;
  readonly bottleTotalMl: number;
  readonly bottleExpressedMilkMl: number;
  readonly bottleFormulaMl: number;
  readonly diapersTotal: number;
  readonly diapersWetCount: number;
  readonly diapersDirtyCount: number;
}

export interface PeriodSummaryInput {
  readonly period: SummaryPeriod;
  readonly nowMs: number;
  readonly nursingSessions: readonly NursingSession[];
  readonly diaperChanges: readonly DiaperChange[];
  readonly maternalDiscomforts: readonly MaternalDiscomfort[];
  readonly milkExtractions?: readonly MilkExtraction[];
  readonly bottleFeedings?: readonly BottleFeeding[];
}

export interface PeriodSummarySnapshot {
  readonly period: SummaryPeriod;
  readonly bounds: DateRangeBounds;
  readonly currentStatus: SummaryCurrentStatus;
  readonly totals: SummaryPeriodTotals;
  readonly sideBalance: SideBalanceSummary;
  readonly groupedDiscomforts: readonly DiscomfortGroupSummary[];
  readonly dailyTrend: readonly DailyTrendPoint[];
}
