import { AuthLoginResponseDto, AuthRegisterResponseDto, AuthUserDto } from './auth.dto';
import { AuthUserModel, PrismaUserWithRbac } from './auth.model';

export function extractAuthUserModel(user: PrismaUserWithRbac): AuthUserModel {
  const roles = user.userRoles.map((ur) => ur.role.code);
  const permSet = new Set<string>();
  for (const ur of user.userRoles) {
    for (const rp of ur.role.rolePermissions) {
      permSet.add(rp.permission.code);
    }
  }
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    roles,
    permissions: Array.from(permSet),
  };
}

export function toAuthUserDto(user: AuthUserModel): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    roles: user.roles,
    permissions: user.permissions,
  };
}

export function toRegisterResponseDto(user: AuthUserModel): AuthRegisterResponseDto {
  return {
    user: toAuthUserDto(user),
    verificationRequired: true,
  };
}

export function toLoginResponseDto(accessToken: string, user: AuthUserModel): AuthLoginResponseDto {
  return {
    accessToken,
    user: toAuthUserDto(user),
  };
}
