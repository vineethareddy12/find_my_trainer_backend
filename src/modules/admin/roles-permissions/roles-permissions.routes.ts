import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { ROLES_PERMISSIONS_CONSTANTS } from './roles-permissions.constants';
import { rolesPermissionsController } from './roles-permissions.controller';
import {
  createPermissionSchema,
  listPermissionsQuerySchema,
  updateRolePermissionsSchema,
} from './roles-permissions.validation';

export const rolesPermissionsRouter = Router();

rolesPermissionsRouter.use(authorizePermissions(ROLES_PERMISSIONS_CONSTANTS.PERMISSION_REQUIRED));

/**
 * @openapi
 * /admin/roles:
 *   get:
 *     tags: ["3. Admin - Roles & Permissions (ADMIN Only)"]
 *     summary: "[ADMIN Only] List all roles (ADMIN, TRAINER, APPLICANT) and assigned permissions"
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Roles and granted permissions }
 *       403: { description: Missing admin.settings.manage permission }
 */
rolesPermissionsRouter.get('/roles', asyncHandler(rolesPermissionsController.listRoles));

/**
 * @openapi
 * /admin/roles/{roleId}/permissions:
 *   put:
 *     tags: ["3. Admin - Roles & Permissions (ADMIN Only)"]
 *     summary: "[ADMIN Only] Assign or replace permissions for TRAINER, APPLICANT, or ADMIN role"
 *     description: Updates roles.permissions in PostgreSQL validated against the permissions master table. Accepts Permission UUIDs or permission code strings.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: roleId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [permissionIds]
 *             properties:
 *               permissionIds:
 *                 type: array
 *                 items: { type: string }
 *                 example: ["trainer.dashboard.view", "trainer.profile.view", "trainer.profile.update", "trainer.skills.manage"]
 *     responses:
 *       200: { description: Updated roles list }
 *       404: { description: Role not found }
 */
rolesPermissionsRouter.put(
  '/roles/:roleId/permissions',
  validateRequest(updateRolePermissionsSchema),
  asyncHandler(rolesPermissionsController.updateRolePermissions),
);

/**
 * @openapi
 * /admin/permissions:
 *   get:
 *     tags: ["3. Admin - Roles & Permissions (ADMIN Only)"]
 *     summary: "[ADMIN Only] List master permissions from PostgreSQL permissions table"
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: module
 *         schema: { type: string, enum: [admin, trainer, applicant] }
 *     responses:
 *       200: { description: List of permissions }
 */
rolesPermissionsRouter.get(
  '/permissions',
  validateRequest(listPermissionsQuerySchema),
  asyncHandler(rolesPermissionsController.listPermissions),
);

/**
 * @openapi
 * /admin/permissions:
 *   post:
 *     tags: ["3. Admin - Roles & Permissions (ADMIN Only)"]
 *     summary: "[ADMIN Only] Create a new custom permission in permissions table"
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, module]
 *             properties:
 *               code: { type: string, example: "trainer.reports.export" }
 *               module: { type: string, example: "trainer" }
 *               description: { type: string, example: "Allow trainer to export session summaries" }
 *     responses:
 *       201: { description: Permission created }
 *       409: { description: Permission code already exists }
 */
rolesPermissionsRouter.post(
  '/permissions',
  validateRequest(createPermissionSchema),
  asyncHandler(rolesPermissionsController.createPermission),
);
