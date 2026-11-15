import { Router } from 'express';
import * as qrController from '../controllers/qrController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.js';

// SDLC §15: the QR endpoints are part of "Admin master data", so Admin only.
// Login is checked first, then the role, then the id.
const adminOnly = [asyncHandler(requireAuth), requireRole('ADMIN')];
const idParam = validate(idParamsSchema, 'params');

const router = Router();

router.get('/rooms/:id/qr', adminOnly, idParam, asyncHandler(qrController.roomQr));
router.get('/assets/:id/qr', adminOnly, idParam, asyncHandler(qrController.assetQr));
router.get('/blocks/:id/qr-sheet', adminOnly, idParam, asyncHandler(qrController.blockQrSheet));

export default router;
