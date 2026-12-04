import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { ADMIN_AUDIT_LOGS_CONSTANTS } from './audit-logs.constants';
import { adminAuditLogsController } from './audit-logs.controller';
import { listAuditLogsSchema } from './audit-logs.validation';

export const adminAuditLogsRouter = Router();

adminAuditLogsRouter.get(
  '/audit-logs',
  authorizePermissions(ADMIN_AUDIT_LOGS_CONSTANTS.PERMISSION_VIEW),
  validateRequest(listAuditLogsSchema),
  asyncHandler(adminAuditLogsController.list),
);
