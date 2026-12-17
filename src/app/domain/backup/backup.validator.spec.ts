import { describe, expect, it } from 'vitest';
import { EmmaBackupEnvelope } from './backup.model';
import { parseAndValidateBackupJson, serializeBackupEnvelope } from './backup.validator';

function buildValidEnvelope(): EmmaBackupEnvelope {
  return {
    app: 'emma-app',
    backupFormatVersion: 1,
    schemaVersion: 5,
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
    },
  };
}

describe('backup.validator', () => {
  it('accepts a valid V5 backup envelope and round-trips through JSON', () => {
    const raw = serializeBackupEnvelope(buildValidEnvelope());
    const result = parseAndValidateBackupJson(raw, 5);

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.counts.milkExtractions).toBe(1);
      expect(result.envelope.data.milkLotConsumptions[0].volumeMl).toBe(60);
    }
  });

  it('rejects malformed JSON, foreign apps, future schemas, and tampered counts', () => {
    expect(parseAndValidateBackupJson('{broken', 5).valid).toBe(false);

    const foreign = { ...buildValidEnvelope(), app: 'other-app' };
    expect(parseAndValidateBackupJson(JSON.stringify(foreign), 5).valid).toBe(false);

    const future = { ...buildValidEnvelope(), schemaVersion: 99 };
    expect(parseAndValidateBackupJson(JSON.stringify(future), 5).valid).toBe(false);

    const tamperedCounts = buildValidEnvelope();
    const rawTampered = JSON.stringify({
      ...tamperedCounts,
      counts: { ...tamperedCounts.counts, diaperChanges: 99 },
    });
    expect(parseAndValidateBackupJson(rawTampered, 5).valid).toBe(false);
  });

  it('rejects orphan foreign keys and over-consumed milk lots', () => {
    const orphanSegment = buildValidEnvelope();
    orphanSegment.data.nursingSegments[0] = {
      ...orphanSegment.data.nursingSegments[0],
      sessionId: 'missing-session',
    };
    expect(parseAndValidateBackupJson(JSON.stringify(orphanSegment), 5).valid).toBe(false);

    const overConsumed = buildValidEnvelope();
    overConsumed.data.milkLotConsumptions[0] = {
      ...overConsumed.data.milkLotConsumptions[0],
      volumeMl: 150,
    };
    expect(parseAndValidateBackupJson(JSON.stringify(overConsumed), 5).valid).toBe(false);

    const orphanBottleRef = buildValidEnvelope();
    orphanBottleRef.data.milkLotConsumptions[0] = {
      ...orphanBottleRef.data.milkLotConsumptions[0],
      bottleFeedingId: 'missing-bottle',
    };
    expect(parseAndValidateBackupJson(JSON.stringify(orphanBottleRef), 5).valid).toBe(false);
  });

  it('supports backward-compatible V1..V4 backups without V5 milk-bank tables', () => {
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

    const result = parseAndValidateBackupJson(v4Json, 5);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.data.milkExtractions).toEqual([]);
      expect(result.envelope.data.bottleFeedings).toEqual([]);
      expect(result.envelope.data.milkLotConsumptions).toEqual([]);
    }
  });
});
