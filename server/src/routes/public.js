import { Router } from 'express';
import * as publicController from '../controllers/publicController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  duplicateCheckQuerySchema,
  qrTokenParamsSchema,
  searchQuerySchema,
} from '../validators/public.js';

// SDLC §15 "Public (no login)": read-only, no auth. Report submission and tracking come later.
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

export default router;
