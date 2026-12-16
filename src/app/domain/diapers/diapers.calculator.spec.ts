import { describe, expect, it } from 'vitest';
import {
  calculateBabyDayOfLife,
  calculateDiaperCounts,
  getNeonatalDiaperGuide,
  sanitizeStoolColorForType,
  validateAndNormalizeDiaperInput,
} from './diapers.calculator';
import {
  formatDiaperAmountEs,
  formatDiaperTypeEs,
  formatStoolColorEs,
} from './diapers.formatter';
import { DiaperChange } from './diapers.model';

describe('diapers.calculator', () => {
  it('enforces stoolColor rules: disallowed on wet, allowed on dirty/both', () => {
    expect(sanitizeStoolColorForType('wet', 'meconium')).toBeNull();
    expect(sanitizeStoolColorForType('both', 'mustard_yellow')).toBe('mustard_yellow');

    const wetWithColor = validateAndNormalizeDiaperInput({
      changedAt: 1_700_000_000_000,
      type: 'wet',
      amount: 'medium',
      stoolColor: 'meconium',
      notes: null,
    });
    expect(wetWithColor.valid).toBe(false);

    const validDirty = validateAndNormalizeDiaperInput({
      changedAt: 1_700_000_000_000,
      type: 'dirty',
      amount: 'heavy',
      stoolColor: 'mustard_yellow',
      notes: '  Color normal  ',
    });
    expect(validDirty).toEqual({
      valid: true,
      normalized: {
        changedAt: 1_700_000_000_000,
        type: 'dirty',
        amount: 'heavy',
        stoolColor: 'mustard_yellow',
        notes: 'Color normal',
      },
    });
  });

  it('computes wet, dirty, both, and alert counts accurately', () => {
    const changes: DiaperChange[] = [
      { id: '1', changedAt: 100, type: 'wet', amount: null, stoolColor: null, notes: null },
      { id: '2', changedAt: 200, type: 'dirty', amount: 'light', stoolColor: 'meconium', notes: null },
      { id: '3', changedAt: 300, type: 'both', amount: 'heavy', stoolColor: 'alert', notes: null },
    ];

    expect(calculateDiaperCounts(changes)).toEqual({
      total: 3,
      wetCount: 2,
      dirtyCount: 2,
      bothCount: 1,
      alertCount: 1,
    });
  });

  it('calculates neonatal day of life and non-diagnostic reference guide for days 1..6+', () => {
    const birth = new Date(2026, 11, 10, 22, 30, 0).getTime();
    const sameDay = new Date(2026, 11, 10, 23, 55, 0).getTime();
    const fifthDay = new Date(2026, 11, 14, 8, 0, 0).getTime();

    expect(calculateBabyDayOfLife(null, sameDay)).toBeNull();
    expect(calculateBabyDayOfLife(birth, sameDay)).toBe(1);
    expect(calculateBabyDayOfLife(birth, fifthDay)).toBe(5);

    const day1 = getNeonatalDiaperGuide(1);
    expect(day1.expectedWetTarget).toBe(1);
    expect(day1.expectedStoolLabel).toContain('Meconio');
    expect(day1.isDiagnostic).toBe(false);
    expect(day1.disclaimer.toLowerCase()).toContain('orientativa');

    const day6 = getNeonatalDiaperGuide(6);
    expect(day6.expectedWetTarget).toBe(6);
    expect(day6.expectedStoolLabel).toContain('Amarillo mostaza');
    expect(day6.isDiagnostic).toBe(false);

    const day10 = getNeonatalDiaperGuide(10);
    expect(day10.expectedWetTarget).toBe(6);
    expect(day10.dayLabel).toContain('6+');
  });
});

describe('diapers.formatter', () => {
  it('formats diaper types, amounts, and stool colors in Spanish', () => {
    expect(formatDiaperTypeEs('wet')).toBe('Pis');
    expect(formatDiaperTypeEs('dirty')).toBe('Caca');
    expect(formatDiaperTypeEs('both')).toBe('Pis y caca');
    expect(formatDiaperAmountEs('light')).toBe('Poco');
    expect(formatDiaperAmountEs('heavy')).toBe('Abundante');
    expect(formatStoolColorEs('meconium')).toBe('Meconio');
    expect(formatStoolColorEs('alert')).toBe('Alerta (consultar)');
  });
});
