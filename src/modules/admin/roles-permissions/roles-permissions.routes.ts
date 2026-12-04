import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { ROLES_PERMISSIONS_CONSTANTS } from './roles-permissions.constants';
import { rolesPermissionsController } from './roles-permissions.controller';
import {
  listPermissionsQuerySchema,
  updateRolePermissionsSchema,
} from './roles-permissions.validation';

export const rolesPermissionsRouter = Router();

rolesPermissionsRouter.use(authorizePermissions(ROLES_PERMISSIONS_CONSTANTS.PERMISSION_REQUIRED));

rolesPermissionsRouter.get('/roles', asyncHandler(rolesPermissionsController.listRoles));
rolesPermissionsRouter.put(
  '/roles/:roleId/permissions',
  validateRequest(updateRolePermissionsSchema),
  asyncHandler(rolesPermissionsController.updateRolePermissions),
);
rolesPermissionsRouter.get(
  '/permissions',
  validateRequest(listPermissionsQuerySchema),
  asyncHandler(rolesPermissionsController.listPermissions),
);
