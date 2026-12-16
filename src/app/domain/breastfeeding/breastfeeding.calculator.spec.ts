import { describe, expect, it } from 'vitest';
import {
  calculateSessionMetrics,
  calculateSideBalance,
  oppositeBreastSide,
  resolveNursingStatus,
  validateManualNursingSession,
} from './breastfeeding.calculator';
import {
  formatDurationShortEs,
  formatRelativeElapsedEs,
  formatSideLabelEs,
  formatTimerMmSs,
} from './breastfeeding.formatter';
import { NursingSession } from './breastfeeding.model';

const MIN = 60_000;

describe('breastfeeding.calculator', () => {
  it('computes opposite side accurately', () => {
    expect(oppositeBreastSide('left')).toBe('right');
    expect(oppositeBreastSide('right')).toBe('left');
  });

  it('calculates multi-segment durations and initial/current sides', () => {
    const session: NursingSession = {
      id: 's1',
      startedAt: 1000,
      endedAt: 1000 + 25 * MIN,
      notes: null,
      segments: [
        {
          id: 'seg-2',
          sessionId: 's1',
          side: 'right',
          startedAt: 1000 + 15 * MIN,
          endedAt: 1000 + 25 * MIN,
        },
        {
          id: 'seg-1',
          sessionId: 's1',
          side: 'left',
          startedAt: 1000,
          endedAt: 1000 + 15 * MIN,
        },
      ],
    };

    const metrics = calculateSessionMetrics(session, 1000 + 60 * MIN);
    expect(metrics.initialSide).toBe('left');
    expect(metrics.currentSide).toBe('right');
    expect(metrics.leftDurationMs).toBe(15 * MIN);
    expect(metrics.rightDurationMs).toBe(10 * MIN);
    expect(metrics.totalDurationMs).toBe(25 * MIN);
    expect(metrics.activeSegmentDurationMs).toBe(0);
    expect(metrics.isActive).toBe(false);
  });

  it('derives live session elapsed time from startedAt after a long sleep/lock', () => {
    const startedAt = 1_700_000_000_000;
    const activeSession: NursingSession = {
      id: 'live-1',
      startedAt,
      endedAt: null,
      notes: null,
      segments: [
        {
          id: 'seg-1',
          sessionId: 'live-1',
          side: 'right',
          startedAt,
          endedAt: startedAt + 8 * MIN,
        },
        {
          id: 'seg-2',
          sessionId: 'live-1',
          side: 'left',
          startedAt: startedAt + 8 * MIN,
          endedAt: null,
        },
      ],
    };

    const afterLockNow = startedAt + 33 * MIN;
    const metrics = calculateSessionMetrics(activeSession, afterLockNow);
    expect(metrics.isActive).toBe(true);
    expect(metrics.initialSide).toBe('right');
    expect(metrics.currentSide).toBe('left');
    expect(metrics.rightDurationMs).toBe(8 * MIN);
    expect(metrics.leftDurationMs).toBe(25 * MIN);
    expect(metrics.activeSegmentDurationMs).toBe(25 * MIN);
    expect(metrics.totalDurationMs).toBe(33 * MIN);
  });

  it('computes side balance percentages summing to 100 and handles empty list', () => {
    expect(calculateSideBalance([], 5000)).toEqual({
      leftMs: 0,
      rightMs: 0,
      totalMs: 0,
      leftPercent: 0,
      rightPercent: 0,
      leftSegmentsCount: 0,
      rightSegmentsCount: 0,
    });

    const sessions: NursingSession[] = [
      {
        id: 's1',
        startedAt: 1000,
        endedAt: 1000 + 30 * MIN,
        notes: null,
        segments: [
          { id: '1', sessionId: 's1', side: 'left', startedAt: 1000, endedAt: 1000 + 20 * MIN },
          {
            id: '2',
            sessionId: 's1',
            side: 'right',
            startedAt: 1000 + 20 * MIN,
            endedAt: 1000 + 30 * MIN,
          },
        ],
      },
    ];

    const balance = calculateSideBalance(sessions, 1000 + 40 * MIN);
    expect(balance.leftPercent).toBe(67);
    expect(balance.rightPercent).toBe(33);
    expect(balance.leftPercent + balance.rightPercent).toBe(100);
    expect(balance.leftSegmentsCount).toBe(1);
    expect(balance.rightSegmentsCount).toBe(1);
  });

  it('resolves suggested next side opposite to the initial side of the last session', () => {
    const emptyStatus = resolveNursingStatus([], 50_000);
    expect(emptyStatus.hasHistory).toBe(false);
    expect(emptyStatus.suggestedNextSide).toBe('left');
    expect(emptyStatus.lastInitialSide).toBeNull();

    const base = 1_700_000_000_000;
    const sessions: NursingSession[] = [
      {
        id: 'older',
        startedAt: base,
        endedAt: base + 15 * MIN,
        notes: null,
        segments: [
          { id: 'a', sessionId: 'older', side: 'left', startedAt: base, endedAt: base + 15 * MIN },
        ],
      },
      {
        id: 'latest',
        startedAt: base + 120 * MIN,
        endedAt: base + 140 * MIN,
        notes: null,
        segments: [
          {
            id: 'b1',
            sessionId: 'latest',
            side: 'right',
            startedAt: base + 120 * MIN,
            endedAt: base + 130 * MIN,
          },
          {
            id: 'b2',
            sessionId: 'latest',
            side: 'left',
            startedAt: base + 130 * MIN,
            endedAt: base + 140 * MIN,
          },
        ],
      },
    ];

    const status = resolveNursingStatus(sessions, base + 200 * MIN);
    expect(status.hasHistory).toBe(true);
    expect(status.lastInitialSide).toBe('right');
    expect(status.suggestedNextSide).toBe('left');
    expect(status.timeSinceLastStartMs).toBe(80 * MIN);
    expect(status.timeSinceLastEndMs).toBe(60 * MIN);
  });

  it('validates manual nursing sessions against empty, inverted, and overlapping segments', () => {
    expect(validateManualNursingSession({ segments: [], notes: null }).valid).toBe(false);

    expect(
      validateManualNursingSession({
        segments: [{ side: 'left', startedAt: 5000, endedAt: 5000 }],
        notes: null,
      }).valid,
    ).toBe(false);

    expect(
      validateManualNursingSession({
        segments: [
          { side: 'left', startedAt: 1000, endedAt: 6000 },
          { side: 'right', startedAt: 5000, endedAt: 9000 },
        ],
        notes: null,
      }).valid,
    ).toBe(false);

    expect(
      validateManualNursingSession({
        segments: [
          { side: 'left', startedAt: 1000, endedAt: 6000 },
          { side: 'right', startedAt: 6000, endedAt: 10_000 },
        ],
        notes: 'Buen agarre',
      }),
    ).toEqual({ valid: true });
  });
});

describe('breastfeeding.formatter', () => {
  it('formats timer values, relative elapsed text, durations, and side labels', () => {
    expect(formatTimerMmSs(0)).toBe('00:00');
    expect(formatTimerMmSs(125_000)).toBe('02:05');
    expect(formatTimerMmSs(3_661_000)).toBe('01:01:01');

    expect(formatRelativeElapsedEs(20_000)).toBe('hace menos de 1 min');
    expect(formatRelativeElapsedEs(42 * MIN)).toBe('hace 42 min');
    expect(formatRelativeElapsedEs(135 * MIN)).toBe('hace 2 h 15 min');
    expect(formatRelativeElapsedEs(26 * 60 * MIN)).toBe('hace 1 d 2 h');

    expect(formatDurationShortEs(45_000)).toBe('45 s');
    expect(formatDurationShortEs(14 * MIN)).toBe('14 min');
    expect(formatDurationShortEs(75 * MIN)).toBe('1 h 15 min');

    expect(formatSideLabelEs('left')).toBe('Izquierdo');
    expect(formatSideLabelEs('right')).toBe('Derecho');
  });
});
