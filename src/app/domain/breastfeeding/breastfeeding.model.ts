export type BreastSide = 'left' | 'right';

export interface NursingSegment {
  readonly id: string;
  readonly sessionId: string;
  readonly side: BreastSide;
  readonly startedAt: number;
  readonly endedAt: number | null;
}

export interface NursingSession {
  readonly id: string;
  readonly startedAt: number;
  readonly endedAt: number | null;
  readonly notes: string | null;
  readonly segments: readonly NursingSegment[];
}

export interface NursingSessionMetrics {
  readonly totalDurationMs: number;
  readonly leftDurationMs: number;
  readonly rightDurationMs: number;
  readonly activeSegmentDurationMs: number;
  readonly initialSide: BreastSide;
  readonly currentSide: BreastSide;
  readonly isActive: boolean;
}

export interface SideBalanceSummary {
  readonly leftMs: number;
  readonly rightMs: number;
  readonly totalMs: number;
  readonly leftPercent: number;
  readonly rightPercent: number;
  readonly leftSegmentsCount: number;
  readonly rightSegmentsCount: number;
}

export interface NursingStatusSummary {
  readonly activeSession: NursingSession | null;
  readonly lastCompletedSession: NursingSession | null;
  readonly timeSinceLastStartMs: number | null;
  readonly timeSinceLastEndMs: number | null;
  readonly lastInitialSide: BreastSide | null;
  readonly suggestedNextSide: BreastSide;
  readonly hasHistory: boolean;
}

export interface ManualNursingSegmentInput {
  readonly side: BreastSide;
  readonly startedAt: number;
  readonly endedAt: number;
}

export interface ManualNursingSessionInput {
  readonly segments: readonly ManualNursingSegmentInput[];
  readonly notes: string | null;
}

export type ValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: string };
