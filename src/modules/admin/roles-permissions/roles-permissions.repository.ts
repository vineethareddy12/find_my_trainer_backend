import { prisma } from '../../../config/database';
import { RolesPermissionsPrismaModels } from './roles-permissions.model';
import { PermissionRecord, RoleWithPermissionsRecord } from './roles-permissions.types';

export const rolesPermissionsRepository = {
  async findAllRolesWithPermissions(): Promise<RoleWithPermissionsRecord[]> {
    const roles = await RolesPermissionsPrismaModels.role.findMany({
      include: {
        rolePermissions: { include: { permission: true } },
      },
      orderBy: { code: 'asc' },
    });

    return roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: r.rolePermissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        module: rp.permission.module,
        description: rp.permission.description,
      })),
    }));
  },

  async findAllPermissions(moduleFilter?: string): Promise<PermissionRecord[]> {
    return RolesPermissionsPrismaModels.permission.findMany({
      where: moduleFilter ? { module: moduleFilter } : undefined,
      orderBy: [{ module: 'asc' }, { code: 'asc' }],
    });
  },

  async findRoleById(roleId: string) {
    return RolesPermissionsPrismaModels.role.findUnique({ where: { id: roleId } });
  },

  async replaceRolePermissions(roleId: string, permissionIds: string[], actorAdminId: string) {
    return prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });
      await tx.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
      });
      await tx.adminAuditLog.create({
        data: {
          adminUserId: actorAdminId,
          action: 'ROLE_PERMISSIONS_UPDATED',
          targetEntity: 'Role',
          targetId: roleId,
          metadata: { permissionIds },
        },
      });
    });
  },
};
