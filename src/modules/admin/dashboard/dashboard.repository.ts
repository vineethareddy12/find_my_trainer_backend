import { ApprovalStatus, SlotStatus, TrainerAccountStatus, UserStatus } from '@prisma/client';
import { parseUtcDateOnly } from '../../../common/utils/timezone.utils';
import {
  computeTrainerOnboardingProgress,
  recalculateProfileCompletion,
} from '../../trainer/trainer.shared';
import { AdminDashboardPrismaModels } from './dashboard.model';
import { AdminDashboardOverviewRecord } from './dashboard.types';

export const adminDashboardRepository = {
  async getOverviewCounts(): Promise<AdminDashboardOverviewRecord> {
    const todayDate = parseUtcDateOnly(new Date().toISOString().slice(0, 10));
    const [
      totalUsers,
      activeUsers,
      totalTrainers,
      publishedTrainers,
      pendingTrainerApprovals,
      pendingDemoReviews,
      totalApplicants,
      recentAuditCount,
      activeOfferingsCount,
      activeSchedulesCount,
      bookableSlotsCount,
      trainers,
    ] = await Promise.all([
      AdminDashboardPrismaModels.user.count(),
      AdminDashboardPrismaModels.user.count({ where: { status: UserStatus.ACTIVE } }),
      AdminDashboardPrismaModels.trainerProfile.count(),
      AdminDashboardPrismaModels.trainerProfile.count({
        where: { isPublished: true, accountStatus: TrainerAccountStatus.APPROVED },
      }),
      AdminDashboardPrismaModels.trainerProfile.count({
        where: { accountStatus: TrainerAccountStatus.PENDING_APPROVAL },
      }),
      AdminDashboardPrismaModels.skillDemoVideo.count({
        where: { reviewStatus: ApprovalStatus.PENDING },
      }),
      AdminDashboardPrismaModels.applicantProfile.count(),
      AdminDashboardPrismaModels.adminAuditLog.count(),
      AdminDashboardPrismaModels.trainingOffering.count({ where: { isActive: true } }),
      AdminDashboardPrismaModels.trainerAvailability.count({ where: { isActive: true } }),
      AdminDashboardPrismaModels.availabilitySlot.count({
        where: { status: SlotStatus.AVAILABLE, slotDate: { gte: todayDate } },
      }),
      AdminDashboardPrismaModels.trainerProfile.findMany({
        take: 10,
        orderBy: { updatedAt: 'desc' },
        include: {
          user: { select: { fullName: true, email: true } },
          _count: { select: { experiences: true, certifications: true, documents: true, skills: true } },
          skills: { include: { demoVideos: { select: { reviewStatus: true } } } },
          modeSetting: { select: { id: true } },
          offerings: { where: { isActive: true }, select: { id: true } },
          availabilityRules: { where: { isActive: true }, select: { id: true } },
        },
      }),
    ]);

    const trainerProgressList = await Promise.all(
      trainers.map(async (t) => {
        const allDemos = t.skills.flatMap((s) => s.demoVideos);
        const hasAnyDemo = allDemos.some((d) => d.reviewStatus !== ApprovalStatus.REJECTED);
        const hasApprovedDemo = allDemos.some((d) => d.reviewStatus === ApprovalStatus.APPROVED);
        const pct = await recalculateProfileCompletion(t.id);
        return {
          id: t.id,
          fullName: t.user.fullName,
          email: t.user.email,
          accountStatus: t.accountStatus,
          isPublished: t.isPublished,
          profileCompletionPct: pct,
          onboardingProgress: computeTrainerOnboardingProgress({
            photoUrl: t.photoUrl,
            headline: t.headline,
            bio: t.bio,
            city: t.city,
            country: t.country,
            languages: t.languages,
            experiencesCount: t._count.experiences,
            credentialsCount: t._count.certifications + t._count.documents,
            skillsCount: t._count.skills,
            hasAnyDemo,
            hasApprovedDemo,
            modesConfigured: Boolean(t.modeSetting),
            activeOfferingsCount: t.offerings.length,
            activeRulesCount: t.availabilityRules.length,
          }),
        };
      }),
    );

    return {
      totalUsers,
      activeUsers,
      totalTrainers,
      publishedTrainers,
      pendingTrainerApprovals,
      pendingDemoReviews,
      totalApplicants,
      recentAuditCount,
      activeOfferingsCount,
      activeSchedulesCount,
      bookableSlotsCount,
      trainerProgressList,
    };
  },
};
