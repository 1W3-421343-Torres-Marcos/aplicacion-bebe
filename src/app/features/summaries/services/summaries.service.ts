import { Injectable, OnDestroy, computed, signal } from '@angular/core';
import { calculatePeriodSummary } from '../../../domain/summaries/summary.calculator';
import { SummaryPeriod } from '../../../domain/summaries/summary.model';
import { formatWhatsappSummary } from '../../../domain/summaries/whatsapp-summary.formatter';
import { DiapersService } from '../../diapers/services/diapers.service';
import { DiscomfortsService } from '../../discomforts/services/discomforts.service';
import { MilkBankService } from '../../milk-bank/services/milk-bank.service';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';
import { SummaryClipboardService } from './summary-clipboard.service';

export type SummaryCopyState = 'idle' | 'copied' | 'error';

@Injectable({ providedIn: 'root' })
export class SummariesService implements OnDestroy {
  private resetCopyTimer: ReturnType<typeof setTimeout> | null = null;

  readonly selectedPeriod = signal<SummaryPeriod>('today');
  readonly copyState = signal<SummaryCopyState>('idle');

  readonly activeSummary = computed(() =>
    calculatePeriodSummary({
      period: this.selectedPeriod(),
      nowMs: this.nursingTimer.nowMs(),
      nursingSessions: this.nursingTimer.sessions(),
      diaperChanges: this.diapersService.changes(),
      maternalDiscomforts: this.discomfortsService.records(),
      milkExtractions: this.milkBankService.extractions(),
      bottleFeedings: this.milkBankService.bottleFeedings(),
    }),
  );

  readonly todaySummary = computed(() =>
    calculatePeriodSummary({
      period: 'today',
      nowMs: this.nursingTimer.nowMs(),
      nursingSessions: this.nursingTimer.sessions(),
      diaperChanges: this.diapersService.changes(),
      maternalDiscomforts: this.discomfortsService.records(),
      milkExtractions: this.milkBankService.extractions(),
      bottleFeedings: this.milkBankService.bottleFeedings(),
    }),
  );

  readonly whatsappSummaryText = computed(() =>
    formatWhatsappSummary(this.activeSummary(), this.nursingTimer.nowMs()),
  );

  constructor(
    private readonly nursingTimer: NursingTimerService,
    private readonly diapersService: DiapersService,
    private readonly discomfortsService: DiscomfortsService,
    private readonly milkBankService: MilkBankService,
    private readonly clipboardService: SummaryClipboardService,
  ) {}

  selectPeriod(period: SummaryPeriod): void {
    this.selectedPeriod.set(period);
    this.copyState.set('idle');
  }

  async copyCurrentSummary(): Promise<boolean> {
    this.clearResetTimer();
    try {
      await this.clipboardService.writeText(this.whatsappSummaryText());
      this.copyState.set('copied');
      this.scheduleCopyReset();
      return true;
    } catch {
      this.copyState.set('error');
      this.scheduleCopyReset();
      return false;
    }
  }

  ngOnDestroy(): void {
    this.clearResetTimer();
  }

  private scheduleCopyReset(): void {
    this.resetCopyTimer = setTimeout(() => {
      this.copyState.set('idle');
      this.resetCopyTimer = null;
    }, 2500);
  }

  private clearResetTimer(): void {
    if (this.resetCopyTimer !== null) {
      clearTimeout(this.resetCopyTimer);
      this.resetCopyTimer = null;
    }
  }
}
