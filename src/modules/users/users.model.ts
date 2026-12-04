import { prisma } from '../../config/database';

export const UsersPrismaModels = {
  user: prisma.user,
  session: prisma.session,
} as const;
