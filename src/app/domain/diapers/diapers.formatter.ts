import { DiaperAmount, DiaperType, StoolColor } from './diapers.model';

export function formatDiaperTypeEs(type: DiaperType): string {
  switch (type) {
    case 'wet':
      return 'Pis';
    case 'dirty':
      return 'Caca';
    case 'both':
      return 'Pis y caca';
  }
}

export function formatDiaperAmountEs(amount: DiaperAmount): string {
  switch (amount) {
    case 'light':
      return 'Poco';
    case 'medium':
      return 'Normal';
    case 'heavy':
      return 'Abundante';
  }
}

export function formatStoolColorEs(color: StoolColor): string {
  switch (color) {
    case 'meconium':
      return 'Meconio';
    case 'transitional':
      return 'Transición';
    case 'mustard_yellow':
      return 'Amarillo mostaza';
    case 'alert':
      return 'Alerta (consultar)';
  }
}
