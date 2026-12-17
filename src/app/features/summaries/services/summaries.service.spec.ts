import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppSettingsRepository } from '../../../core/database/app-settings.repository';
import { MigrationRunner } from '../../../core/database/migration-runner';
import { ALL_MIGRATIONS } from '../../../core/database/migrations';
import { SqlJsTestAdapter } from '../../../core/database/sqljs-test.adapter';
import { DiapersRepository } from '../../diapers/data/diapers.repository';
import { DiapersService } from '../../diapers/services/diapers.service';
import { DiscomfortsRepository } from '../../discomforts/data/discomforts.repository';
import { DiscomfortsService } from '../../discomforts/services/discomforts.service';
import { MilkBankRepository } from '../../milk-bank/data/milk-bank.repository';
import { MilkBankService } from '../../milk-bank/services/milk-bank.service';
import { NursingRepository } from '../../nursing/data/nursing.repository';
import { NursingTimerService } from '../../nursing/services/nursing-timer.service';
import { SummaryClipboardService } from './summary-clipboard.service';
import { SummariesService } from './summaries.service';

const MIN = 60_000;
const DAY_MS = 24 * 60 * MIN;

class FakeClipboardService extends SummaryClipboardService {
  copiedTexts: string[] = [];
  shouldFail = false;

  override async writeText(text: string): Promise<void> {
    if (this.shouldFail) {
      throw new Error('Clipboard error');
    }
    this.copiedTexts.push(text);
  }
}

describe('SummariesService (dynamic recalculation)', () => {
  let db: SqlJsTestAdapter;
  let nursingService: NursingTimerService;
  let diapersService: DiapersService;
  let discomfortsService: DiscomfortsService;
  let milkBankService: MilkBankService;
  let clipboardService: FakeClipboardService;
  let summariesService: SummariesService;
  let now: number;

  beforeEach(async () => {
    db = new SqlJsTestAdapter();
    await db.open();
    await new MigrationRunner().run(db, ALL_MIGRATIONS);

    now = new Date(2026, 11, 16, 14, 0, 0).getTime();
    nursingService = new NursingTimerService(new NursingRepository(db));
    diapersService = new DiapersService(
      new DiapersRepository(db),
      new AppSettingsRepository(db),
    );
    discomfortsService = new DiscomfortsService(new DiscomfortsRepository(db));
    milkBankService = new MilkBankService(
      new MilkBankRepository(db, new AppSettingsRepository(db)),
    );
    clipboardService = new FakeClipboardService();

    nursingService.setClock(() => now);
    diapersService.setClock(() => now);
    discomfortsService.setClock(() => now);
    milkBankService.setClock(() => now);

    await Promise.all([
      nursingService.initialize(),
      diapersService.initialize(),
      discomfortsService.initialize(),
      milkBankService.initialize(),
    ]);

    summariesService = new SummariesService(
      nursingService,
      diapersService,
      discomfortsService,
      milkBankService,
      clipboardService,
    );
  });

  afterEach(async () => {
    summariesService.ngOnDestroy();
    nursingService.ngOnDestroy();
    await db.close();
  });

  it('recomputes active summary across periods when nursing, milk, or discomfort records change', async () => {
    await nursingService.createManualFeeding({
      notes: null,
      segments: [{ side: 'left', startedAt: now - 30 * MIN, endedAt: now - 10 * MIN }],
    });
    await diapersService.quickLog('wet');
    await discomfortsService.saveRecord({
      recordedAt: now - 5 * MIN,
      symptomType: 'cracks',
      affectedSide: 'left',
      severity: 'mild',
      note: null,
    });
    await milkBankService.saveExtraction({
      startedAt: now - 3 * DAY_MS,
      endedAt: null,
      side: 'both',
      volumeMl: 100,
      storageLocation: 'fridge',
      thawedAt: null,
      discardedAt: null,
      notes: null,
    });
    await milkBankService.saveBottleFeeding({
      fedAt: now - 20 * MIN,
      source: 'expressed_milk',
      volumeMl: 60,
      notes: null,
    });

    expect(summariesService.todaySummary().totals.nursingMinutes).toBe(20);
    expect(summariesService.todaySummary().totals.diapers.wetCount).toBe(1);
    expect(summariesService.todaySummary().totals.extractedMilkMl).toBe(0);
    expect(summariesService.todaySummary().totals.bottleExpressedMilkMl).toBe(60);

    summariesService.selectPeriod('7d');
    const week = summariesService.activeSummary();
    expect(week.period).toBe('7d');
    expect(week.dailyTrend).toHaveLength(7);
    expect(week.totals.extractedMilkMl).toBe(100);
    expect(week.totals.bottleTotalMl).toBe(60);

    summariesService.selectPeriod('30d');
    expect(summariesService.activeSummary().dailyTrend).toHaveLength(30);

    summariesService.selectPeriod('today');
    // Edit session to 10 min, delete discomfort and bottle -> metrics reflect instantly.
    const sessionId = nursingService.sessions()[0].id;
    await nursingService.updateManualFeeding(sessionId, {
      notes: null,
      segments: [{ side: 'right', startedAt: now - 20 * MIN, endedAt: now - 10 * MIN }],
    });
    await discomfortsService.removeRecord(discomfortsService.records()[0].id);
    await milkBankService.removeBottleFeeding(milkBankService.bottleFeedings()[0].id);

    const updated = summariesService.activeSummary();
    expect(updated.totals.nursingMinutes).toBe(10);
    expect(updated.sideBalance.rightPercent).toBe(100);
    expect(updated.totals.discomfortsCount).toBe(0);
    expect(updated.totals.bottleTotalMl).toBe(0);
    expect(updated.currentStatus.nursing.suggestedNextSide).toBe('left');
  });

  it('copies the active period WhatsApp summary to clipboard and reports copy state', async () => {
    await diapersService.quickLog('wet');
    summariesService.selectPeriod('7d');

    const ok = await summariesService.copyCurrentSummary();
    expect(ok).toBe(true);
    expect(summariesService.copyState()).toBe('copied');
    expect(clipboardService.copiedTexts).toHaveLength(1);
    expect(clipboardService.copiedTexts[0]).toContain('*Resumen de Emma — Últimos 7 días');
    expect(clipboardService.copiedTexts[0]).toContain('Total: 1 (Pis: 1 · Caca: 0)');

    clipboardService.shouldFail = true;
    const failed = await summariesService.copyCurrentSummary();
    expect(failed).toBe(false);
    expect(summariesService.copyState()).toBe('error');
  });
});
