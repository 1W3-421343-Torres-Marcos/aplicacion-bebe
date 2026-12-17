import { DailyTrendPoint } from './summary.model';

export type TrendMetricKey =
  | 'nursing_minutes'
  | 'bottle_ml'
  | 'extracted_ml'
  | 'diapers_total';

export interface ChartGridLine {
  readonly y: number;
  readonly value: number;
}

export interface ChartBarItem {
  readonly dateKey: string;
  readonly shortLabel: string;
  readonly value: number;
  readonly heightPercent: number;
  readonly showXLabel: boolean;
  readonly xCenter: number;
  readonly barWidth: number;
  readonly barX: number;
  readonly barHeight: number;
  readonly barY: number;
}

export interface DailyTrendChartModel {
  readonly metric: TrendMetricKey;
  readonly label: string;
  readonly unit: string;
  readonly accentVar: string;
  readonly barRadius: number;
  readonly bars: readonly ChartBarItem[];
  readonly maxScale: number;
  readonly maxValue: number;
  readonly dailyAverage: number;
  readonly totalValue: number;
  readonly hasData: boolean;
  readonly gridLines: readonly ChartGridLine[];
}

interface MetricDescriptor {
  readonly label: string;
  readonly unit: string;
  readonly accentVar: string;
  readonly extract: (point: DailyTrendPoint) => number;
}

const METRIC_DESCRIPTORS: Record<TrendMetricKey, MetricDescriptor> = {
  nursing_minutes: {
    label: 'Minutos al pecho',
    unit: 'min',
    accentVar: 'var(--accent-nursing)',
    extract: (p) => p.nursingMinutes,
  },
  bottle_ml: {
    label: 'Mamadera',
    unit: 'ml',
    accentVar: 'var(--accent-milk)',
    extract: (p) => p.bottleTotalMl,
  },
  extracted_ml: {
    label: 'Leche extraída',
    unit: 'ml',
    accentVar: 'var(--accent-milk)',
    extract: (p) => p.extractedMilkMl,
  },
  diapers_total: {
    label: 'Pañales',
    unit: '',
    accentVar: 'var(--accent-diapers)',
    extract: (p) => p.diapersTotal,
  },
};

const SVG_PLOT_LEFT = 8;
const SVG_PLOT_RIGHT = 312;
const SVG_PLOT_TOP = 16;
const SVG_PLOT_BOTTOM = 114;
const SVG_PLOT_HEIGHT = SVG_PLOT_BOTTOM - SVG_PLOT_TOP;
const SVG_PLOT_WIDTH = SVG_PLOT_RIGHT - SVG_PLOT_LEFT;

function resolveNiceMaxScale(maxValue: number): number {
  if (maxValue <= 0) {
    return 10;
  }
  const roughStep = maxValue / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const fraction = roughStep / magnitude;
  const niceFraction =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  const step = Math.max(1, Math.ceil(niceFraction * magnitude));
  return step * 4;
}

function shouldShowXAxisLabel(index: number, count: number): boolean {
  if (count <= 7) {
    return true;
  }
  if (index === 0 || index === count - 1) {
    return true;
  }
  const stride = Math.max(1, Math.floor((count - 1) / 5));
  return index % stride === 0 && count - 1 - index >= Math.ceil(stride / 2);
}

/** Projects daily trend data into theme-aware SVG chart geometry without template math. */
export function buildDailyTrendChartModel(
  points: readonly DailyTrendPoint[],
  metric: TrendMetricKey,
): DailyTrendChartModel {
  const descriptor = METRIC_DESCRIPTORS[metric];
  const values = points.map((point) => Math.max(0, descriptor.extract(point)));
  const totalValue = values.reduce((sum, val) => sum + val, 0);
  const maxValue = values.length > 0 ? Math.max(...values) : 0;
  const dailyAverage =
    values.length > 0 ? Math.round((totalValue / values.length) * 10) / 10 : 0;
  const maxScale = resolveNiceMaxScale(maxValue);

  const count = points.length;
  const slotWidth = count > 0 ? SVG_PLOT_WIDTH / count : SVG_PLOT_WIDTH;
  const barWidth = Math.max(4, Math.min(26, slotWidth * 0.62));
  const barRadius = count > 10 ? 2 : 4;

  const bars: ChartBarItem[] = points.map((point, index) => {
    const value = values[index];
    const ratio = maxValue > 0 ? value / maxScale : 0;
    const rawHeight = ratio * SVG_PLOT_HEIGHT;
    const barHeight = value > 0 ? Math.max(3, rawHeight) : 0;
    const xCenter = SVG_PLOT_LEFT + slotWidth * (index + 0.5);

    return {
      dateKey: point.dateKey,
      shortLabel: point.shortLabel,
      value,
      heightPercent: Math.round(ratio * 100),
      showXLabel: shouldShowXAxisLabel(index, count),
      xCenter: Math.round(xCenter * 10) / 10,
      barWidth: Math.round(barWidth * 10) / 10,
      barX: Math.round((xCenter - barWidth / 2) * 10) / 10,
      barHeight: Math.round(barHeight * 10) / 10,
      barY: Math.round((SVG_PLOT_BOTTOM - barHeight) * 10) / 10,
    };
  });

  const gridLines: ChartGridLine[] = [0, 0.5, 1].map((fraction) => ({
    y: Math.round((SVG_PLOT_BOTTOM - fraction * SVG_PLOT_HEIGHT) * 10) / 10,
    value: Math.round(maxScale * fraction),
  }));

  return {
    metric,
    label: descriptor.label,
    unit: descriptor.unit,
    accentVar: descriptor.accentVar,
    barRadius,
    bars,
    maxScale,
    maxValue,
    dailyAverage,
    totalValue,
    hasData: totalValue > 0,
    gridLines,
  };
}
