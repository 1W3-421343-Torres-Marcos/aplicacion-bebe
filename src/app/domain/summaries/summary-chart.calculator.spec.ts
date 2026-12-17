import { describe, expect, it } from 'vitest';
import { buildDailyTrendChartModel } from './summary-chart.calculator';
import { DailyTrendPoint } from './summary.model';

function makePoints(count: number, overrideFn?: (idx: number) => Partial<DailyTrendPoint>): DailyTrendPoint[] {
  const baseDay = new Date(2026, 11, 1, 0, 0, 0, 0).getTime();
  return Array.from({ length: count }, (_, idx) => {
    const dayMs = baseDay + idx * 86_400_000;
    const d = new Date(dayMs);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return {
      dateKey: `${d.getFullYear()}-${mm}-${dd}`,
      shortLabel: `${dd}/${mm}`,
      dayStartMs: dayMs,
      dayEndMs: dayMs + 86_399_999,
      nursingSessionsCount: 0,
      nursingMinutes: 0,
      extractedMilkMl: 0,
      bottleTotalMl: 0,
      bottleExpressedMilkMl: 0,
      bottleFormulaMl: 0,
      diapersTotal: 0,
      diapersWetCount: 0,
      diapersDirtyCount: 0,
      ...(overrideFn ? overrideFn(idx) : {}),
    };
  });
}

describe('summary-chart.calculator', () => {
  it('handles empty zero series cleanly without negative coordinates or NaN', () => {
    const points = makePoints(7);
    const model = buildDailyTrendChartModel(points, 'nursing_minutes');

    expect(model.hasData).toBe(false);
    expect(model.maxValue).toBe(0);
    expect(model.dailyAverage).toBe(0);
    expect(model.maxScale).toBe(10);
    expect(model.bars).toHaveLength(7);
    expect(model.bars.every((b) => b.barHeight === 0 && b.showXLabel)).toBe(true);
  });

  it('computes averages, peaks, accents, and SVG geometry across all 4 metrics', () => {
    const points = makePoints(7, (idx) => ({
      nursingMinutes: idx === 0 ? 60 : idx === 6 ? 80 : 0,
      bottleTotalMl: idx * 30,
      extractedMilkMl: idx === 3 ? 120 : 40,
      diapersTotal: idx + 1,
    }));

    const nursing = buildDailyTrendChartModel(points, 'nursing_minutes');
    expect(nursing.hasData).toBe(true);
    expect(nursing.maxValue).toBe(80);
    expect(nursing.totalValue).toBe(140);
    expect(nursing.dailyAverage).toBe(20);
    expect(nursing.accentVar).toBe('var(--accent-nursing)');
    expect(nursing.bars[6].barHeight).toBeGreaterThan(nursing.bars[0].barHeight);

    const bottle = buildDailyTrendChartModel(points, 'bottle_ml');
    expect(bottle.accentVar).toBe('var(--accent-milk)');
    expect(bottle.maxValue).toBe(180);

    const extracted = buildDailyTrendChartModel(points, 'extracted_ml');
    expect(extracted.unit).toBe('ml');
    expect(extracted.maxValue).toBe(120);

    const diapers = buildDailyTrendChartModel(points, 'diapers_total');
    expect(diapers.accentVar).toBe('var(--accent-diapers)');
    expect(diapers.totalValue).toBe(28);
    expect(diapers.dailyAverage).toBe(4);
  });

  it('thins X-axis labels cleanly on 30-day charts while keeping first and last day visible', () => {
    const points = makePoints(30, (idx) => ({ nursingMinutes: (idx % 5) * 25 }));
    const model = buildDailyTrendChartModel(points, 'nursing_minutes');

    const visibleLabels = model.bars.filter((b) => b.showXLabel);
    expect(model.bars[0].showXLabel).toBe(true);
    expect(model.bars[29].showXLabel).toBe(true);
    expect(visibleLabels.length).toBeGreaterThanOrEqual(5);
    expect(visibleLabels.length).toBeLessThanOrEqual(7);
    expect(model.barRadius).toBe(2);
  });
});
