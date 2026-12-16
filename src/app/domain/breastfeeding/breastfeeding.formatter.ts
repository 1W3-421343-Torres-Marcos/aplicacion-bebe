import { BreastSide } from './breastfeeding.model';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Formats elapsed ms as MM:SS (or HH:MM:SS when >= 1 hour) for tabular-nums timers. */
export function formatTimerMmSs(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

/** Formats elapsed ms in natural Spanish relative wording for Home status cards. */
export function formatRelativeElapsedEs(elapsedMs: number): string {
  const totalMinutes = Math.max(0, Math.floor(elapsedMs / 60_000));
  if (totalMinutes < 1) {
    return 'hace menos de 1 min';
  }
  if (totalMinutes < 60) {
    return `hace ${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) {
    return minutes > 0 ? `hace ${hours} h ${minutes} min` : `hace ${hours} h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `hace ${days} d ${remHours} h` : `hace ${days} d`;
}

/** Formats a completed feeding duration concisely in Spanish. */
export function formatDurationShortEs(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  if (totalSeconds < 60) {
    return `${totalSeconds} s`;
  }
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
}

export function formatSideLabelEs(side: BreastSide): string {
  return side === 'left' ? 'Izquierdo' : 'Derecho';
}

export function formatSideShortEs(side: BreastSide): string {
  return side === 'left' ? 'Izq' : 'Der';
}
