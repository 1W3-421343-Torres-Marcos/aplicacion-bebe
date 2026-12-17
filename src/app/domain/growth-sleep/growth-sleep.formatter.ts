import { QuickLogCategory } from './growth-sleep.model';

/** Formats integer grams into exact Spanish kilograms (e.g. 3250 -> "3,25 kg"). */
export function formatWeightKgEs(weightGrams: number): string {
  const safe = Math.max(0, Math.round(weightGrams));
  const wholeKg = Math.floor(safe / 1000);
  const remGrams = safe % 1000;
  const centigrams = Math.floor(remGrams / 10);
  return `${wholeKg},${String(centigrams).padStart(2, '0')} kg`;
}

/** Formats integer grams with dot thousands separator (e.g. 3250 -> "3.250 g"). */
export function formatWeightGramsEs(weightGrams: number): string {
  const safe = Math.max(0, Math.round(weightGrams));
  return `${safe.toLocaleString('es-AR')} g`;
}

/** Formats signed weight delta in integer grams (e.g. +120 g, -80 g, 0 g). */
export function formatWeightDeltaEs(deltaGrams: number): string {
  if (deltaGrams === 0) {
    return '0 g';
  }
  const abs = Math.abs(Math.round(deltaGrams)).toLocaleString('es-AR');
  return deltaGrams > 0 ? `+${abs} g` : `-${abs} g`;
}

export function formatQuickLogCategoryEs(category: QuickLogCategory): string {
  switch (category) {
    case 'vitamin':
      return 'Vitamina';
    case 'medication':
      return 'Medicación';
    case 'note':
      return 'Nota';
  }
}
