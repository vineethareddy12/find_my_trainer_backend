import { ApprovalStatus, TrainerAccountStatus } from '@prisma/client';
import { BadRequestError, NotFoundError } from '../../../common/errors';
import { env } from '../../../config/env';
import { emailService } from '../../../integrations/email/email.service';
import { computeTrainerOnboardingProgress, recalculateProfileCompletion } from '../../trainer/trainer.shared';
import { adminTrainersRepository } from './trainers.repository';

export const adminTrainersService = {
  async listTrainers(filter: {
    page: number;
    limit: number;
    search?: string;
    accountStatus?: TrainerAccountStatus;
    profileApprovalStatus?: ApprovalStatus;
    isPublished?: boolean;
  }) {
    const { items, total } = await adminTrainersRepository.findMany(filter);
    return {
      items: items.map((t) => {
        const allDemos = t.skills.flatMap((s) => s.demoVideos);
        const onboardingProgress = computeTrainerOnboardingProgress({
          photoUrl: t.photoUrl,
          headline: t.headline,
          bio: t.bio,
          city: t.city,
          country: t.country,
          languages: t.languages,
          experiencesCount: t._count.experiences,
          credentialsCount: t._count.certifications + t._count.documents,
          skillsCount: t._count.skills,
          hasAnyDemo: allDemos.some((d) => d.reviewStatus !== ApprovalStatus.REJECTED),
          hasApprovedDemo: allDemos.some((d) => d.reviewStatus === ApprovalStatus.APPROVED),
          modesConfigured: Boolean(t.modeSetting),
          activeOfferingsCount: t.offerings.length,
          activeRulesCount: t.availabilityRules.length,
        });
        return {
          id: t.id,
          userId: t.userId,
          fullName: t.user.fullName,
          email: t.user.email,
          phone: t.user.phone,
          headline: t.headline,
          primaryExpertise: t.primaryExpertise,
          city: t.city,
          accountStatus: t.accountStatus,
          profileApprovalStatus: t.profileApprovalStatus,
          isPublished: t.isPublished,
          profileCompletionPct: t.profileCompletionPct,
          skillsCount: t._count.skills,
          approvedDemosCount: allDemos.filter((d) => d.reviewStatus === ApprovalStatus.APPROVED).length,
          pendingDemosCount: allDemos.filter((d) => d.reviewStatus === ApprovalStatus.PENDING).length,
          onboardingProgress,
          createdAt: t.createdAt.toISOString(),
        };
      }),
      total,
    };
  },

  async getTrainerDetail(id: string) {
    const t = await adminTrainersRepository.findDetailById(id);
    if (!t) throw new NotFoundError('Trainer not found');

    const latestPct = await recalculateProfileCompletion(t.id);
    const allDemos = t.skills.flatMap((s) => s.demoVideos);
    const onboardingProgress = computeTrainerOnboardingProgress({
      photoUrl: t.photoUrl,
      headline: t.headline,
      bio: t.bio,
      city: t.city,
      country: t.country,
      languages: t.languages,
      experiencesCount: t.experiences.length,
      credentialsCount: t.certifications.length + t.documents.length,
      skillsCount: t.skills.length,
      hasAnyDemo: allDemos.some((d) => d.reviewStatus !== ApprovalStatus.REJECTED),
      hasApprovedDemo: allDemos.some((d) => d.reviewStatus === ApprovalStatus.APPROVED),
      modesConfigured: Boolean(t.modeSetting),
      activeOfferingsCount: t.offerings.filter((o) => o.isActive).length,
      activeRulesCount: t.availabilityRules.filter((r) => r.isActive).length,
    });

    return {
      id: t.id,
      userId: t.userId,
      fullName: t.user.fullName,
      email: t.user.email,
      phone: t.user.phone,
      userStatus: t.user.status,
      headline: t.headline,
      bio: t.bio,
      primaryExpertise: t.primaryExpertise,
      totalExperienceYears: Number(t.totalExperienceYears),
      photoUrl: t.photoUrl,
      city: t.city,
      state: t.state,
      country: t.country,
      languages: t.languages,
      accountStatus: t.accountStatus,
      accountReviewNotes: t.accountReviewNotes,
      profileApprovalStatus: t.profileApprovalStatus,
      profileReviewNotes: t.profileReviewNotes,
      isPublished: t.isPublished,
      publishedAt: t.publishedAt ? t.publishedAt.toISOString() : null,
      profileCompletionPct: latestPct,
      onboardingProgress,
      modeSetting: t.modeSetting,
      offerings: t.offerings.map((o) => ({
        id: o.id,
        title: o.title,
        skillName: o.trainerSkill.skill.name,
        trainingMode: o.trainingMode,
        trainingType: o.trainingType,
        price: Number(o.price),
        currency: o.currency,
        minBatchSize: o.minBatchSize,
        maxBatchSize: o.maxBatchSize,
        totalSessions: o.totalSessions,
        isActive: o.isActive,
      })),
      availabilityRules: t.availabilityRules.map((r) => ({
        id: r.id,
        skillName: r.trainerSkill.skill.name,
        offeringTitle: r.trainingOffering?.title ?? null,
        trainingMode: r.trainingMode,
        daysOfWeek: r.daysOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        timeZone: r.timeZone,
        capacity: r.capacity,
        isActive: r.isActive,
      })),
      createdAt: t.createdAt.toISOString(),
      experiences: t.experiences,
      certifications: t.certifications,
      documents: t.documents,
      skills: t.skills.map((s) => ({
        id: s.id,
        skillName: s.skill.name,
        categoryName: s.skill.category.name,
        proficiencyLevel: s.proficiencyLevel,
        yearsExperience: Number(s.yearsExperience),
        description: s.description,
        demoVideos: s.demoVideos,
      })),
    };
  },

  async decideAccount(
    id: string,
    decision: TrainerAccountStatus,
    notes: string | undefined,
    adminUserId: string,
  ) {
    const trainer = await adminTrainersRepository.findByIdBasic(id);
    if (!trainer) throw new NotFoundError('Trainer not found');

    const updated = await adminTrainersRepository.updateAccountDecision(
      id,
      decision,
      notes,
      adminUserId,
    );

    await emailService.send({
      to: trainer.user.email,
      subject: `${env.APP_NAME} — Trainer Account Status: ${decision.replace(/_/g, ' ')}`,
      html: `<p>Hello ${trainer.user.fullName},</p><p>Your trainer account status is now <strong>${decision}</strong>.</p>${notes ? `<p>Admin notes: ${notes}</p>` : ''}`,
      text: `Hello ${trainer.user.fullName}, your trainer account status is now ${decision}. ${notes ? `Notes: ${notes}` : ''}`,
    });

    return updated;
  },

  async decideProfile(
    id: string,
    decision: ApprovalStatus,
    notes: string | undefined,
    adminUserId: string,
  ) {
    const trainer = await adminTrainersRepository.findByIdBasic(id);
    if (!trainer) throw new NotFoundError('Trainer not found');

    if (decision === ApprovalStatus.APPROVED && trainer.accountStatus !== TrainerAccountStatus.APPROVED) {
      throw new BadRequestError('Trainer account must be approved before approving the profile');
    }

    const updated = await adminTrainersRepository.updateProfileDecision(
      id,
      decision,
      notes,
      adminUserId,
    );

    await emailService.send({
      to: trainer.user.email,
      subject: `${env.APP_NAME} — Profile Verification: ${decision}`,
      html: `<p>Hello ${trainer.user.fullName},</p><p>Your trainer profile verification status is now <strong>${decision}</strong>.</p>${notes ? `<p>Admin notes: ${notes}</p>` : ''}`,
      text: `Hello ${trainer.user.fullName}, your trainer profile verification is ${decision}. ${notes ? `Notes: ${notes}` : ''}`,
    });

    return updated;
  },

  async setPublishState(id: string, isPublished: boolean, adminUserId: string) {
    const trainer = await adminTrainersRepository.findByIdBasic(id);
    if (!trainer) throw new NotFoundError('Trainer not found');

    if (isPublished) {
      const requireDemoSetting = await adminTrainersRepository.getSetting(
        'trainer.require_approved_demo_to_publish',
      );
      const requireDemo =
        (requireDemoSetting?.value as { enabled?: boolean } | null)?.enabled ?? true;
      const hasApprovedDemo = trainer.skills.some((s) =>
        s.demoVideos.some((d) => d.reviewStatus === ApprovalStatus.APPROVED),
      );

      const pendingChecklist: string[] = [];
      if (trainer.accountStatus !== TrainerAccountStatus.APPROVED) {
        pendingChecklist.push('Stage 1 Account Approval');
      }
      if (trainer.profileApprovalStatus !== ApprovalStatus.APPROVED) {
        pendingChecklist.push('Stage 2 Profile Verification');
      }
      if (trainer.skills.length === 0) {
        pendingChecklist.push('At least 1 Skill added');
      }
      if (requireDemo && !hasApprovedDemo) {
        pendingChecklist.push('At least 1 Admin-Approved Skill Demo');
      }
      if (trainer.modeSetting === null) {
        pendingChecklist.push('Delivery Modes configured');
      }
      if ((trainer.offerings?.length ?? 0) === 0) {
        pendingChecklist.push('At least 1 active Training Offering');
      }
      if ((trainer.availabilityRules?.length ?? 0) === 0) {
        pendingChecklist.push('At least 1 active Availability Schedule');
      }

      if (pendingChecklist.length > 0) {
        throw new BadRequestError(
          `Cannot publish trainer yet. Pending items: ${pendingChecklist.join(', ')}`,
        );
      }
    }

    return adminTrainersRepository.updatePublishStatus(id, isPublished, adminUserId);
  },

  async setSuspendState(
    id: string,
    suspend: boolean,
    notes: string | undefined,
    adminUserId: string,
  ) {
    const trainer = await adminTrainersRepository.findByIdBasic(id);
    if (!trainer) throw new NotFoundError('Trainer not found');
    return adminTrainersRepository.updateSuspendStatus(id, suspend, notes, adminUserId);
  },

  async reviewDemoVideo(
    demoId: string,
    decision: ApprovalStatus,
    notes: string | undefined,
    adminUserId: string,
  ) {
    const demo = await adminTrainersRepository.findDemoById(demoId);
    if (!demo) throw new NotFoundError('Demo video not found');

    const updated = await adminTrainersRepository.reviewDemo(demoId, decision, notes, adminUserId);
    await recalculateProfileCompletion(demo.trainerSkill.trainerProfileId);

    await emailService.send({
      to: demo.trainerSkill.trainerProfile.user.email,
      subject: `${env.APP_NAME} — Skill Demo Review (${demo.trainerSkill.skill.name}): ${decision}`,
      html: `<p>Hello ${demo.trainerSkill.trainerProfile.user.fullName},</p><p>Your demo video for <strong>${demo.trainerSkill.skill.name}</strong> has been marked <strong>${decision}</strong>.</p>${notes ? `<p>Feedback: ${notes}</p>` : ''}`,
      text: `Your demo video for ${demo.trainerSkill.skill.name} is ${decision}. ${notes ? `Feedback: ${notes}` : ''}`,
    });

    return updated;
  },
};
