import { Router } from 'express';
import * as healthController from '../controllers/healthController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import analyticsRouter from './analytics.js';
import authRouter from './auth.js';
import masterDataRouter from './masterData.js';
import publicRouter from './public.js';
import qrRouter from './qr.js';
import ticketsRouter from './tickets.js';

const router = Router();

router.get('/health', asyncHandler(healthController.check));
router.use('/auth', authRouter);
router.use('/public', publicRouter);
router.use('/tickets', ticketsRouter);
router.use('/analytics', analyticsRouter);
router.use(masterDataRouter);
router.use(qrRouter);

export default router;
