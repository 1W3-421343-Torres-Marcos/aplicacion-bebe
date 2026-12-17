import {
  BottleSource,
  ExtractionSide,
  MilkLotStatus,
  MilkStorageLocation,
} from './milk-bank.model';

export function formatExtractionSideEs(side: ExtractionSide): string {
  switch (side) {
    case 'left':
      return 'Izquierdo';
    case 'right':
      return 'Derecho';
    case 'both':
      return 'Ambos';
  }
}

export function formatStorageLocationEs(
  location: MilkStorageLocation,
  thawedAt: number | null = null,
): string {
  if (thawedAt !== null) {
    return 'Descongelada (heladera)';
  }
  switch (location) {
    case 'immediate':
      return 'Consumo inmediato';
    case 'fridge':
      return 'Heladera';
    case 'freezer':
      return 'Freezer';
  }
}

export function formatBottleSourceEs(source: BottleSource): string {
  return source === 'expressed_milk' ? 'Leche materna (banco)' : 'Fórmula';
}

export function formatLotStatusEs(status: MilkLotStatus): string {
  switch (status) {
    case 'available':
      return 'Vigente';
    case 'expiring_soon':
      return 'Por vencer';
    case 'expired':
      return 'Vencida (orientativo)';
    case 'consumed':
      return 'Consumido';
    case 'discarded':
      return 'Descartado';
    case 'immediate_use':
      return 'Uso inmediato';
  }
}

export function formatExpiryRemainingEs(timeUntilExpiryMs: number): string {
  if (timeUntilExpiryMs <= 0) {
    return 'Vencimiento orientativo cumplido';
  }
  const totalHours = Math.floor(timeUntilExpiryMs / 3_600_000);
  if (totalHours < 1) {
    const mins = Math.max(1, Math.floor(timeUntilExpiryMs / 60_000));
    return `Vence en ~${mins} min`;
  }
  if (totalHours < 48) {
    return `Vence en ~${totalHours} h`;
  }
  const days = Math.floor(totalHours / 24);
  return `Vence en ~${days} d`;
}
