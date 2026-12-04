import { z } from 'zod';

export const updateTrainerProfileSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().max(24).optional().nullable(),
    headline: z.string().trim().min(3).max(160).optional().nullable(),
    bio: z.string().trim().max(3000).optional().nullable(),
    primaryExpertise: z.string().trim().max(150).optional().nullable(),
    totalExperienceYears: z.coerce.number().min(0).max(60).optional(),
    photoUrl: z.string().trim().url().optional().nullable().or(z.literal('')),
    city: z.string().trim().max(100).optional().nullable(),
    state: z.string().trim().max(100).optional().nullable(),
    country: z.string().trim().max(100).optional().nullable(),
    languages: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  }),
});

export const addTrainerDocumentSchema = z.object({
  body: z.object({
    documentType: z.string().trim().min(2).max(60),
    fileName: z.string().trim().min(1).max(200),
    fileUrl: z.string().trim().url(),
    storageKey: z.string().trim().optional(),
  }),
});

export const documentIdParamSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});
