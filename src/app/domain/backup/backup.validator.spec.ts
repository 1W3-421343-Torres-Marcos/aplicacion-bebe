import { describe, expect, it } from 'vitest';
import { EmmaBackupEnvelope } from './backup.model';
import { parseAndValidateBackupJson, serializeBackupEnvelope } from './backup.validator';

function buildValidEnvelope(): EmmaBackupEnvelope {
  return {
    app: 'emma-app',
    backupFormatVersion: 1,
    schemaVersion: 6,
    exportedAt: 1_700_000_000_000,
    counts: {
      appSettings: 1,
      nursingSessions: 1,
      nursingSegments: 2,
      diaperChanges: 1,
      maternalDiscomforts: 1,
      milkExtractions: 1,
      bottleFeedings: 1,
      milkLotConsumptions: 1,
      weightRecords: 1,
      pediatricVisits: 1,
      sleepSessions: 1,
      quickLogs: 1,
    },
    data: {
      appSettings: [{ key: 'theme', value: 'night', updatedAt: 1_700_000_000_000 }],
      nursingSessions: [
        { id: 's1', startedAt: 1_700_000_000_000, endedAt: 1_700_000_900_000, notes: null },
      ],
      nursingSegments: [
        {
          id: 'seg1',
          sessionId: 's1',
          side: 'left',
          startedAt: 1_700_000_000_000,
          endedAt: 1_700_000_600_000,
        },
        {
          id: 'seg2',
          sessionId: 's1',
          side: 'right',
          startedAt: 1_700_000_600_000,
          endedAt: 1_700_000_900_000,
        },
      ],
      diaperChanges: [
        {
          id: 'd1',
          changedAt: 1_700_000_100_000,
          type: 'both',
          amount: 'medium',
          stoolColor: 'mustard_yellow',
          notes: null,
        },
      ],
      maternalDiscomforts: [
        {
          id: 'm1',
          recordedAt: 1_700_000_200_000,
          symptomType: 'latch_pain',
          affectedSide: 'left',
          severity: 'mild',
          note: 'Leve al inicio',
        },
      ],
      milkExtractions: [
        {
          id: 'ext1',
          startedAt: 1_700_000_000_000,
          endedAt: null,
          side: 'both',
          volumeMl: 100,
          storageLocation: 'fridge',
          thawedAt: null,
          discardedAt: null,
          notes: null,
        },
      ],
      bottleFeedings: [
        {
          id: 'bot1',
          fedAt: 1_700_000_500_000,
          source: 'expressed_milk',
          volumeMl: 60,
          notes: null,
        },
      ],
      milkLotConsumptions: [
        {
          id: 'cons1',
          bottleFeedingId: 'bot1',
          extractionId: 'ext1',
          volumeMl: 60,
        },
      ],
      weightRecords: [
        {
          id: 'w1',
          measuredAt: 1_700_000_000_000,
          weightGrams: 3250,
          notes: 'Alta',
        },
      ],
      pediatricVisits: [
        {
          id: 'pv1',
          visitedAt: 1_700_000_100_000,
          doctorName: 'Dra. Gómez',
          notes: 'Buena evolución',
          nextVisitAt: 1_700_600_000_000,
        },
      ],
      sleepSessions: [
        {
          id: 'sl1',
          startedAt: 1_700_000_000_000,
          endedAt: 1_700_003_600_000,
          notes: 'Siesta',
        },
      ],
      quickLogs: [
        {
          id: 'ql1',
          loggedAt: 1_700_000_200_000,
          category: 'vitamin',
          label: 'Vitamina D',
          notes: '2 gotas',
        },
      ],
    },
  };
}

