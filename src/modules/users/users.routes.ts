import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticate } from '../../middleware/authenticate';
import { validateRequest } from '../../middleware/validateRequest';
import { usersController } from './users.controllers';
import { changePasswordSchema, updateMyAccountSchema } from './users.validations';

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.get('/me', asyncHandler(usersController.getMe));
usersRouter.patch('/me', validateRequest(updateMyAccountSchema), asyncHandler(usersController.updateMe));
usersRouter.post(
  '/me/change-password',
  validateRequest(changePasswordSchema),
  asyncHandler(usersController.changePassword),
);
