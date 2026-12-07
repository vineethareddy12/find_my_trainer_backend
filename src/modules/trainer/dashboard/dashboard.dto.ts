import { ApprovalStatus, TrainerAccountStatus } from '@prisma/client';

export interface TrainerDashboardSummaryDto {
  accountStatus: TrainerAccountStatus;
  accountReviewNotes: string | null;
  profileApprovalStatus: ApprovalStatus;
  profileReviewNotes: string | null;
  isPublished: boolean;
  profileCompletionPct: number;
  city: string | null;
  primaryExpertise: string | null;
  totalSkills: number;
  approvedDemos: number;
  pendingDemos: number;
  rejectedDemos: number;
  modesConfigured: boolean;
  onlineEnabled: boolean;
  offlineEnabled: boolean;
  activeOfferingsCount: number;
  activeRulesCount: number;
  upcomingSlotsCount: number;
  profileDetailsComplete: boolean;
  onboardingPopupDone: boolean;
  expectedFee: number | null;
  expectedCurrency: string;
  preferredModes: string[];
  preferredBatches: string[];
  availableFromMonth: string | null;
  availableToMonth: string | null;
}
