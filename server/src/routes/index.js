import { Router } from 'express';
import * as healthController from '../controllers/healthController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import authRouter from './auth.js';

const router = Router();

router.get('/health', asyncHandler(healthController.check));
router.use('/auth', authRouter);

export default router;
