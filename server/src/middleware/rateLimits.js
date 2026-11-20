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

// POST /api/public/track/:trackingCode/feedback (decision 0013). The numbers live here, not in
// rules.js, because rules.js is locked. Every request counts, valid or not.
export const FEEDBACK_RATE_LIMIT = { windowMs: 15 * 60 * 1000, max: 10 };
export const feedbackStore = new MemoryStore();

export const feedbackLimiter = rateLimit({
  windowMs: FEEDBACK_RATE_LIMIT.windowMs,
  limit: FEEDBACK_RATE_LIMIT.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: feedbackStore,
  handler: (req, res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.')),
});

// Light limit on the public reads that could be scraped or used to guess tracking codes:
// GET /api/public/search, /duplicate-check and /track/:trackingCode share one counter per IP
// (decision 0024). The numbers live here, not in rules.js, because rules.js is locked.
// 60 a minute leaves room for debounced search-as-you-type and several phones behind one
// campus Wi-Fi address. Every request counts, valid or not.
export const PUBLIC_READ_RATE_LIMIT = { windowMs: 60 * 1000, max: 60 };
export const publicReadStore = new MemoryStore();

export const publicReadLimiter = rateLimit({
  windowMs: PUBLIC_READ_RATE_LIMIT.windowMs,
  limit: PUBLIC_READ_RATE_LIMIT.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: publicReadStore,
  handler: (req, res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.')),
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
