import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import {
  atRiskQuerySchema,
  heatmapQuerySchema,
  overviewQuerySchema,
  trendQuerySchema,
} from '../validators/analytics.js';
import { idParamsSchema } from '../validators/common.js';

// SDLC §15 "Analytics (Admin; asset risk also Technician)", §7 permission matrix.
// Login, then role, then input.
const adminOnly = [asyncHandler(requireAuth), requireRole('ADMIN')];
const staff = [asyncHandler(requireAuth), requireRole('ADMIN', 'TECHNICIAN')];

const router = Router();

router.get(
  '/assets/:id/risk',
  staff,
  validate(idParamsSchema, 'params'),
  asyncHandler(analyticsController.assetRisk),
);
router.get(
  '/at-risk',
  adminOnly,
  validate(atRiskQuerySchema, 'query'),
  asyncHandler(analyticsController.atRisk),
);
router.get('/repeat-failures', adminOnly, asyncHandler(analyticsController.repeatFailures));

// Dashboard (P4-T1), Admin only.
router.get(
  '/overview',
  adminOnly,
  validate(overviewQuerySchema, 'query'),
  asyncHandler(analyticsController.overview),
);
router.get(
  '/trend',
  adminOnly,
  validate(trendQuerySchema, 'query'),
  asyncHandler(analyticsController.trend),
);
router.get(
  '/heatmap',
  adminOnly,
  validate(heatmapQuerySchema, 'query'),
  asyncHandler(analyticsController.heatmap),
);

export default router;
