import { z } from 'zod';

// GET /api/analytics/at-risk?limit= : whole number 1–50, default 10 (decision 0019).
export const AT_RISK_LIMIT = { default: 10, max: 50 };

export const atRiskQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(AT_RISK_LIMIT.max).default(AT_RISK_LIMIT.default),
});
