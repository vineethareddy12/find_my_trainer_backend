import { prisma } from '../../config/database';

export const NotificationsPrismaModels = {
  notification: prisma.notification,
  user: prisma.user,
};
