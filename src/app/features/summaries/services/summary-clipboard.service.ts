import { Injectable } from '@angular/core';
import { Clipboard } from '@capacitor/clipboard';
import { Capacitor } from '@capacitor/core';

@Injectable({ providedIn: 'root' })
export class SummaryClipboardService {
  async writeText(text: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await Clipboard.write({ string: text });
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }

    try {
      await Clipboard.write({ string: text });
    } catch {
      throw new Error('No se pudo acceder al portapapeles del dispositivo.');
    }
  }
}
