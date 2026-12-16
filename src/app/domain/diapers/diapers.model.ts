export type DiaperType = 'wet' | 'dirty' | 'both';

export type DiaperAmount = 'light' | 'medium' | 'heavy';

export type StoolColor = 'meconium' | 'transitional' | 'mustard_yellow' | 'alert';

export interface DiaperChange {
  readonly id: string;
  readonly changedAt: number;
  readonly type: DiaperType;
  readonly amount: DiaperAmount | null;
  readonly stoolColor: StoolColor | null;
  readonly notes: string | null;
}

export interface DiaperChangeInput {
  readonly changedAt: number;
  readonly type: DiaperType;
  readonly amount: DiaperAmount | null;
  readonly stoolColor: StoolColor | null;
  readonly notes: string | null;
}

export interface DiaperCountsSummary {
  readonly total: number;
  readonly wetCount: number;
  readonly dirtyCount: number;
  readonly bothCount: number;
  readonly alertCount: number;
}

export interface NeonatalDiaperGuide {
  readonly dayOfLife: number;
  readonly dayLabel: string;
  readonly expectedWetTarget: number;
  readonly expectedWetLabel: string;
  readonly expectedStoolLabel: string;
  readonly isDiagnostic: false;
  readonly disclaimer: string;
}

export type DiaperValidationResult =
  | { readonly valid: true; readonly normalized: DiaperChangeInput }
  | { readonly valid: false; readonly error: string };
