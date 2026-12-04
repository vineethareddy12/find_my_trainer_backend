import { TrainerAccountStatus } from '@prisma/client';
import { TrainerOnboardingProgress } from '../../trainer/trainer.shared';

export interface AdminTrainerProgressItem {
  id: string;
  fullName: string;
  email: string;
  accountStatus: TrainerAccountStatus;
  isPublished: boolean;
  profileCompletionPct: number;
  onboardingProgress: TrainerOnboardingProgress;
}

export interface AdminDashboardOverviewRecord {
  totalUsers: number;
  activeUsers: number;
  totalTrainers: number;
  publishedTrainers: number;
  pendingTrainerApprovals: number;
  pendingDemoReviews: number;
  totalApplicants: number;
  recentAuditCount: number;
  activeOfferingsCount: number;
  activeSchedulesCount: number;
  bookableSlotsCount: number;
  trainerProgressList: AdminTrainerProgressItem[];
}
