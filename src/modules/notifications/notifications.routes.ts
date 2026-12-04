import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticate } from '../../middleware/authenticate';
import { validateRequest } from '../../middleware/validateRequest';
import { notificationsController } from './notifications.controller';
import { listNotificationsSchema, notificationIdParamSchema } from './notifications.validation';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get(
  '/',
  validateRequest(listNotificationsSchema),
  asyncHandler(notificationsController.listMine),
);

notificationsRouter.patch(
  '/read-all',
  asyncHandler(notificationsController.markAllRead),
);

notificationsRouter.patch(
  '/:id/read',
  validateRequest(notificationIdParamSchema),
  asyncHandler(notificationsController.markRead),
);
