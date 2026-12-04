import { ApprovalStatus, Prisma, TrainerAccountStatus } from '@prisma/client';
import { prisma } from '../../../config/database';
import { AdminTrainersPrismaModels } from './trainers.model';

export const adminTrainersRepository = {
  async findMany(filter: {
    page: number;
    limit: number;
    search?: string;
    accountStatus?: TrainerAccountStatus;
    profileApprovalStatus?: ApprovalStatus;
    isPublished?: boolean;
  }) {
    const where: Prisma.TrainerProfileWhereInput = {
      ...(filter.accountStatus ? { accountStatus: filter.accountStatus } : {}),
      ...(filter.profileApprovalStatus ? { profileApprovalStatus: filter.profileApprovalStatus } : {}),
      ...(filter.isPublished !== undefined ? { isPublished: filter.isPublished } : {}),
      ...(filter.search
        ? {
            OR: [
              { primaryExpertise: { contains: filter.search, mode: 'insensitive' } },
              { city: { contains: filter.search, mode: 'insensitive' } },
              { user: { fullName: { contains: filter.search, mode: 'insensitive' } } },
              { user: { email: { contains: filter.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      AdminTrainersPrismaModels.trainerProfile.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, email: true, phone: true, status: true } },
          _count: {
            select: { skills: true, experiences: true, certifications: true, documents: true },
          },
          skills: {
            include: {
              demoVideos: { select: { reviewStatus: true } },
            },
          },
          modeSetting: { select: { id: true } },
          offerings: { where: { isActive: true }, select: { id: true } },
          availabilityRules: { where: { isActive: true }, select: { id: true } },
        },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
        orderBy: { createdAt: 'desc' },
      }),
      AdminTrainersPrismaModels.trainerProfile.count({ where }),
    ]);

    return { items, total };
  },

  findDetailById(id: string) {
    return AdminTrainersPrismaModels.trainerProfile.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, status: true, createdAt: true } },
        experiences: { orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }] },
        certifications: { orderBy: { createdAt: 'desc' } },
        documents: { orderBy: { createdAt: 'desc' } },
        skills: {
          include: {
            skill: { include: { category: { select: { name: true } } } },
            demoVideos: { orderBy: { createdAt: 'desc' } },
          },
          orderBy: { createdAt: 'desc' },
        },
        modeSetting: true,
        offerings: {
          include: { trainerSkill: { include: { skill: { select: { name: true } } } } },
          orderBy: { createdAt: 'desc' },
        },
        availabilityRules: {
          include: {
            trainerSkill: { include: { skill: { select: { name: true } } } },
            trainingOffering: { select: { title: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  },

  findByIdBasic(id: string) {
    return AdminTrainersPrismaModels.trainerProfile.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, fullName: true } },
        skills: { include: { demoVideos: { select: { id: true, reviewStatus: true } } } },
        modeSetting: { select: { id: true } },
        offerings: { where: { isActive: true }, select: { id: true } },
        availabilityRules: { where: { isActive: true }, select: { id: true } },
      },
    });
  },

  getSetting(key: string) {
    return AdminTrainersPrismaModels.platformSetting.findUnique({ where: { key } });
  },

  updateAccountDecision(
    id: string,
    decision: TrainerAccountStatus,
    notes: string | undefined,
    adminUserId: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.trainerProfile.update({
        where: { id },
        data: {
          accountStatus: decision,
          accountReviewNotes: notes ?? null,
          ...(decision !== TrainerAccountStatus.APPROVED ? { isPublished: false } : {}),
        },
      });
      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: `TRAINER_ACCOUNT_${decision}`,
          targetEntity: 'TrainerProfile',
          targetId: id,
          metadata: { decision, notes },
        },
      });
      return updated;
    });
  },

  updateProfileDecision(
    id: string,
    decision: ApprovalStatus,
    notes: string | undefined,
    adminUserId: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.trainerProfile.update({
        where: { id },
        data: {
          profileApprovalStatus: decision,
          profileReviewNotes: notes ?? null,
          ...(decision !== ApprovalStatus.APPROVED ? { isPublished: false } : {}),
        },
      });
      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: `TRAINER_PROFILE_${decision}`,
          targetEntity: 'TrainerProfile',
          targetId: id,
          metadata: { decision, notes },
        },
      });
      return updated;
    });
  },

  updatePublishStatus(id: string, isPublished: boolean, adminUserId: string) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.trainerProfile.update({
        where: { id },
        data: {
          isPublished,
          publishedAt: isPublished ? new Date() : null,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: isPublished ? 'TRAINER_PUBLISHED' : 'TRAINER_UNPUBLISHED',
          targetEntity: 'TrainerProfile',
          targetId: id,
          metadata: { isPublished },
        },
      });
      return updated;
    });
  },

  updateSuspendStatus(id: string, suspend: boolean, notes: string | undefined, adminUserId: string) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.trainerProfile.update({
        where: { id },
        data: {
          accountStatus: suspend ? TrainerAccountStatus.SUSPENDED : TrainerAccountStatus.APPROVED,
          ...(suspend ? { isPublished: false } : {}),
          ...(notes ? { accountReviewNotes: notes } : {}),
        },
      });
      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: suspend ? 'TRAINER_SUSPENDED' : 'TRAINER_REACTIVATED',
          targetEntity: 'TrainerProfile',
          targetId: id,
          metadata: { suspend, notes },
        },
      });
      return updated;
    });
  },

  findDemoById(demoId: string) {
    return AdminTrainersPrismaModels.skillDemoVideo.findUnique({
      where: { id: demoId },
      include: {
        trainerSkill: {
          include: {
            skill: { select: { name: true } },
            trainerProfile: {
              include: { user: { select: { email: true, fullName: true } } },
            },
          },
        },
      },
    });
  },

  reviewDemo(demoId: string, decision: ApprovalStatus, notes: string | undefined, adminUserId: string) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.skillDemoVideo.update({
        where: { id: demoId },
        data: {
          reviewStatus: decision,
          reviewNotes: notes ?? null,
          reviewedAt: new Date(),
        },
      });
      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: `DEMO_VIDEO_${decision}`,
          targetEntity: 'SkillDemoVideo',
          targetId: demoId,
          metadata: { decision, notes },
        },
      });
      return updated;
    });
  },
};
