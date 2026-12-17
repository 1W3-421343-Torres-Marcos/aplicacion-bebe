import { describe, expect, it } from 'vitest';
import {
  filterDiscomfortsByRange,
  groupDiscomforts,
  validateDiscomfortInput,
} from './discomforts.calculator';
import {
  formatAffectedSideEs,
  formatSeverityEs,
  formatSymptomTypeEs,
} from './discomforts.formatter';
import { MaternalDiscomfort } from './discomforts.model';

describe('discomforts.calculator', () => {
  it('validates note max length (200 chars) and normalizes whitespace', () => {
    const tooLong = validateDiscomfortInput({
      recordedAt: 1000,
      symptomType: 'cracks',
      affectedSide: 'left',
      severity: 'moderate',
      note: 'a'.repeat(201),
    });
    expect(tooLong.valid).toBe(false);

    const valid = validateDiscomfortInput({
      recordedAt: 1000,
      symptomType: 'latch_pain',
      affectedSide: 'right',
      severity: 'mild',
      note: '  Solo al inicio de la toma  ',
    });
    expect(valid).toEqual({
      valid: true,
      normalized: {
        recordedAt: 1000,
        symptomType: 'latch_pain',
        affectedSide: 'right',
        severity: 'mild',
        note: 'Solo al inicio de la toma',
      },
    });
  });

  it('filters records by range and groups by symptomType + affectedSide with maxSeverity', () => {
    const records: MaternalDiscomfort[] = [
      {
        id: '1',
        recordedAt: 1000,
        symptomType: 'latch_pain',
        affectedSide: 'left',
        severity: 'mild',
        note: null,
      },
      {
        id: '2',
        recordedAt: 2000,
        symptomType: 'latch_pain',
        affectedSide: 'left',
        severity: 'moderate',
        note: null,
      },
      {
        id: '3',
        recordedAt: 3000,
        symptomType: 'engorgement',
        affectedSide: 'both',
        severity: 'high',
        note: 'Calor local',
      },
      {
        id: '4',
        recordedAt: 9000,
        symptomType: 'redness',
        affectedSide: 'right',
        severity: 'mild',
        note: null,
      },
    ];

    const ranged = filterDiscomfortsByRange(records, 1000, 4000);
    expect(ranged).toHaveLength(3);

    const grouped = groupDiscomforts(ranged);
    expect(grouped).toEqual([
      {
        symptomType: 'engorgement',
        affectedSide: 'both',
        count: 1,
        maxSeverity: 'high',
        latestRecordedAt: 3000,
      },
      {
        symptomType: 'latch_pain',
        affectedSide: 'left',
        count: 2,
        maxSeverity: 'moderate',
        latestRecordedAt: 2000,
      },
    ]);
  });
});

describe('discomforts.formatter', () => {
  it('formats symptoms, sides, and severities in Spanish', () => {
    expect(formatSymptomTypeEs('latch_pain')).toBe('Dolor al agarre');
    expect(formatSymptomTypeEs('engorgement')).toBe('Durezas / ingurgitación');
    expect(formatAffectedSideEs('both')).toBe('Ambos');
    expect(formatSeverityEs('high')).toBe('Alta');
  });
});
