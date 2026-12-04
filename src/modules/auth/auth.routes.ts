import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticate } from '../../middleware/authenticate';
import { authRateLimiter } from '../../middleware/rateLimiter';
import { validateRequest } from '../../middleware/validateRequest';
import { authController } from './auth.controller';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.validation';

export const authRouter = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new Trainer or Applicant account
 *     responses:
 *       201:
 *         description: Registration created and verification sent
 */
authRouter.post('/register', authRateLimiter, validateRequest(registerSchema), asyncHandler(authController.register));
authRouter.post('/verify-email', validateRequest(verifyEmailSchema), asyncHandler(authController.verifyEmail));
authRouter.post('/resend-verification', authRateLimiter, validateRequest(resendVerificationSchema), asyncHandler(authController.resendVerification));

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login with email and password
 *     responses:
 *       200:
 *         description: Returns access token, user details, and HttpOnly refresh cookie
 */
authRouter.post('/login', authRateLimiter, validateRequest(loginSchema), asyncHandler(authController.login));
authRouter.post('/refresh', asyncHandler(authController.refresh));
authRouter.post('/logout', asyncHandler(authController.logout));
authRouter.post('/logout-all', authenticate, asyncHandler(authController.logoutAll));
authRouter.post('/forgot-password', authRateLimiter, validateRequest(forgotPasswordSchema), asyncHandler(authController.forgotPassword));
authRouter.post('/reset-password', authRateLimiter, validateRequest(resetPasswordSchema), asyncHandler(authController.resetPassword));

/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get currently authenticated user with roles and permissions
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user profile and permissions
 */
authRouter.get('/me', authenticate, asyncHandler(authController.me));
