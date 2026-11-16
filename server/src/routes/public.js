import { Router } from 'express';
import * as publicController from '../controllers/publicController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { reportsLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import {
  duplicateCheckQuerySchema,
  qrTokenParamsSchema,
  reportBodySchema,
  searchQuerySchema,
} from '../validators/public.js';

// SDLC §15 "Public (no login)": no auth. Tracking and feedback come in P2-T4.
const router = Router();
const tokenParam = validate(qrTokenParamsSchema, 'params');

router.get('/rooms/:qrToken', tokenParam, asyncHandler(publicController.room));
router.get('/assets/:qrToken', tokenParam, asyncHandler(publicController.asset));
router.get('/search', validate(searchQuerySchema, 'query'), asyncHandler(publicController.search));
router.get(
  '/duplicate-check',
  validate(duplicateCheckQuerySchema, 'query'),
  asyncHandler(publicController.duplicateCheck),
);

// The rate limiter runs first, so invalid and spam requests also count.
router.post(
  '/reports',
  reportsLimiter,
  validate(reportBodySchema),
  asyncHandler(publicController.submitReport),
);

export default router;
