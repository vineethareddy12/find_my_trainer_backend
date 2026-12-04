import {
  ApprovalStatus,
  AvailabilitySlot,
  Skill,
  SkillCategory,
  SkillDemoVideo,
  TrainerAvailability,
  TrainerCertification,
  TrainerExperience,
  TrainerModeSetting,
  TrainerProfile,
  TrainerReview,
  TrainerSkill,
  TrainingMode,
  TrainingOffering,
  TrainingType,
} from '@prisma/client';
import { formatUtcDateOnly, getTimeZoneShortLabel } from '../../common/utils/timezone.utils';
import {
  PublicDemoItemDto,
  PublicSkillCategoryDto,
  PublicTrainerCardDto,
  PublicTrainerDetailDto,
} from './public.dto';

export type PublicTrainerSummaryRecord = TrainerProfile & {
  user: { fullName: string };
  modeSetting: TrainerModeSetting | null;
  skills: Array<
    TrainerSkill & {
      skill: Skill & { category: SkillCategory };
      demoVideos: SkillDemoVideo[];
    }
  >;
  offerings: Array<
    TrainingOffering & {
      trainerSkill: TrainerSkill & { skill: Skill };
    }
  >;
  reviews: Array<Pick<TrainerReview, 'rating'>>;
  _count: {
    availabilitySlots: number;
  };
};

export type PublicTrainerDetailRecord = TrainerProfile & {
  user: { fullName: string };
  modeSetting: TrainerModeSetting | null;
  experiences: TrainerExperience[];
  certifications: TrainerCertification[];
  skills: Array<
    TrainerSkill & {
      skill: Skill & { category: SkillCategory };
      demoVideos: SkillDemoVideo[];
    }
  >;
  offerings: Array<
    TrainingOffering & {
      trainerSkill: TrainerSkill & { skill: Skill };
    }
  >;
  availabilityRules: Array<
    TrainerAvailability & {
      trainerSkill: TrainerSkill & { skill: Skill };
    }
  >;
  availabilitySlots: Array<
    AvailabilitySlot & {
      trainerSkill: TrainerSkill & { skill: Skill };
    }
  >;
  reviews: Array<
    TrainerReview & {
      applicantUser: { fullName: string };
    }
  >;
};

export type PublicDemoRecord = SkillDemoVideo & {
  trainerSkill: TrainerSkill & {
    skill: Skill & { category: SkillCategory };
    trainerProfile: TrainerProfile & {
      user: { fullName: string };
    };
  };
};

