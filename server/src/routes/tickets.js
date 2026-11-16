import { Router } from 'express';
import * as ticketsController from '../controllers/ticketsController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.js';
import {
  assignBodySchema,
  listTicketsQuery,
  mergeBodySchema,
  rejectBodySchema,
} from '../validators/tickets.js';

// SDLC §15 "Tickets" (staff), §7 permission matrix. Login, then role, then input.
// Technician scoping (own assigned tickets only) is checked in the services.
const adminOnly = [asyncHandler(requireAuth), requireRole('ADMIN')];
const staff = [asyncHandler(requireAuth), requireRole('ADMIN', 'TECHNICIAN')];
const idParam = validate(idParamsSchema, 'params');

const router = Router();

router.get('/', staff, validate(listTicketsQuery, 'query'), asyncHandler(ticketsController.list));
router.get('/:id', staff, idParam, asyncHandler(ticketsController.get));
router.post(
  '/:id/assign',
  adminOnly,
  idParam,
  validate(assignBodySchema),
  asyncHandler(ticketsController.assign),
);
router.post(
  '/:id/reject',
  adminOnly,
  idParam,
  validate(rejectBodySchema),
  asyncHandler(ticketsController.reject),
);
router.post(
  '/:id/merge',
  adminOnly,
  idParam,
  validate(mergeBodySchema),
  asyncHandler(ticketsController.merge),
);

export default router;
