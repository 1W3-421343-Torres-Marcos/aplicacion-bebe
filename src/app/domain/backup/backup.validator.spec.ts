import { describe, expect, it } from 'vitest';
import { EmmaBackupEnvelope } from './backup.model';
import { parseAndValidateBackupJson, serializeBackupEnvelope } from './backup.validator';

function buildValidEnvelope(): EmmaBackupEnvelope {
  return {
    app: 'emma-app',
    backupFormatVersion: 1,
    schemaVersion: 4,
    exportedAt: 1_700_000_000_000,
    counts: {
      appSettings: 1,
      nursingSessions: 1,
      nursingSegments: 2,
      diaperChanges: 1,
      maternalDiscomforts: 1,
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
    },
  };
}

describe('backup.validator', () => {
  it('accepts a valid V4 backup envelope and round-trips through JSON', () => {
    const raw = serializeBackupEnvelope(buildValidEnvelope());
    const result = parseAndValidateBackupJson(raw, 4);

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.counts.nursingSegments).toBe(2);
      expect(result.envelope.data.appSettings[0].value).toBe('night');
    }
  });

  it('rejects malformed JSON, foreign apps, future schemas, and tampered counts', () => {
    expect(parseAndValidateBackupJson('{broken', 4).valid).toBe(false);

    const foreign = { ...buildValidEnvelope(), app: 'other-app' };
    expect(parseAndValidateBackupJson(JSON.stringify(foreign), 4).valid).toBe(false);

    const future = { ...buildValidEnvelope(), schemaVersion: 99 };
    expect(parseAndValidateBackupJson(JSON.stringify(future), 4).valid).toBe(false);

    const tamperedCounts = buildValidEnvelope();
    const rawTampered = JSON.stringify({
      ...tamperedCounts,
      counts: { ...tamperedCounts.counts, diaperChanges: 99 },
    });
    expect(parseAndValidateBackupJson(rawTampered, 4).valid).toBe(false);
  });

  it('rejects orphan foreign keys, duplicate IDs, and invalid domain records', () => {
    const orphanSegment = buildValidEnvelope();
    orphanSegment.data.nursingSegments[0] = {
      ...orphanSegment.data.nursingSegments[0],
      sessionId: 'missing-session',
    };
    expect(parseAndValidateBackupJson(JSON.stringify(orphanSegment), 4).valid).toBe(false);

    const wetWithStool = buildValidEnvelope();
    wetWithStool.data.diaperChanges[0] = {
      id: 'd1',
      changedAt: 1_700_000_100_000,
      type: 'wet',
      amount: null,
      stoolColor: 'meconium',
      notes: null,
    };
    expect(parseAndValidateBackupJson(JSON.stringify(wetWithStool), 4).valid).toBe(false);

    const duplicateSession = buildValidEnvelope();
    const rawDup = JSON.stringify({
      ...duplicateSession,
      counts: { ...duplicateSession.counts, nursingSessions: 2 },
      data: {
        ...duplicateSession.data,
        nursingSessions: [
          duplicateSession.data.nursingSessions[0],
          duplicateSession.data.nursingSessions[0],
        ],
      },
    });
    expect(parseAndValidateBackupJson(rawDup, 4).valid).toBe(false);
  });

  it('supports backward-compatible V1 backups without newer table arrays', () => {
    const v1Json = JSON.stringify({
      app: 'emma-app',
      backupFormatVersion: 1,
      schemaVersion: 1,
      exportedAt: 1_700_000_000_000,
      counts: { appSettings: 1 },
      data: {
        appSettings: [{ key: 'theme', value: 'day', updatedAt: 1_700_000_000_000 }],
      },
    });

    const result = parseAndValidateBackupJson(v1Json, 4);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.data.nursingSessions).toEqual([]);
      expect(result.envelope.data.diaperChanges).toEqual([]);
    }
  });
});
