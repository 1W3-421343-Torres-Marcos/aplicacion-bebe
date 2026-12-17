import { describe, expect, it } from 'vitest';
import { NursingSession } from '../breastfeeding/breastfeeding.model';
import { DiaperChange } from '../diapers/diapers.model';
import { MaternalDiscomfort } from '../discomforts/discomforts.model';
import { BottleFeeding, MilkExtraction } from '../milk-bank/milk-bank.model';
import { calculatePeriodSummary, resolvePeriodBounds } from './summary.calculator';

const MIN = 60_000;
const DAY_MS = 24 * 60 * MIN;

describe('summary.calculator', () => {
  it('resolves exact local calendar bounds for today, 7d, and 30d', () => {
    const now = new Date(2026, 11, 16, 14, 30, 0, 0).getTime();

    const today = resolvePeriodBounds('today', now);
    expect(today.startMs).toBe(new Date(2026, 11, 16, 0, 0, 0, 0).getTime());
    expect(today.endMs).toBe(new Date(2026, 11, 16, 23, 59, 59, 999).getTime());

    const week = resolvePeriodBounds('7d', now);
    expect(week.startMs).toBe(new Date(2026, 11, 10, 0, 0, 0, 0).getTime());
    expect(week.endMs).toBe(today.endMs);

    const month = resolvePeriodBounds('30d', now);
    expect(month.startMs).toBe(new Date(2026, 10, 17, 0, 0, 0, 0).getTime());
  });

  it('clips midnight-crossing nursing segments and computes today totals, status, and discomforts', () => {
    const midnight = new Date(2026, 11, 16, 0, 0, 0, 0).getTime();
    const now = new Date(2026, 11, 16, 10, 0, 0, 0).getTime();

    const sessions: NursingSession[] = [
      // Yesterday 23:50 -> Today 00:15 (10 min left yesterday, 15 min right today)
      {
        id: 'cross-midnight',
        startedAt: midnight - 10 * MIN,
        endedAt: midnight + 15 * MIN,
        notes: null,
        segments: [
          {
            id: 's1',
            sessionId: 'cross-midnight',
            side: 'left',
            startedAt: midnight - 10 * MIN,
            endedAt: midnight,
          },
          {
            id: 's2',
            sessionId: 'cross-midnight',
            side: 'right',
            startedAt: midnight,
            endedAt: midnight + 15 * MIN,
          },
        ],
      },
      // Today 08:00 -> 08:15 (15 min left)
      {
        id: 'morning',
        startedAt: new Date(2026, 11, 16, 8, 0, 0, 0).getTime(),
        endedAt: new Date(2026, 11, 16, 8, 15, 0, 0).getTime(),
        notes: null,
        segments: [
          {
            id: 's3',
            sessionId: 'morning',
            side: 'left',
            startedAt: new Date(2026, 11, 16, 8, 0, 0, 0).getTime(),
            endedAt: new Date(2026, 11, 16, 8, 15, 0, 0).getTime(),
          },
        ],
      },
    ];

    const diapers: DiaperChange[] = [
      { id: 'd-old', changedAt: midnight - 1, type: 'wet', amount: null, stoolColor: null, notes: null },
      { id: 'd-1', changedAt: midnight + 60 * MIN, type: 'wet', amount: null, stoolColor: null, notes: null },
      { id: 'd-2', changedAt: now - 30 * MIN, type: 'both', amount: 'medium', stoolColor: 'mustard_yellow', notes: null },
    ];

    const discomforts: MaternalDiscomfort[] = [
      { id: 'm-old', recordedAt: midnight - 5 * MIN, symptomType: 'cracks', affectedSide: 'left', severity: 'high', note: null },
      { id: 'm-1', recordedAt: midnight + 120 * MIN, symptomType: 'latch_pain', affectedSide: 'right', severity: 'moderate', note: null },
    ];

    const snapshot = calculatePeriodSummary({
      period: 'today',
      nowMs: now,
      nursingSessions: sessions,
      diaperChanges: diapers,
      maternalDiscomforts: discomforts,
    });

    expect(snapshot.totals.nursingSessionsCount).toBe(2);
    expect(snapshot.totals.nursingTotalMs).toBe(30 * MIN);
    expect(snapshot.totals.nursingMinutes).toBe(30);
    expect(snapshot.sideBalance.leftPercent).toBe(50);
    expect(snapshot.sideBalance.rightPercent).toBe(50);

    expect(snapshot.totals.diapers).toEqual({
      total: 2,
      wetCount: 2,
      dirtyCount: 1,
      bothCount: 1,
      alertCount: 0,
    });

    expect(snapshot.currentStatus.nursing.suggestedNextSide).toBe('right');
    expect(snapshot.currentStatus.latestDiaper?.id).toBe('d-2');
    expect(snapshot.currentStatus.timeSinceLastDiaperMs).toBe(30 * MIN);

    expect(snapshot.totals.discomfortsCount).toBe(1);
    expect(snapshot.groupedDiscomforts).toHaveLength(1);
    expect(snapshot.groupedDiscomforts[0].symptomType).toBe('latch_pain');
    expect(snapshot.dailyTrend).toHaveLength(1);
    expect(snapshot.dailyTrend[0].nursingMinutes).toBe(30);
    expect(snapshot.dailyTrend[0].diapersTotal).toBe(2);
  });

  it('aggregates 7d and 30d periods with milk extractions, bottles, and gapless dailyTrend buckets', () => {
    const now = new Date(2026, 11, 16, 18, 0, 0, 0).getTime();
    const todayMidnight = new Date(2026, 11, 16, 0, 0, 0, 0).getTime();
    const threeDaysAgoNoon = new Date(2026, 11, 13, 12, 0, 0, 0).getTime();
    const tenDaysAgoNoon = new Date(2026, 11, 6, 12, 0, 0, 0).getTime();

    const sessions: NursingSession[] = [
      {
        id: 'n-3d',
        startedAt: threeDaysAgoNoon,
        endedAt: threeDaysAgoNoon + 20 * MIN,
        notes: null,
        segments: [
          {
            id: 'seg-3d',
            sessionId: 'n-3d',
            side: 'left',
            startedAt: threeDaysAgoNoon,
            endedAt: threeDaysAgoNoon + 20 * MIN,
          },
        ],
      },
      {
        id: 'n-10d',
        startedAt: tenDaysAgoNoon,
        endedAt: tenDaysAgoNoon + 10 * MIN,
        notes: null,
        segments: [
          {
            id: 'seg-10d',
            sessionId: 'n-10d',
            side: 'right',
            startedAt: tenDaysAgoNoon,
            endedAt: tenDaysAgoNoon + 10 * MIN,
          },
        ],
      },
    ];

    const extractions: MilkExtraction[] = [
      {
        id: 'e-today',
        startedAt: todayMidnight + 9 * 60 * MIN,
        endedAt: todayMidnight + 9 * 60 * MIN + 15 * MIN,
        side: 'both',
        volumeMl: 90,
        storageLocation: 'fridge',
        thawedAt: null,
        discardedAt: null,
        notes: null,
      },
      {
        id: 'e-10d',
        startedAt: tenDaysAgoNoon,
        endedAt: null,
        side: 'left',
        volumeMl: 60,
        storageLocation: 'freezer',
        thawedAt: null,
        discardedAt: null,
        notes: null,
      },
    ];

    const bottles: BottleFeeding[] = [
      {
        id: 'b-3d-milk',
        fedAt: threeDaysAgoNoon + 60 * MIN,
        source: 'expressed_milk',
        volumeMl: 70,
        notes: null,
      },
      {
        id: 'b-today-formula',
        fedAt: todayMidnight + 14 * 60 * MIN,
        source: 'formula',
        volumeMl: 50,
        notes: null,
      },
      {
        id: 'b-out-of-30d',
        fedAt: todayMidnight - 35 * DAY_MS,
        source: 'formula',
        volumeMl: 120,
        notes: null,
      },
    ];

    const week = calculatePeriodSummary({
      period: '7d',
      nowMs: now,
      nursingSessions: sessions,
      diaperChanges: [],
      maternalDiscomforts: [],
      milkExtractions: extractions,
      bottleFeedings: bottles,
    });

    expect(week.dailyTrend).toHaveLength(7);
    expect(week.dailyTrend[0].shortLabel).toBe('10/12');
    expect(week.dailyTrend[6].shortLabel).toBe('16/12');
    expect(week.totals.nursingMinutes).toBe(20);
    expect(week.totals.extractionsCount).toBe(1);
    expect(week.totals.extractedMilkMl).toBe(90);
    expect(week.totals.bottleFeedingsCount).toBe(2);
    expect(week.totals.bottleExpressedMilkMl).toBe(70);
    expect(week.totals.bottleFormulaMl).toBe(50);
    expect(week.totals.bottleTotalMl).toBe(120);

    const month = calculatePeriodSummary({
      period: '30d',
      nowMs: now,
      nursingSessions: sessions,
      diaperChanges: [],
      maternalDiscomforts: [],
      milkExtractions: extractions,
      bottleFeedings: bottles,
    });

    expect(month.dailyTrend).toHaveLength(30);
    expect(month.totals.nursingMinutes).toBe(30);
    expect(month.totals.extractionsCount).toBe(2);
    expect(month.totals.extractedMilkMl).toBe(150);
    expect(month.totals.bottleTotalMl).toBe(120);
    expect(
      month.dailyTrend.find((d) => d.dateKey === '2026-12-06')?.extractedMilkMl,
    ).toBe(60);
    expect(
      month.dailyTrend.find((d) => d.dateKey === '2026-12-13')?.bottleExpressedMilkMl,
    ).toBe(70);
  });
});
