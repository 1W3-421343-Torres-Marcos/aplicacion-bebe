import { describe, expect, it } from 'vitest';
import { NursingSession } from '../breastfeeding/breastfeeding.model';
import { DiaperChange } from '../diapers/diapers.model';
import { MaternalDiscomfort } from '../discomforts/discomforts.model';
import { BottleFeeding, MilkExtraction } from '../milk-bank/milk-bank.model';
import { calculatePeriodSummary } from './summary.calculator';
import { formatWhatsappSummary } from './whatsapp-summary.formatter';

const MIN = 60_000;

describe('whatsapp-summary.formatter', () => {
  it('formats a complete today summary with nursing, milk, diapers, alerts, and discomforts', () => {
    const now = new Date(2026, 11, 16, 15, 30, 0, 0).getTime();

    const sessions: NursingSession[] = [
      {
        id: 'n1',
        startedAt: now - 90 * MIN,
        endedAt: now - 70 * MIN,
        notes: null,
        segments: [
          {
            id: 's1',
            sessionId: 'n1',
            side: 'left',
            startedAt: now - 90 * MIN,
            endedAt: now - 78 * MIN,
          },
          {
            id: 's2',
            sessionId: 'n1',
            side: 'right',
            startedAt: now - 78 * MIN,
            endedAt: now - 70 * MIN,
          },
        ],
      },
    ];

    const diapers: DiaperChange[] = [
      {
        id: 'd1',
        changedAt: now - 25 * MIN,
        type: 'both',
        amount: 'medium',
        stoolColor: 'alert',
        notes: null,
      },
    ];

    const discomforts: MaternalDiscomfort[] = [
      {
        id: 'm1',
        recordedAt: now - 60 * MIN,
        symptomType: 'cracks',
        affectedSide: 'left',
        severity: 'high',
        note: null,
      },
    ];

    const extractions: MilkExtraction[] = [
      {
        id: 'e1',
        startedAt: now - 120 * MIN,
        endedAt: null,
        side: 'both',
        volumeMl: 85,
        storageLocation: 'fridge',
        thawedAt: null,
        discardedAt: null,
        notes: null,
      },
    ];

    const bottles: BottleFeeding[] = [
      {
        id: 'b1',
        fedAt: now - 40 * MIN,
        source: 'expressed_milk',
        volumeMl: 50,
        notes: null,
      },
      {
        id: 'b2',
        fedAt: now - 10 * MIN,
        source: 'formula',
        volumeMl: 30,
        notes: null,
      },
    ];

    const snapshot = calculatePeriodSummary({
      period: 'today',
      nowMs: now,
      nursingSessions: sessions,
      diaperChanges: diapers,
      maternalDiscomforts: discomforts,
      milkExtractions: extractions,
      bottleFeedings: bottles,
    });

    const text = formatWhatsappSummary(snapshot, now);

    expect(text).toContain('*Resumen de Emma — Hoy (16/12/2026)*');
    expect(text).toContain('Última toma: hace 1 h 30 min (empezó con izquierdo)');
    expect(text).toContain('Próximo pecho sugerido: Derecho');
    expect(text).toContain('Último pañal: Pis y caca (hace 25 min)');
    expect(text).toContain('Tomas: 1 (20 min totales)');
    expect(text).toContain('Balance I/D: Izq 60% / Der 40%');
    expect(text).toContain('Extraído: 85 ml (1 extracción)');
    expect(text).toContain('Mamadera: 80 ml (Materna: 50 ml · Fórmula: 30 ml)');
    expect(text).toContain('Total: 1 (Pis: 1 · Caca: 1)');
    expect(text).toContain('Con alerta: 1');
    expect(text).toContain('Grietas (Izquierdo): 1× · máx. Alta');
  });

  it('formats 7d empty summary cleanly with active session notice and range dates', () => {
    const now = new Date(2026, 11, 16, 10, 0, 0, 0).getTime();

    const activeOnly: NursingSession[] = [
      {
        id: 'active',
        startedAt: now - 5 * MIN,
        endedAt: null,
        notes: null,
        segments: [
          {
            id: 's1',
            sessionId: 'active',
            side: 'right',
            startedAt: now - 5 * MIN,
            endedAt: null,
          },
        ],
      },
    ];

    const snapshot = calculatePeriodSummary({
      period: '7d',
      nowMs: now,
      nursingSessions: activeOnly,
      diaperChanges: [],
      maternalDiscomforts: [],
    });

    const text = formatWhatsappSummary(snapshot, now);

    expect(text).toContain('*Resumen de Emma — Últimos 7 días (10/12 al 16/12/2026)*');
    expect(text).toContain('Toma al pecho: En curso');
    expect(text).toContain('Último pañal: Sin registros');
    expect(text).toContain('prom. 0,1/día');
    expect(text).toContain('Sin molestias registradas');
  });
});