export function toPublicTrainerCardDto(record: PublicTrainerSummaryRecord): PublicTrainerCardDto {
  const modeSet = new Set<TrainingMode>();
  if (record.modeSetting?.onlineEnabled) modeSet.add(TrainingMode.ONLINE);
  if (record.modeSetting?.offlineEnabled) modeSet.add(TrainingMode.OFFLINE);
  for (const off of record.offerings) {
    modeSet.add(off.trainingMode);
  }

  const typeSet = new Set<TrainingType>();
  for (const off of record.offerings) {
    typeSet.add(off.trainingType);
  }

  const adminPrices = record.offerings
    .filter((o) => o.adminDisplayPrice !== null)
    .map((o) => Number(o.adminDisplayPrice))
    .filter((n) => Number.isFinite(n));
  const startingPrice = adminPrices.length > 0 ? Math.min(...adminPrices) : null;
  const currency = record.offerings[0]?.currency ?? 'INR';

  const minCapList = record.offerings.map((o) => o.minBatchSize);
  const maxCapList = record.offerings.map((o) => o.maxBatchSize);

  const approvedDemoTotal = record.skills.reduce(
    (sum, s) => sum + s.demoVideos.filter((d) => d.reviewStatus === ApprovalStatus.APPROVED).length,
    0,
  );

  const reviewCount = record.reviews.length;
  const rating =
    reviewCount > 0
      ? Number((record.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
      : null;

  const offlineCities = record.modeSetting?.offlineCities?.length
    ? record.modeSetting.offlineCities
    : record.modeSetting?.offlineCity
      ? [record.modeSetting.offlineCity]
      : record.city
        ? [record.city]
        : [];

  return {
    id: record.id,
    fullName: record.user.fullName,
    headline: record.headline,
    primaryExpertise: record.primaryExpertise,
    photoUrl: record.photoUrl,
    experienceYears: Number(record.totalExperienceYears),
    city: record.city,
    state: record.state,
    country: record.country,
    languages: record.languages,
    modes: Array.from(modeSet),
    trainingTypes: Array.from(typeSet),
    offlineCities,
    preferredLocations: record.modeSetting?.preferredLocations ?? [],
    skills: record.skills.map((ts) => ({
      id: ts.id,
      skillId: ts.skillId,
      name: ts.skill.name,
      categoryId: ts.skill.categoryId,
      categoryName: ts.skill.category.name,
      proficiencyLevel: ts.proficiencyLevel,
      yearsOfExperience: Number(ts.yearsExperience),
      approvedDemoCount: ts.demoVideos.filter((d) => d.reviewStatus === ApprovalStatus.APPROVED).length,
    })),
    startingPrice,
    currency,
    rating,
    reviewCount,
    hasApprovedDemo: approvedDemoTotal > 0,
    approvedDemoCount: approvedDemoTotal,
    upcomingSlotCount: record._count.availabilitySlots,
    minCapacity: minCapList.length > 0 ? Math.min(...minCapList) : null,
    maxCapacity: maxCapList.length > 0 ? Math.max(...maxCapList) : null,
  };
}

export function toPublicTrainerDetailDto(record: PublicTrainerDetailRecord): PublicTrainerDetailDto {
  const card = toPublicTrainerCardDto({
    ...record,
    _count: { availabilitySlots: record.availabilitySlots.length },
  });

  const approvedDemoSkillIds = new Set<string>();
  const approvedDemos: PublicDemoItemDto[] = [];
  for (const ts of record.skills) {
    for (const demo of ts.demoVideos) {
      if (demo.reviewStatus !== ApprovalStatus.APPROVED) continue;
      approvedDemoSkillIds.add(ts.id);
      approvedDemos.push({
        id: demo.id,
        title: demo.title,
        description: demo.description,
        videoUrl: demo.videoUrl,
        durationSeconds: demo.durationSeconds,
        skillId: ts.skillId,
        skillName: ts.skill.name,
        categoryId: ts.skill.categoryId,
        categoryName: ts.skill.category.name,
        trainerId: record.id,
        trainerName: record.user.fullName,
        trainerHeadline: record.headline,
        trainerPhotoUrl: record.photoUrl,
        createdAt: demo.createdAt.toISOString(),
      });
    }
  }

  const primaryTz = record.modeSetting?.primaryTimeZone || 'Asia/Kolkata';

  return {
    ...card,
    bio: record.bio,
    onlinePlatforms: record.modeSetting?.onlinePlatforms ?? [],
    onlineTimingNotes: record.modeSetting?.onlineTimingNotes ?? null,
    primaryTimeZone: primaryTz,
    primaryTimeZoneShort: getTimeZoneShortLabel(primaryTz),
    travelAvailable: record.modeSetting?.travelAvailable ?? false,
    maxTravelDistanceKm: record.modeSetting?.maxTravelDistanceKm ?? null,
    experiences: record.experiences.map((exp) => ({
      id: exp.id,
      organization: exp.organization,
      roleTitle: exp.roleTitle,
      startDate: formatUtcDateOnly(exp.startDate),
      endDate: exp.endDate ? formatUtcDateOnly(exp.endDate) : null,
      isCurrent: exp.isCurrent,
      description: exp.description,
    })),
    certifications: record.certifications.map((cert) => ({
      id: cert.id,
      title: cert.title,
      issuingOrganization: cert.issuingBody,
      issueDate: cert.issueDate ? formatUtcDateOnly(cert.issueDate) : null,
      expiryDate: cert.expiryDate ? formatUtcDateOnly(cert.expiryDate) : null,
      credentialId: cert.credentialId,
      credentialUrl: cert.certificateFileUrl,
    })),
    approvedDemos,
    offerings: record.offerings.map((off) => ({
      id: off.id,
      trainerSkillId: off.trainerSkillId,
      skillId: off.trainerSkill.skillId,
      skillName: off.trainerSkill.skill.name,
      trainingMode: off.trainingMode,
      trainingType: off.trainingType,
      title: off.title,
      description: off.description,
      courseDurationValue: off.courseDurationValue,
      courseDurationUnit: off.courseDurationUnit,
      totalSessions: off.totalSessions,
      price: off.adminDisplayPrice !== null ? Number(off.adminDisplayPrice) : null,
      currency: off.currency,
      minBatchSize: off.minBatchSize,
      maxBatchSize: off.maxBatchSize,
      hasApprovedDemo: approvedDemoSkillIds.has(off.trainerSkillId),
    })),
    availabilityRules: record.availabilityRules.map((rule) => ({
      id: rule.id,
      trainerSkillId: rule.trainerSkillId,
      skillName: rule.trainerSkill.skill.name,
      trainingMode: rule.trainingMode,
      daysOfWeek: rule.daysOfWeek,
      startTime: rule.startTime,
      endTime: rule.endTime,
      timeZone: rule.timeZone,
      timeZoneShort: getTimeZoneShortLabel(rule.timeZone),
      sessionDurationMinutes: rule.sessionDurationMinutes,
    })),
    upcomingSlots: record.availabilitySlots.map((slot) => ({
      id: slot.id,
      trainerSkillId: slot.trainerSkillId,
      skillName: slot.trainerSkill.skill.name,
      trainingOfferingId: slot.trainingOfferingId,
      trainingMode: slot.trainingMode,
      slotDate: formatUtcDateOnly(slot.slotDate),
      startTime: slot.startTime,
      endTime: slot.endTime,
      startUtc: slot.startUtc.toISOString(),
      endUtc: slot.endUtc.toISOString(),
      timeZone: slot.timeZone,
      timeZoneShort: getTimeZoneShortLabel(slot.timeZone),
      totalCapacity: slot.totalCapacity,
      bookedSeats: slot.bookedSeats,
      remainingSeats: Math.max(0, slot.totalCapacity - slot.bookedSeats),
      status: slot.status,
    })),
    reviews: record.reviews.map((rev) => ({
      id: rev.id,
      rating: rev.rating,
      title: rev.title,
      comment: rev.comment,
      reviewerName: rev.applicantUser.fullName,
      createdAt: rev.createdAt.toISOString(),
    })),
  };
}

export function toPublicDemoItemDto(record: PublicDemoRecord): PublicDemoItemDto {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    videoUrl: record.videoUrl,
    durationSeconds: record.durationSeconds,
    skillId: record.trainerSkill.skillId,
    skillName: record.trainerSkill.skill.name,
    categoryId: record.trainerSkill.skill.categoryId,
    categoryName: record.trainerSkill.skill.category.name,
    trainerId: record.trainerSkill.trainerProfile.id,
    trainerName: record.trainerSkill.trainerProfile.user.fullName,
    trainerHeadline: record.trainerSkill.trainerProfile.headline,
    trainerPhotoUrl: record.trainerSkill.trainerProfile.photoUrl,
    createdAt: record.createdAt.toISOString(),
  };
}

export function toPublicSkillCategoriesDto(
  categories: Array<
    SkillCategory & {
      skills: Array<
        Skill & {
          _count: { trainerSkills: number };
        }
      >;
    }
  >,
): PublicSkillCategoryDto[] {
  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    skills: cat.skills.map((sk) => ({
      id: sk.id,
      name: sk.name,
      slug: sk.slug,
      trainerCount: sk._count.trainerSkills,
    })),
  }));
}
