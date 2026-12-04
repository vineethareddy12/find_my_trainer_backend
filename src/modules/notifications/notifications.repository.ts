import { NotificationType, Prisma, RoleCode, UserStatus } from '@prisma/client';
import { NotificationsPrismaModels } from './notifications.model';
import { ListNotificationsFilter } from './notifications.types';

export const notificationsRepository = {
  async create(data: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
    metadata?: Prisma.InputJsonValue;
  }) {
    return NotificationsPrismaModels.notification.create({
      data,
    });
  },

  async findActiveAdminUsers() {
    return NotificationsPrismaModels.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        userRoles: {
          some: { role: { code: RoleCode.ADMIN } },
        },
      },
      select: { id: true, email: true, fullName: true },
    });
  },

  async findUserById(userId: string) {
    return NotificationsPrismaModels.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, fullName: true },
    });
  },

  async findManyByUser(filter: ListNotificationsFilter) {
    const where: Prisma.NotificationWhereInput = {
      userId: filter.userId,
      ...(filter.unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      NotificationsPrismaModels.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      NotificationsPrismaModels.notification.count({ where }),
      NotificationsPrismaModels.notification.count({
        where: { userId: filter.userId, isRead: false },
      }),
    ]);

    return { items, total, unreadCount };
  },

  async findOwned(id: string, userId: string) {
    return NotificationsPrismaModels.notification.findFirst({
      where: { id, userId },
    });
  },

  async markAsRead(id: string) {
    return NotificationsPrismaModels.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  },

  async markAllAsRead(userId: string) {
    return NotificationsPrismaModels.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  },
};
