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
  readonly extractedMilkMl: number;
  readonly bottleExpressedMilkMl: number;
  readonly bottleFormulaMl: number;
}

export interface PeriodSummaryInput {
  readonly period: SummaryPeriod;
  readonly nowMs: number;
  readonly nursingSessions: readonly NursingSession[];
  readonly diaperChanges: readonly DiaperChange[];
  readonly maternalDiscomforts: readonly MaternalDiscomfort[];
}

export interface PeriodSummarySnapshot {
  readonly period: SummaryPeriod;
  readonly bounds: DateRangeBounds;
  readonly currentStatus: SummaryCurrentStatus;
  readonly totals: SummaryPeriodTotals;
  readonly sideBalance: SideBalanceSummary;
  readonly groupedDiscomforts: readonly DiscomfortGroupSummary[];
}
