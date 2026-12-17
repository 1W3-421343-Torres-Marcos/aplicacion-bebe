export interface WeightRecord {
  readonly id: string;
  readonly measuredAt: number;
  readonly weightGrams: number;
  readonly notes: string | null;
}

export interface WeightRecordInput {
  readonly measuredAt: number;
  readonly weightGrams: number;
  readonly notes: string | null;
}

export interface EvaluatedWeightRecord {
  readonly record: WeightRecord;
  readonly deltaFromPreviousGrams: number | null;
  readonly deltaFromFirstGrams: number | null;
}

export interface WeightSummary {
  readonly latest: EvaluatedWeightRecord | null;
  readonly minGrams: number | null;
  readonly maxGrams: number | null;
  readonly recordsDesc: readonly EvaluatedWeightRecord[];
}

export interface PediatricVisit {
  readonly id: string;
  readonly visitedAt: number;
  readonly doctorName: string | null;
  readonly notes: string;
  readonly nextVisitAt: number | null;
}

export interface PediatricVisitInput {
  readonly visitedAt: number;
  readonly doctorName: string | null;
  readonly notes: string;
  readonly nextVisitAt: number | null;
}

export interface PediatricVisitsSummary {
  readonly lastVisit: PediatricVisit | null;
  readonly nextScheduledVisit: PediatricVisit | null;
  readonly visitsDesc: readonly PediatricVisit[];
}

export interface SleepSession {
  readonly id: string;
  readonly startedAt: number;
  readonly endedAt: number | null;
  readonly notes: string | null;
}

export interface SleepSessionInput {
  readonly startedAt: number;
  readonly endedAt: number | null;
  readonly notes: string | null;
}

export interface ActiveSleepMetrics {
  readonly session: SleepSession;
  readonly elapsedMs: number;
}

export interface SleepSummary {
  readonly activeSession: SleepSession | null;
  readonly lastCompletedSession: SleepSession | null;
  readonly todaySleepTotalMs: number;
  readonly todayCompletedCount: number;
}

export type QuickLogCategory = 'medication' | 'vitamin' | 'note';

export interface QuickLogRecord {
  readonly id: string;
  readonly loggedAt: number;
  readonly category: QuickLogCategory;
  readonly label: string;
  readonly notes: string | null;
}

export interface QuickLogInput {
  readonly loggedAt: number;
  readonly category: QuickLogCategory;
  readonly label: string;
  readonly notes: string | null;
}

export type GrowthValidationResult<T> =
  | { readonly valid: true; readonly normalized: T }
  | { readonly valid: false; readonly error: string };
