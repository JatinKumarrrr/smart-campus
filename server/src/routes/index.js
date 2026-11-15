import { Router } from 'express';
import * as healthController from '../controllers/healthController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import authRouter from './auth.js';
import masterDataRouter from './masterData.js';

const router = Router();

router.get('/health', asyncHandler(healthController.check));
router.use('/auth', authRouter);
router.use(masterDataRouter);

export default router;
