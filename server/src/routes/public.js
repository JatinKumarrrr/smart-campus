import { Router } from 'express';
import * as publicController from '../controllers/publicController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { feedbackLimiter, publicReadLimiter, reportsLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import {
  duplicateCheckQuerySchema,
  feedbackBodySchema,
  qrTokenParamsSchema,
  reportBodySchema,
  searchQuerySchema,
  trackingCodeParamsSchema,
} from '../validators/public.js';

// SDLC §15 "Public (no login)": no auth.
const router = Router();
const tokenParam = validate(qrTokenParamsSchema, 'params');
const codeParam = validate(trackingCodeParamsSchema, 'params');

router.get('/rooms/:qrToken', tokenParam, asyncHandler(publicController.room));
router.get('/assets/:qrToken', tokenParam, asyncHandler(publicController.asset));

// The rate limiters run first, so invalid and spam requests also count. search,
// duplicate-check and the tracking page share one light limit (decision 0024).
router.get(
  '/search',
  publicReadLimiter,
  validate(searchQuerySchema, 'query'),
  asyncHandler(publicController.search),
);
router.get(
  '/duplicate-check',
  publicReadLimiter,
  validate(duplicateCheckQuerySchema, 'query'),
  asyncHandler(publicController.duplicateCheck),
);

router.get(
  '/track/:trackingCode',
  publicReadLimiter,
  codeParam,
  asyncHandler(publicController.track),
);

router.post(
  '/track/:trackingCode/feedback',
  feedbackLimiter,
  codeParam,
  validate(feedbackBodySchema),
  asyncHandler(publicController.submitFeedback),
);
router.post(
  '/reports',
  reportsLimiter,
  validate(reportBodySchema),
  asyncHandler(publicController.submitReport),
);

export default router;
