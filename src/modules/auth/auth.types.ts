import { ApplicantType } from '@prisma/client';

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role: 'TRAINER' | 'APPLICANT';
  city?: string;
  primaryExpertise?: string;
  applicantType?: ApplicantType;
  organizationName?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface RefreshSessionPayload {
  rawRefreshToken?: string;
  userAgent?: string;
  ipAddress?: string;
}
