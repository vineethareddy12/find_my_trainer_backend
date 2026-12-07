import { ApplicantType } from '@prisma/client';
import { z } from 'zod';

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100)
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  body: z
    .object({
      email: z.string().trim().email('Valid email address is required').max(160),
      password: strongPassword,
      fullName: z.string().trim().min(2, 'Full name is required').max(120),
      phone: z.string().trim().min(7).max(24).optional(),
      role: z.enum(['TRAINER', 'APPLICANT'], {
        errorMap: () => ({ message: 'Public registration only supports TRAINER or APPLICANT roles' }),
      }),
      city: z.string().trim().max(100).optional(),
      primaryExpertise: z.string().trim().max(150).optional(),
      applicantType: z.nativeEnum(ApplicantType, {
        errorMap: () => ({ message: 'Applicant type must be INDIVIDUAL or CORPORATE' }),
      }).optional(),
    })
    .superRefine((val, ctx) => {
      if (val.role === 'APPLICANT' && !val.applicantType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['applicantType'],
          message: 'applicantType (INDIVIDUAL or CORPORATE) is required when registering as APPLICANT',
        });
      }
    }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().min(10, 'Verification token is required'),
  }),
});

export const resendVerificationSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required'),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required'),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(10, 'Reset token is required'),
    newPassword: strongPassword,
  }),
});
