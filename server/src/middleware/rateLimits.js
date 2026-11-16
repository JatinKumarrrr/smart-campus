import { MemoryStore, rateLimit } from 'express-rate-limit';
import { RATE_LIMITS } from '../config/rules.js';
import { AppError } from '../lib/errors.js';

// Exported so tests can empty it between tests.
export const loginStore = new MemoryStore();

export const loginLimiter = rateLimit({
  windowMs: RATE_LIMITS.login.windowMs,
  limit: RATE_LIMITS.login.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: loginStore,
  handler: (req, res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many login attempts. Please try again later.')),
});

// POST /api/public/reports: RATE_LIMITS.reports per IP (SDLC §15). Every request counts,
// valid or not, so spam that fails validation still uses up the allowance.
export const reportsStore = new MemoryStore();

export const reportsLimiter = rateLimit({
  windowMs: RATE_LIMITS.reports.windowMs,
  limit: RATE_LIMITS.reports.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: reportsStore,
  handler: (req, res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many reports. Please try again later.')),
});
