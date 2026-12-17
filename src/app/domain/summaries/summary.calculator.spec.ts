import { describe, expect, it } from 'vitest';
import { NursingSession } from '../breastfeeding/breastfeeding.model';
import { DiaperChange } from '../diapers/diapers.model';
import { MaternalDiscomfort } from '../discomforts/discomforts.model';
import { calculatePeriodSummary, resolvePeriodBounds } from './summary.calculator';

const MIN = 60_000;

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
  });
});
