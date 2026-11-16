import { Router } from 'express';
import * as publicController from '../controllers/publicController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { feedbackLimiter, reportsLimiter } from '../middleware/rateLimits.js';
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
router.get('/search', validate(searchQuerySchema, 'query'), asyncHandler(publicController.search));
router.get(
  '/duplicate-check',
  validate(duplicateCheckQuerySchema, 'query'),
  asyncHandler(publicController.duplicateCheck),
);

router.get('/track/:trackingCode', codeParam, asyncHandler(publicController.track));

// The rate limiters run first, so invalid and spam requests also count.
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
