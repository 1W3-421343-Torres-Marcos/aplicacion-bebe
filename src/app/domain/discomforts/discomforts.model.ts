export type DiscomfortSymptomType =
  | 'latch_pain'
  | 'cracks'
  | 'engorgement'
  | 'redness'
  | 'other';

export type AffectedSide = 'left' | 'right' | 'both';

export type DiscomfortSeverity = 'mild' | 'moderate' | 'high';

export interface MaternalDiscomfort {
  readonly id: string;
  readonly recordedAt: number;
  readonly symptomType: DiscomfortSymptomType;
  readonly affectedSide: AffectedSide;
  readonly severity: DiscomfortSeverity;
  readonly note: string | null;
}

export interface MaternalDiscomfortInput {
  readonly recordedAt: number;
  readonly symptomType: DiscomfortSymptomType;
  readonly affectedSide: AffectedSide;
  readonly severity: DiscomfortSeverity;
  readonly note: string | null;
}

export interface DiscomfortGroupSummary {
  readonly symptomType: DiscomfortSymptomType;
  readonly affectedSide: AffectedSide;
  readonly count: number;
  readonly maxSeverity: DiscomfortSeverity;
  readonly latestRecordedAt: number;
}

export type DiscomfortValidationResult =
  | { readonly valid: true; readonly normalized: MaternalDiscomfortInput }
  | { readonly valid: false; readonly error: string };
