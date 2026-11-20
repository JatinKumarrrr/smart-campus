import { z } from 'zod';
import { istDayStart, MAX_RANGE_DAYS, rangeDays, TREND_WEEKS } from '../services/kpiService.js';
import { idSchema } from './common.js';

// GET /api/analytics/at-risk?limit= : whole number 1–50, default 10 (decision 0019).
export const AT_RISK_LIMIT = { default: 10, max: 50 };

export const atRiskQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(AT_RISK_LIMIT.max).default(AT_RISK_LIMIT.default),
});

// ---- Dashboard (P4-T1, decision 0022) ----
// from / to: IST calendar dates 'YYYY-MM-DD', both or neither, from ≤ to, at most 366 days
// (both days included). Neither → the last 30 days, chosen by the service.
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-11-20.')
  .refine((text) => istDayStart(text) !== null, 'Not a real date.');

const rangeShape = { from: dateSchema.optional(), to: dateSchema.optional() };

function checkRange({ from, to }, ctx) {
  if ((from === undefined) !== (to === undefined)) {
    const missing = from === undefined ? 'from' : 'to';
    ctx.addIssue({
      code: 'custom',
      path: [missing],
      message: 'Send both from and to, or neither.',
    });
    return;
  }
  if (from === undefined) return;
  if (from > to) {
    ctx.addIssue({ code: 'custom', path: ['to'], message: 'Must be on or after from.' });
  } else if (rangeDays(from, to) > MAX_RANGE_DAYS) {
    ctx.addIssue({
      code: 'custom',
      path: ['to'],
      message: `The range can be at most ${MAX_RANGE_DAYS} days.`,
    });
  }
}

export const overviewQuerySchema = z.object(rangeShape).superRefine(checkRange);

export const heatmapQuerySchema = z
  .object({ blockId: idSchema, ...rangeShape })
  .superRefine(checkRange);

// weeks: whole number 1–52, default 12.
export const trendQuerySchema = z.object({
  weeks: z.coerce.number().int().min(1).max(TREND_WEEKS.max).default(TREND_WEEKS.default),
});
