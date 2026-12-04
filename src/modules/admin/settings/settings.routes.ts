import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { ADMIN_SETTINGS_CONSTANTS } from './settings.constants';
import { adminSettingsController } from './settings.controller';
import {
  listAdminUsersSchema,
  updateUserStatusSchema,
  upsertPlatformSettingSchema,
} from './settings.validation';

export const adminSettingsRouter = Router();

adminSettingsRouter.use(authorizePermissions(ADMIN_SETTINGS_CONSTANTS.PERMISSION_MANAGE));

adminSettingsRouter.get(
  '/users',
  validateRequest(listAdminUsersSchema),
  asyncHandler(adminSettingsController.listUsers),
);

adminSettingsRouter.patch(
  '/users/:userId/status',
  validateRequest(updateUserStatusSchema),
  asyncHandler(adminSettingsController.updateUserStatus),
);

adminSettingsRouter.get('/settings', asyncHandler(adminSettingsController.listSettings));

adminSettingsRouter.put(
  '/settings/:key',
  validateRequest(upsertPlatformSettingSchema),
  asyncHandler(adminSettingsController.upsertSetting),
);
