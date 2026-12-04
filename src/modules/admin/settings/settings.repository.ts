import { Prisma, UserStatus } from '@prisma/client';
import { prisma } from '../../../config/database';
import { AdminSettingsPrismaModels } from './settings.model';
import { AdminUserListFilter } from './settings.types';

export const adminSettingsRepository = {
  async findUsers(filter: AdminUserListFilter) {
    const where: Prisma.UserWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.role ? { userRoles: { some: { role: { code: filter.role } } } } : {}),
      ...(filter.search
        ? {
            OR: [
              { fullName: { contains: filter.search, mode: 'insensitive' } },
              { email: { contains: filter.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      AdminSettingsPrismaModels.user.findMany({
        where,
        include: { userRoles: { include: { role: true } } },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
        orderBy: { createdAt: 'desc' },
      }),
      AdminSettingsPrismaModels.user.count({ where }),
    ]);

    return { items, total };
  },

  async findUserById(userId: string) {
    return AdminSettingsPrismaModels.user.findUnique({ where: { id: userId } });
  },

  async updateUserStatus(userId: string, status: UserStatus, adminUserId: string, ipAddress?: string) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { status },
        include: { userRoles: { include: { role: true } } },
      });

      if (status !== UserStatus.ACTIVE) {
        await tx.session.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: `USER_STATUS_${status}`,
          targetEntity: 'User',
          targetId: userId,
          metadata: { status },
          ipAddress,
        },
      });

      return updated;
    });
  },

  async listPlatformSettings() {
    return AdminSettingsPrismaModels.platformSetting.findMany({ orderBy: { key: 'asc' } });
  },

  async upsertPlatformSetting(
    key: string,
    value: Prisma.InputJsonValue,
    description: string | undefined,
    adminUserId: string,
    ipAddress?: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const setting = await tx.platformSetting.upsert({
        where: { key },
        update: { value, ...(description !== undefined ? { description } : {}) },
        create: { key, value, description },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'PLATFORM_SETTING_UPDATED',
          targetEntity: 'PlatformSetting',
          targetId: setting.id,
          metadata: { key, value },
          ipAddress,
        },
      });

      return setting;
    });
  },
};
