import { z } from 'zod';

export const listPermissionsQuerySchema = z.object({
  query: z.object({
    module: z.string().trim().optional(),
  }),
});

export const updateRolePermissionsSchema = z.object({
  params: z.object({
    roleId: z.string().uuid('Invalid role ID'),
  }),
  body: z.object({
    permissionIds: z.array(z.string().uuid()).min(1, 'At least one permission ID is required'),
  }),
});
