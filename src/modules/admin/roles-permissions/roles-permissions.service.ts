import { NotFoundError } from '../../../common/errors';
import { PermissionDto, RoleDto } from './roles-permissions.dto';
import { toPermissionDto, toRoleDto } from './roles-permissions.mapper';
import { rolesPermissionsRepository } from './roles-permissions.repository';

export const rolesPermissionsService = {
  async listRoles(): Promise<RoleDto[]> {
    const roles = await rolesPermissionsRepository.findAllRolesWithPermissions();
    return roles.map(toRoleDto);
  },

  async listPermissions(moduleFilter?: string): Promise<PermissionDto[]> {
    const perms = await rolesPermissionsRepository.findAllPermissions(moduleFilter);
    return perms.map(toPermissionDto);
  },

  async updateRolePermissions(
    roleId: string,
    permissionIds: string[],
    actorAdminId: string,
  ): Promise<RoleDto[]> {
    const role = await rolesPermissionsRepository.findRoleById(roleId);
    if (!role) throw new NotFoundError('Role not found');
    await rolesPermissionsRepository.replaceRolePermissions(roleId, permissionIds, actorAdminId);
    return this.listRoles();
  },
};
