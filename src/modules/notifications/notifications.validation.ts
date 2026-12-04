import { z } from 'zod';
import {
  NOTIFICATIONS_DEFAULT_LIMIT,
  NOTIFICATIONS_DEFAULT_PAGE,
  NOTIFICATIONS_MAX_LIMIT,
} from './notifications.constants';

export const listNotificationsSchema = z.object({
  query: z.object({
    unreadOnly: z.preprocess((v) => v === 'true' || v === true, z.boolean().optional()),
    page: z.coerce.number().int().min(1).default(NOTIFICATIONS_DEFAULT_PAGE),
    limit: z.coerce.number().int().min(1).max(NOTIFICATIONS_MAX_LIMIT).default(NOTIFICATIONS_DEFAULT_LIMIT),
  }),
});

export const notificationIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid notification ID'),
  }),
});
