import { ApplicantType, RoleCode, UserStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { extractAuthUserModel } from './auth.mapper';
import { AuthPrismaModels, AuthUserModel, userWithRbacInclude } from './auth.model';

export const authRepository = {
  async findUserByEmail(email: string) {
    return AuthPrismaModels.user.findUnique({
      where: { email: email.toLowerCase() },
      include: userWithRbacInclude,
    });
  },

  async findUserWithRolesById(userId: string): Promise<AuthUserModel | null> {
    const user = await AuthPrismaModels.user.findUnique({
      where: { id: userId },
      include: userWithRbacInclude,
    });
    return user ? extractAuthUserModel(user) : null;
  },

  async createUserWithRoleAndProfile(params: {
    email: string;
    passwordHash: string;
    fullName: string;
    phone?: string;
    roleCode: RoleCode;
    city?: string;
    primaryExpertise?: string;
    applicantType?: ApplicantType;
    organizationName?: string;
    verificationTokenHash: string;
    verificationExpiresAt: Date;
  }): Promise<AuthUserModel> {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({ where: { code: params.roleCode } });

      const user = await tx.user.create({
        data: {
          email: params.email.toLowerCase(),
          passwordHash: params.passwordHash,
          fullName: params.fullName,
          phone: params.phone,
          status: UserStatus.PENDING_VERIFICATION,
          userRoles: { create: { roleId: role.id } },
          emailVerificationTokens: {
            create: {
              tokenHash: params.verificationTokenHash,
              expiresAt: params.verificationExpiresAt,
            },
          },
          ...(params.roleCode === RoleCode.TRAINER
            ? {
                trainerProfile: {
                  create: {
                    city: params.city,
                    primaryExpertise: params.primaryExpertise,
                  },
                },
              }
            : {}),
          ...(params.roleCode === RoleCode.APPLICANT
            ? {
                applicantProfile: {
                  create: {
                    applicantType: params.applicantType ?? ApplicantType.STUDENT,
                    city: params.city,
                    organizationName: params.organizationName,
                  },
                },
              }
            : {}),
        },
        include: userWithRbacInclude,
      });

      return extractAuthUserModel(user);
    });
  },

  async createEmailVerificationToken(userId: string, tokenHash: string, expiresAt: Date) {
    return AuthPrismaModels.emailVerificationToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  async findEmailVerificationToken(tokenHash: string) {
    return AuthPrismaModels.emailVerificationToken.findUnique({ where: { tokenHash } });
  },

  async markEmailVerified(tokenId: string, userId: string) {
    return prisma.$transaction([
      AuthPrismaModels.emailVerificationToken.update({
        where: { id: tokenId },
        data: { usedAt: new Date() },
      }),
      AuthPrismaModels.user.update({
        where: { id: userId },
        data: { status: UserStatus.ACTIVE, emailVerifiedAt: new Date() },
      }),
    ]);
  },

  async createSession(params: {
    userId: string;
    refreshTokenHash: string;
    tokenFamily: string;
    expiresAt: Date;
    userAgent?: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction([
      AuthPrismaModels.user.update({
        where: { id: params.userId },
        data: { lastLoginAt: new Date() },
      }),
      AuthPrismaModels.session.create({
        data: {
          userId: params.userId,
          refreshTokenHash: params.refreshTokenHash,
          tokenFamily: params.tokenFamily,
          expiresAt: params.expiresAt,
          userAgent: params.userAgent,
          ipAddress: params.ipAddress,
        },
      }),
    ]);
  },

  async findSessionByTokenHash(refreshTokenHash: string) {
    return AuthPrismaModels.session.findUnique({ where: { refreshTokenHash } });
  },

  async revokeSessionById(sessionId: string) {
    return AuthPrismaModels.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  },

  async revokeTokenFamily(tokenFamily: string) {
    return AuthPrismaModels.session.updateMany({
      where: { tokenFamily, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeAllUserSessions(userId: string) {
    return AuthPrismaModels.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async rotateSession(params: {
    oldSessionId: string;
    userId: string;
    newRefreshTokenHash: string;
    tokenFamily: string;
    expiresAt: Date;
    userAgent?: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: params.oldSessionId },
        data: { revokedAt: new Date() },
      });
      return tx.session.create({
        data: {
          userId: params.userId,
          refreshTokenHash: params.newRefreshTokenHash,
          tokenFamily: params.tokenFamily,
          expiresAt: params.expiresAt,
          userAgent: params.userAgent,
          ipAddress: params.ipAddress,
        },
      });
    });
  },

  async createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date) {
    return AuthPrismaModels.passwordResetToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  async findPasswordResetToken(tokenHash: string) {
    return AuthPrismaModels.passwordResetToken.findUnique({ where: { tokenHash } });
  },

  async completePasswordReset(tokenId: string, userId: string, newPasswordHash: string) {
    return prisma.$transaction([
      AuthPrismaModels.passwordResetToken.update({
        where: { id: tokenId },
        data: { usedAt: new Date() },
      }),
      AuthPrismaModels.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      }),
      AuthPrismaModels.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },
};
