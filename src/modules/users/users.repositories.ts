import { prisma } from '../../config/database';
import { UsersPrismaModels } from './users.model';
import { UserSummary } from './users.types';

export const usersRepository = {
  async findById(userId: string): Promise<UserSummary | null> {
    const user = await UsersPrismaModels.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      roles: user.userRoles.map((ur) => ur.role.code),
    };
  },

  async findCredentialsById(userId: string) {
    return UsersPrismaModels.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
  },

  async updateBasicDetails(userId: string, data: { fullName?: string; phone?: string | null }) {
    const user = await UsersPrismaModels.user.update({
      where: { id: userId },
      data,
      include: { userRoles: { include: { role: true } } },
    });
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      roles: user.userRoles.map((ur) => ur.role.code),
    };
  },

  async updatePasswordHash(userId: string, passwordHash: string) {
    return prisma.$transaction([
      UsersPrismaModels.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      UsersPrismaModels.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },
};
