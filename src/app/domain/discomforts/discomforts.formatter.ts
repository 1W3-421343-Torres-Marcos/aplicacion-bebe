import {
  AffectedSide,
  DiscomfortSeverity,
  DiscomfortSymptomType,
} from './discomforts.model';

export function formatSymptomTypeEs(type: DiscomfortSymptomType): string {
  switch (type) {
    case 'latch_pain':
      return 'Dolor al agarre';
    case 'cracks':
      return 'Grietas';
    case 'engorgement':
      return 'Durezas / ingurgitación';
    case 'redness':
      return 'Enrojecimiento';
    case 'other':
      return 'Otra molestia';
  }
}

export function formatAffectedSideEs(side: AffectedSide): string {
  switch (side) {
    case 'left':
      return 'Izquierdo';
    case 'right':
      return 'Derecho';
    case 'both':
      return 'Ambos';
  }
}

export function formatSeverityEs(severity: DiscomfortSeverity): string {
  switch (severity) {
    case 'mild':
      return 'Leve';
    case 'moderate':
      return 'Moderada';
    case 'high':
      return 'Alta';
  }
}
