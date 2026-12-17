import { Injectable, computed, signal } from '@angular/core';
import { calculatePeriodSummary } from '../../../domain/summaries/summary.calculator';
import { SummaryPeriod } from '../../../domain/summaries/summary.model';
import { DiapersService } from '../../diapers/services/diapers.service';
import { DiscomfortsService } from '../../discomforts/services/discomforts.service';
import { MilkBankService } from '../../milk-bank/services/milk-bank.service';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';

@Injectable({ providedIn: 'root' })
export class SummariesService {
  readonly selectedPeriod = signal<SummaryPeriod>('today');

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

  constructor(
    private readonly nursingTimer: NursingTimerService,
    private readonly diapersService: DiapersService,
    private readonly discomfortsService: DiscomfortsService,
    private readonly milkBankService: MilkBankService,
  ) {}

  selectPeriod(period: SummaryPeriod): void {
    this.selectedPeriod.set(period);
  }
}
