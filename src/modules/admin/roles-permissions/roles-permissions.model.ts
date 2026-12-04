import { prisma } from '../../../config/database';

export const RolesPermissionsPrismaModels = {
  role: prisma.role,
  permission: prisma.permission,
  rolePermission: prisma.rolePermission,
  adminAuditLog: prisma.adminAuditLog,
} as const;
