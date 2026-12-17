import { describe, expect, it } from 'vitest';
import {
  evaluateWeightRecords,
  resolveSleepSummary,
  summarizePediatricVisits,
  validatePediatricVisitInput,
  validateQuickLogInput,
  validateSleepSessionInput,
  validateWeightRecordInput,
} from './growth-sleep.calculator';
import {
  formatQuickLogCategoryEs,
  formatWeightDeltaEs,
  formatWeightGramsEs,
  formatWeightKgEs,
} from './growth-sleep.formatter';
import { PediatricVisit, SleepSession, WeightRecord } from './growth-sleep.model';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

describe('growth-sleep.calculator & formatter', () => {
  it('validates positive integer grams and computes exact previous and first deltas', () => {
    expect(
      validateWeightRecordInput({ measuredAt: 1000, weightGrams: 0, notes: null }).valid,
    ).toBe(false);
    expect(
      validateWeightRecordInput({ measuredAt: 1000, weightGrams: 3250.5, notes: null }).valid,
    ).toBe(false);

    const valid = validateWeightRecordInput({
      measuredAt: 1000,
      weightGrams: 3250,
      notes: '  Control alta  ',
    });
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(valid.normalized.notes).toBe('Control alta');
    }

    const records: WeightRecord[] = [
      { id: 'w3', measuredAt: 3000, weightGrams: 3420, notes: null },
      { id: 'w1', measuredAt: 1000, weightGrams: 3200, notes: 'Nacimiento' },
      { id: 'w2', measuredAt: 2000, weightGrams: 3050, notes: 'Descenso fisiológico' },
    ];

    const summary = evaluateWeightRecords(records);
    expect(summary.minGrams).toBe(3050);
    expect(summary.maxGrams).toBe(3420);
    expect(summary.latest?.record.id).toBe('w3');
    expect(summary.latest?.deltaFromPreviousGrams).toBe(370);
    expect(summary.latest?.deltaFromFirstGrams).toBe(220);
    expect(summary.recordsDesc[1].deltaFromPreviousGrams).toBe(-150);
    expect(summary.recordsDesc[2].deltaFromPreviousGrams).toBeNull();

    expect(formatWeightKgEs(3250)).toBe('3,25 kg');
    expect(formatWeightGramsEs(3250)).toContain('3');
    expect(formatWeightDeltaEs(370)).toBe('+370 g');
    expect(formatWeightDeltaEs(-150)).toBe('-150 g');
    expect(formatWeightDeltaEs(0)).toBe('0 g');
  });

  it('validates pediatric visits and resolves last visit and next scheduled control', () => {
    const now = new Date(2026, 11, 16, 10, 0).getTime();

    expect(
      validatePediatricVisitInput({
        visitedAt: now,
        doctorName: null,
        notes: '   ',
        nextVisitAt: null,
      }).valid,
    ).toBe(false);

    expect(
      validatePediatricVisitInput({
        visitedAt: now,
        doctorName: 'Dra. Gómez',
        notes: 'Control ok',
        nextVisitAt: now - MIN,
      }).valid,
    ).toBe(false);

    const visits: PediatricVisit[] = [
      {
        id: 'v1',
        visitedAt: now - 10 * DAY,
        doctorName: 'Dra. Gómez',
        notes: 'Primer control',
        nextVisitAt: now - 2 * DAY,
      },
      {
        id: 'v2',
        visitedAt: now - 2 * DAY,
        doctorName: 'Dra. Gómez',
        notes: 'Sube bien de peso',
        nextVisitAt: now + 12 * DAY,
      },
    ];

    const summary = summarizePediatricVisits(visits, now);
    expect(summary.lastVisit?.id).toBe('v2');
    expect(summary.nextScheduledVisit?.id).toBe('v2');
  });

  it('clips overnight sleep sessions at local midnight and tracks active timer', () => {
    const midnight = new Date(2026, 11, 16, 0, 0, 0, 0).getTime();
    const now = midnight + 8 * 60 * MIN;

    expect(
      validateSleepSessionInput({
        startedAt: now,
        endedAt: now - MIN,
        notes: null,
      }).valid,
    ).toBe(false);

    const sessions: SleepSession[] = [
      {
        id: 's-night',
        startedAt: midnight - 90 * MIN,
        endedAt: midnight + 120 * MIN,
        notes: 'Sueño nocturno',
      },
      {
        id: 's-active',
        startedAt: now - 45 * MIN,
        endedAt: null,
        notes: null,
      },
    ];

    const summary = resolveSleepSummary(sessions, now);
    expect(summary.activeSession?.id).toBe('s-active');
    expect(summary.lastCompletedSession?.id).toBe('s-night');
    expect(summary.todayCompletedCount).toBe(1);
    expect(summary.todaySleepTotalMs).toBe(165 * MIN);
  });

  it('validates quick logs and formats categories in Spanish', () => {
    expect(
      validateQuickLogInput({
        loggedAt: 1000,
        category: 'vitamin',
        label: '  ',
        notes: null,
      }).valid,
    ).toBe(false);

    const ok = validateQuickLogInput({
      loggedAt: 1000,
      category: 'medication',
      label: ' Vitamina D ',
      notes: ' 2 gotas ',
    });
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.normalized.label).toBe('Vitamina D');
      expect(ok.normalized.notes).toBe('2 gotas');
    }

    expect(formatQuickLogCategoryEs('vitamin')).toBe('Vitamina');
    expect(formatQuickLogCategoryEs('medication')).toBe('Medicación');
    expect(formatQuickLogCategoryEs('note')).toBe('Nota');
  });
});