describe('backup.validator', () => {
  it('accepts a valid V6 backup envelope and round-trips through JSON', () => {
    const raw = serializeBackupEnvelope(buildValidEnvelope());
    const result = parseAndValidateBackupJson(raw, 6);

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.counts.milkExtractions).toBe(1);
      expect(result.envelope.data.milkLotConsumptions[0].volumeMl).toBe(60);
      expect(result.envelope.counts.weightRecords).toBe(1);
      expect(result.envelope.data.quickLogs[0].label).toBe('Vitamina D');
    }
  });

  it('rejects malformed JSON, foreign apps, future schemas, and tampered counts', () => {
    expect(parseAndValidateBackupJson('{broken', 6).valid).toBe(false);

    const foreign = { ...buildValidEnvelope(), app: 'other-app' };
    expect(parseAndValidateBackupJson(JSON.stringify(foreign), 6).valid).toBe(false);

    const future = { ...buildValidEnvelope(), schemaVersion: 99 };
    expect(parseAndValidateBackupJson(JSON.stringify(future), 6).valid).toBe(false);

    const tamperedCounts = buildValidEnvelope();
    const rawTampered = JSON.stringify({
      ...tamperedCounts,
      counts: { ...tamperedCounts.counts, diaperChanges: 99 },
    });
    expect(parseAndValidateBackupJson(rawTampered, 6).valid).toBe(false);
  });

  it('rejects orphan foreign keys, over-consumed milk lots, and invalid V6 records', () => {
    const orphanSegment = buildValidEnvelope();
    orphanSegment.data.nursingSegments[0] = {
      ...orphanSegment.data.nursingSegments[0],
      sessionId: 'missing-session',
    };
    expect(parseAndValidateBackupJson(JSON.stringify(orphanSegment), 6).valid).toBe(false);

    const overConsumed = buildValidEnvelope();
    overConsumed.data.milkLotConsumptions[0] = {
      ...overConsumed.data.milkLotConsumptions[0],
      volumeMl: 150,
    };
    expect(parseAndValidateBackupJson(JSON.stringify(overConsumed), 6).valid).toBe(false);

    const orphanBottleRef = buildValidEnvelope();
    orphanBottleRef.data.milkLotConsumptions[0] = {
      ...orphanBottleRef.data.milkLotConsumptions[0],
      bottleFeedingId: 'missing-bottle',
    };
    expect(parseAndValidateBackupJson(JSON.stringify(orphanBottleRef), 6).valid).toBe(false);

    const negativeWeight = buildValidEnvelope();
    negativeWeight.data.weightRecords[0] = {
      ...negativeWeight.data.weightRecords[0],
      weightGrams: -10,
    };
    expect(parseAndValidateBackupJson(JSON.stringify(negativeWeight), 6).valid).toBe(false);

    const twoOpenSleeps = buildValidEnvelope();
    twoOpenSleeps.counts = { ...twoOpenSleeps.counts, sleepSessions: 2 };
    twoOpenSleeps.data.sleepSessions = [
      { id: 'sl-a', startedAt: 1_700_000_000_000, endedAt: null, notes: null },
      { id: 'sl-b', startedAt: 1_700_001_000_000, endedAt: null, notes: null },
    ];
    expect(parseAndValidateBackupJson(JSON.stringify(twoOpenSleeps), 6).valid).toBe(false);
  });

  it('supports backward-compatible V1..V5 backups without V6 growth-sleep tables', () => {
    const v4Json = JSON.stringify({
      app: 'emma-app',
      backupFormatVersion: 1,
      schemaVersion: 4,
      exportedAt: 1_700_000_000_000,
      counts: {
        appSettings: 1,
        nursingSessions: 0,
        nursingSegments: 0,
        diaperChanges: 0,
        maternalDiscomforts: 0,
      },
      data: {
        appSettings: [{ key: 'theme', value: 'day', updatedAt: 1_700_000_000_000 }],
        nursingSessions: [],
        nursingSegments: [],
        diaperChanges: [],
        maternalDiscomforts: [],
      },
    });

    const result = parseAndValidateBackupJson(v4Json, 6);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.data.milkExtractions).toEqual([]);
      expect(result.envelope.data.bottleFeedings).toEqual([]);
      expect(result.envelope.data.milkLotConsumptions).toEqual([]);
      expect(result.envelope.data.weightRecords).toEqual([]);
      expect(result.envelope.data.pediatricVisits).toEqual([]);
      expect(result.envelope.data.sleepSessions).toEqual([]);
      expect(result.envelope.data.quickLogs).toEqual([]);
    }
  });
});
