import { Prisma } from '@prisma/client';
import { AdminUserDto, PlatformSettingDto } from './settings.dto';

type UserWithRoles = Prisma.UserGetPayload<{
  include: { userRoles: { include: { role: true } } };
}>;

export function toAdminUserDto(user: UserWithRoles): AdminUserDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    status: user.status,
    roles: user.userRoles.map((ur) => ur.role.code),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toPlatformSettingDto(setting: {
  id: string;
  key: string;
  value: unknown;
  description: string | null;
  updatedAt: Date;
}): PlatformSettingDto {
  return {
    id: setting.id,
    key: setting.key,
    value: setting.value,
    description: setting.description,
    updatedAt: setting.updatedAt.toISOString(),
  };
}
