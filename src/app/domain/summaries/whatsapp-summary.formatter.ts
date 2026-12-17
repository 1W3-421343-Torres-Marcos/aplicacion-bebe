import {
  formatDurationShortEs,
  formatRelativeElapsedEs,
  formatSideLabelEs,
} from '../breastfeeding/breastfeeding.formatter';
import { formatDiaperTypeEs } from '../diapers/diapers.formatter';
import {
  formatAffectedSideEs,
  formatSeverityEs,
  formatSymptomTypeEs,
} from '../discomforts/discomforts.formatter';
import { PeriodSummarySnapshot } from './summary.model';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatDateFull(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function formatDateShort(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

function formatPeriodHeader(snapshot: PeriodSummarySnapshot, nowMs: number): string {
  switch (snapshot.period) {
    case 'today':
      return `*Resumen de Emma — Hoy (${formatDateFull(nowMs)})*`;
    case '7d':
      return `*Resumen de Emma — Últimos 7 días (${formatDateShort(snapshot.bounds.startMs)} al ${formatDateFull(snapshot.bounds.endMs)})*`;
    case '30d':
      return `*Resumen de Emma — Últimos 30 días (${formatDateShort(snapshot.bounds.startMs)} al ${formatDateFull(snapshot.bounds.endMs)})*`;
  }
}

function formatAveragePerDay(total: number, days: number): string {
  const avg = Math.round((total / days) * 10) / 10;
  return String(avg).replace('.', ',');
}

/** Generates a structured, WhatsApp-ready Spanish summary from computed period data. */
export function formatWhatsappSummary(
  snapshot: PeriodSummarySnapshot,
  nowMs: number,
): string {
  const days = snapshot.period === 'today' ? 1 : snapshot.period === '7d' ? 7 : 30;
  const { currentStatus, totals, sideBalance, groupedDiscomforts } = snapshot;

  const lines: string[] = [formatPeriodHeader(snapshot, nowMs), ''];

  // 1. Estado actual
  lines.push('*Estado actual*');
  if (currentStatus.nursing.activeSession) {
    lines.push('- Toma al pecho: En curso');
  } else if (
    currentStatus.nursing.lastCompletedSession &&
    currentStatus.nursing.timeSinceLastStartMs !== null
  ) {
    const elapsed = formatRelativeElapsedEs(currentStatus.nursing.timeSinceLastStartMs);
    const initialSide = currentStatus.nursing.lastInitialSide
      ? formatSideLabelEs(currentStatus.nursing.lastInitialSide).toLowerCase()
      : 'izquierdo';
    lines.push(`- Última toma: ${elapsed} (empezó con ${initialSide})`);
  } else {
    lines.push('- Última toma: Sin registros');
  }
  lines.push(
    `- Próximo pecho sugerido: ${formatSideLabelEs(currentStatus.nursing.suggestedNextSide)}`,
  );

  if (
    currentStatus.latestDiaper &&
    currentStatus.timeSinceLastDiaperMs !== null
  ) {
    lines.push(
      `- Último pañal: ${formatDiaperTypeEs(currentStatus.latestDiaper.type)} (${formatRelativeElapsedEs(currentStatus.timeSinceLastDiaperMs)})`,
    );
  } else {
    lines.push('- Último pañal: Sin registros');
  }

  lines.push('');

  // 2. Lactancia al pecho
  lines.push('*Lactancia al pecho*');
  const nursingDuration = formatDurationShortEs(totals.nursingTotalMs);
  if (snapshot.period === 'today') {
    lines.push(`- Tomas: ${totals.nursingSessionsCount} (${nursingDuration} totales)`);
  } else {
    const avgPerDay = formatAveragePerDay(totals.nursingSessionsCount, days);
    lines.push(
      `- Tomas: ${totals.nursingSessionsCount} (${nursingDuration} · prom. ${avgPerDay}/día)`,
    );
  }

  if (sideBalance.totalMs > 0) {
    lines.push(
      `- Balance I/D: Izq ${sideBalance.leftPercent}% / Der ${sideBalance.rightPercent}%`,
    );
  } else {
    lines.push('- Balance I/D: Sin tiempo registrado');
  }

  lines.push('');

  // 3. Sacaleches y mamadera
  lines.push('*Sacaleches y mamadera*');
  lines.push(
    `- Extraído: ${totals.extractedMilkMl} ml (${totals.extractionsCount} ${totals.extractionsCount === 1 ? 'extracción' : 'extracciones'})`,
  );
  lines.push(
    `- Mamadera: ${totals.bottleTotalMl} ml (Materna: ${totals.bottleExpressedMilkMl} ml · Fórmula: ${totals.bottleFormulaMl} ml)`,
  );

  lines.push('');

  // 4. Pañales
  lines.push('*Pañales*');
  const diaperBase = `- Total: ${totals.diapers.total} (Pis: ${totals.diapers.wetCount} · Caca: ${totals.diapers.dirtyCount})`;
  lines.push(
    snapshot.period === 'today'
      ? diaperBase
      : `${diaperBase} · prom. ${formatAveragePerDay(totals.diapers.total, days)}/día`,
  );
  if (totals.diapers.alertCount > 0) {
    lines.push(`- Con alerta: ${totals.diapers.alertCount}`);
  }

  lines.push('');

  // 5. Molestias maternas
  lines.push('*Molestias maternas*');
  if (groupedDiscomforts.length === 0) {
    lines.push('- Sin molestias registradas');
  } else {
    for (const item of groupedDiscomforts) {
      lines.push(
        `- ${formatSymptomTypeEs(item.symptomType)} (${formatAffectedSideEs(item.affectedSide)}): ${item.count}× · máx. ${formatSeverityEs(item.maxSeverity)}`,
      );
    }
  }

  return lines.join('\n');
}
