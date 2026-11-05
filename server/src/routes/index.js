import { Router } from 'express';
import * as healthController from '../controllers/healthController.js';
import { asyncHandler } from '../lib/asyncHandler.js';

const router = Router();

router.get('/health', asyncHandler(healthController.check));

export default router;
