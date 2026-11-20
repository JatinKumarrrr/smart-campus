import { describe, expect, test } from '@jest/globals';
import { Prisma } from '@prisma/client';
import { CAVEAT, repairVsReplace } from '../../src/services/costService.js';

// Expected values written by hand from SDLC §14.6: ≥ 50% → Review, ≥ 30% → Watch, else no flag;
// no replacementCost → "Add a replacement estimate to enable this check".
const log = (partsCost, labourCost) => ({ partsCost, labourCost });

describe('costService.repairVsReplace: thresholds (SDLC §14.6)', () => {
  test.each([
    ['exactly 50% → Review', [log(3000, 2000)], 10000, 'REVIEW', 'Review for replacement'],
    ['over 50% → Review', [log(9000, 2000)], 10000, 'REVIEW', 'Review for replacement'],
    ['49.99% → Watch', [log(4999, 0)], 10000, 'WATCH', 'Watch'],
    ['exactly 30% → Watch', [log(2000, 1000)], 10000, 'WATCH', 'Watch'],
    ['29.99% → no flag', [log(2999, 0)], 10000, 'NONE', 'No repair-vs-replace flag'],
    ['no logs → no flag', [], 10000, 'NONE', 'No repair-vs-replace flag'],
  ])('%s', (_name, logs, replacementCost, flag, message) => {
    const result = repairVsReplace({ logs, replacementCost });
    expect(result.flag).toBe(flag);
    expect(result.message).toBe(message);
  });

  test('ratio and reason text', () => {
    const result = repairVsReplace({ logs: [log(3000, 2600)], replacementCost: 10000 });
    expect(result.lifetimeCost).toBe(5600);
    expect(result.replacementCost).toBe(10000);
    expect(result.ratio).toBe(0.56);
    expect(result.reasons).toEqual([
      'Lifetime repair cost ₹5,600.00 is 56% of the replacement estimate ₹10,000.00',
    ]);
  });

  test.each([
    ['NULL', null],
    ['missing', undefined],
    ['zero', 0],
  ])('replacementCost %s → "Add a replacement estimate to enable this check"', (_name, value) => {
    const result = repairVsReplace({ logs: [log(500, 200)], replacementCost: value });
    expect(result.flag).toBe('NO_ESTIMATE');
    expect(result.message).toBe('Add a replacement estimate to enable this check');
    expect(result.ratio).toBeNull();
    expect(result.lifetimeCost).toBe(700);
    expect(result.reasons).toEqual(['Lifetime repair cost ₹700.00']);
  });
});

describe('costService.repairVsReplace: NULL costs skipped and counted', () => {
  test('NULLs are skipped in the total; a log lacks cost data only when both are NULL', () => {
    const result = repairVsReplace({
      logs: [
        log(1000, 500), // 1500
        log(null, 300), // 300, has cost data
        log(200, null), // 200, has cost data
        log(null, null), // missing
        log(null, undefined), // missing
      ],
      replacementCost: 10000,
    });
    expect(result.lifetimeCost).toBe(2000);
    expect(result.logCount).toBe(5);
    expect(result.logsMissingCost).toBe(2);
    expect(result.flag).toBe('NONE');
    expect(result.reasons).toContain('2 of 5 logs have no cost data');
  });

  test('all logs without cost: total 0, every log counted', () => {
    const result = repairVsReplace({ logs: [log(null, null)], replacementCost: 10000 });
    expect(result.lifetimeCost).toBe(0);
    expect(result.logsMissingCost).toBe(1);
    expect(result.reasons).toContain('1 of 1 log has no cost data');
  });

  test('no missing-cost reason when every log has a cost', () => {
    const result = repairVsReplace({ logs: [log(10, 0)], replacementCost: 10000 });
    expect(result.logsMissingCost).toBe(0);
    expect(result.reasons).toHaveLength(1);
  });
});

describe('costService.repairVsReplace: amounts', () => {
  test('accepts Prisma Decimal values, as the loader returns them', () => {
    const result = repairVsReplace({
      logs: [log(new Prisma.Decimal('1250.50'), new Prisma.Decimal('749.50'))],
      replacementCost: new Prisma.Decimal('4000.00'),
    });
    expect(result.lifetimeCost).toBe(2000);
    expect(result.ratio).toBe(0.5);
    expect(result.flag).toBe('REVIEW');
  });

  test('decimal sums are exact (0.10 + 0.20 = 0.30, 30% of 1.00 → Watch)', () => {
    const result = repairVsReplace({ logs: [log(0.1, 0.2)], replacementCost: 1 });
    expect(result.lifetimeCost).toBe(0.3);
    expect(result.ratio).toBe(0.3);
    expect(result.flag).toBe('WATCH');
  });

  test('an invalid amount throws', () => {
    expect(() => repairVsReplace({ logs: [log('abc', 0)], replacementCost: 100 })).toThrow(
      /not a valid amount/,
    );
  });

  test('the caveat is always returned', () => {
    expect(CAVEAT).toBe(
      'Energy use, downtime, warranty and remaining life also matter. ' +
        'This is a prompt for human review, not a decision.',
    );
    expect(repairVsReplace({ logs: [], replacementCost: null }).caveat).toBe(CAVEAT);
    expect(repairVsReplace({ logs: [log(9, 9)], replacementCost: 10 }).caveat).toBe(CAVEAT);
  });
});
