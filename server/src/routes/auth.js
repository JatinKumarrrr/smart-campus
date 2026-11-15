import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { loginLimiter } from '../middleware/rateLimits.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validators/auth.js';

const router = Router();

router.post('/login', loginLimiter, validate(loginSchema), asyncHandler(authController.login));
router.post('/logout', asyncHandler(authController.logout));
router.get('/me', asyncHandler(requireAuth), asyncHandler(authController.me));

export default router;
