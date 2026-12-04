import { RoleCode, UserStatus } from '@prisma/client';

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  roles: RoleCode[];
}
