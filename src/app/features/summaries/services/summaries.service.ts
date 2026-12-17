import { Injectable, computed } from '@angular/core';
import { calculatePeriodSummary } from '../../../domain/summaries/summary.calculator';
import { DiapersService } from '../../diapers/services/diapers.service';
import { DiscomfortsService } from '../../discomforts/services/discomforts.service';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';

@Injectable({ providedIn: 'root' })
export class SummariesService {
  readonly todaySummary = computed(() =>
    calculatePeriodSummary({
      period: 'today',
      nowMs: this.nursingTimer.nowMs(),
      nursingSessions: this.nursingTimer.sessions(),
      diaperChanges: this.diapersService.changes(),
      maternalDiscomforts: this.discomfortsService.records(),
    }),
  );

  constructor(
    private readonly nursingTimer: NursingTimerService,
    private readonly diapersService: DiapersService,
    private readonly discomfortsService: DiscomfortsService,
  ) {}
}
