import { z } from 'zod';

export const createDemoVideoSchema = z.object({
  body: z.object({
    trainerSkillId: z.string().uuid('Valid trainer skill is required'),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(1500).optional().nullable(),
    videoUrl: z.string().trim().url('Valid video URL is required'),
    storageKey: z.string().trim().optional().nullable(),
    durationSeconds: z.coerce.number().int().min(1).max(7200).optional().nullable(),
  }),
});

export const updateDemoVideoSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(1500).optional().nullable(),
    videoUrl: z.string().trim().url().optional(),
    storageKey: z.string().trim().optional().nullable(),
    durationSeconds: z.coerce.number().int().min(1).max(7200).optional().nullable(),
  }),
});

export const demoIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});
