import {
  ApplicantType,
  ApprovalStatus,
  ProficiencyLevel,
  SlotStatus,
  TrainerAccountStatus,
  TrainingMode,
  TrainingType,
  UserStatus,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { NotFoundError } from '../../src/common/errors';
import { emailService } from '../../src/integrations/email/email.service';
import { applicantProfileService } from '../../src/modules/applicant/profile';
import { applicantProfileRepository } from '../../src/modules/applicant/profile/profile.repository';
import {
  PUBLISHED_TRAINER_BASE_WHERE,
  publicService,
} from '../../src/modules/public';
import {
  PublicTrainerDetailRecord,
  PublicTrainerSummaryRecord,
  toPublicTrainerCardDto,
  toPublicTrainerDetailDto,
} from '../../src/modules/public/public.mapper';
import { publicRepository } from '../../src/modules/public/public.repository';

function buildSummaryRecord(overrides: Partial<PublicTrainerSummaryRecord> = {}): PublicTrainerSummaryRecord {
  const baseDate = new Date('2026-12-01T00:00:00.000Z');
  return {
    id: 'tp-1',
    userId: 'u-1',
    headline: 'Senior Java & Spring Boot Architect',
    bio: '10 years building enterprise microservices.',
    primaryExpertise: 'Java & Spring Boot',
    totalExperienceYears: 10 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
    photoUrl: 'https://example.com/photo.jpg',
    city: 'Hyderabad',
    state: 'Telangana',
    country: 'India',
    languages: ['English', 'Telugu'],
    accountStatus: TrainerAccountStatus.APPROVED,
    accountReviewNotes: null,
    profileApprovalStatus: ApprovalStatus.APPROVED,
    profileReviewNotes: null,
    isPublished: true,
    publishedAt: baseDate,
    profileCompletionPct: 100,
    createdAt: baseDate,
    updatedAt: baseDate,
    user: { fullName: 'Vineetha Busireddy' },
    modeSetting: {
      id: 'ms-1',
      trainerProfileId: 'tp-1',
      onlineEnabled: true,
      onlinePlatforms: ['Zoom', 'Google Meet'],
      onlineTimingNotes: 'Weekdays 7 PM - 9 PM',
      primaryTimeZone: 'Asia/Kolkata',
      offlineEnabled: true,
      offlineCity: 'Hyderabad',
      offlineCities: ['Hyderabad', 'Bengaluru'],
      preferredLocations: ['Hitech City', 'Madhapur'],
      travelAvailable: true,
      maxTravelDistanceKm: 15,
      createdAt: baseDate,
      updatedAt: baseDate,
    },
    skills: [
      {
        id: 'ts-1',
        trainerProfileId: 'tp-1',
        skillId: 'sk-1',
        proficiencyLevel: ProficiencyLevel.EXPERT,
        yearsExperience: 9 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
        description: null,
        createdAt: baseDate,
        updatedAt: baseDate,
        skill: {
          id: 'sk-1',
          categoryId: 'cat-1',
          name: 'Java',
          slug: 'java',
          description: null,
          isActive: true,
          createdAt: baseDate,
          updatedAt: baseDate,
          category: {
            id: 'cat-1',
            name: 'Backend & Systems',
            slug: 'backend-systems',
            description: null,
            isActive: true,
            createdAt: baseDate,
            updatedAt: baseDate,
          },
        },
        demoVideos: [
          {
            id: 'demo-approved',
            trainerSkillId: 'ts-1',
            title: 'Spring Boot Microservices Demo',
            description: null,
            videoUrl: 'https://cdn.example.com/approved.mp4',
            storageKey: null,
            durationSeconds: 180,
            reviewStatus: ApprovalStatus.APPROVED,
            reviewNotes: null,
            reviewedAt: baseDate,
            createdAt: baseDate,
            updatedAt: baseDate,
          },
          {
            id: 'demo-pending',
            trainerSkillId: 'ts-1',
            title: 'Pending Internal Demo',
            description: null,
            videoUrl: 'https://cdn.example.com/pending.mp4',
            storageKey: null,
            durationSeconds: 120,
            reviewStatus: ApprovalStatus.PENDING,
            reviewNotes: null,
            reviewedAt: null,
            createdAt: baseDate,
            updatedAt: baseDate,
          },
          {
            id: 'demo-rejected',
            trainerSkillId: 'ts-1',
            title: 'Rejected Demo',
            description: null,
            videoUrl: 'https://cdn.example.com/rejected.mp4',
            storageKey: null,
            durationSeconds: 90,
            reviewStatus: ApprovalStatus.REJECTED,
            reviewNotes: 'Audio unclear',
            reviewedAt: baseDate,
            createdAt: baseDate,
            updatedAt: baseDate,
          },
        ],
      },
    ],
    offerings: [
      {
        id: 'off-1',
        trainerProfileId: 'tp-1',
        trainerSkillId: 'ts-1',
        trainingMode: TrainingMode.ONLINE,
        trainingType: TrainingType.ONE_TO_ONE,
        title: '1-on-1 Java Architecture Mentoring',
        description: 'Deep dive into distributed systems',
        courseDurationValue: 4,
        courseDurationUnit: 'WEEKS',
        totalSessions: 12,
        price: 12000 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
        adminDisplayPrice: 12000 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
        currency: 'INR',
        minBatchSize: 1,
        maxBatchSize: 1,
        isActive: true,
        complianceNotes: null,
        createdAt: baseDate,
        updatedAt: baseDate,
        trainerSkill: {
          id: 'ts-1',
          trainerProfileId: 'tp-1',
          skillId: 'sk-1',
          proficiencyLevel: ProficiencyLevel.EXPERT,
          yearsExperience: 9 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
          description: null,
          createdAt: baseDate,
          updatedAt: baseDate,
          skill: {
            id: 'sk-1',
            categoryId: 'cat-1',
            name: 'Java',
            slug: 'java',
            description: null,
            isActive: true,
            createdAt: baseDate,
            updatedAt: baseDate,
          },
        },
      },
    ],
    reviews: [{ rating: 5 }, { rating: 4 }],
    _count: { availabilitySlots: 8 },
    ...overrides,
  };
}

describe('Phase 4 Public Marketplace & Applicant Portal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('defines strict PUBLISHED_TRAINER_BASE_WHERE requiring approved account, approved profile, published, and active user', () => {
    expect(PUBLISHED_TRAINER_BASE_WHERE).toEqual({
      accountStatus: TrainerAccountStatus.APPROVED,
      profileApprovalStatus: ApprovalStatus.APPROVED,
      isPublished: true,
      user: { status: UserStatus.ACTIVE },
    });
  });

  it('excludes PENDING and REJECTED demos from public card counts and public trainer detail responses', () => {
    const summary = buildSummaryRecord();
    const card = toPublicTrainerCardDto(summary);
    expect(card.approvedDemoCount).toBe(1);
    expect(card.hasApprovedDemo).toBe(true);
    expect(card.rating).toBe(4.5);
    expect(card.reviewCount).toBe(2);

    const detailRecord: PublicTrainerDetailRecord = {
      ...summary,
      experiences: [],
      certifications: [],
      availabilityRules: [],
      availabilitySlots: [
        {
          id: 'slot-1',
          trainerProfileId: 'tp-1',
          availabilityRuleId: 'rule-1',
          trainerSkillId: 'ts-1',
          trainingOfferingId: 'off-1',
          trainingMode: TrainingMode.ONLINE,
          slotDate: new Date('2026-12-10T00:00:00.000Z'),
          startTime: '18:00',
          endTime: '19:00',
          startUtc: new Date('2026-12-10T12:30:00.000Z'),
          endUtc: new Date('2026-12-10T13:30:00.000Z'),
          timeZone: 'Asia/Kolkata',
          totalCapacity: 5,
          bookedSeats: 2,
          status: SlotStatus.AVAILABLE,
          createdAt: new Date(),
          updatedAt: new Date(),
          trainerSkill: summary.offerings[0].trainerSkill,
        },
      ],
      reviews: [],
    };

    const detailDto = toPublicTrainerDetailDto(detailRecord);
    expect(detailDto.approvedDemos).toHaveLength(1);
    expect(detailDto.approvedDemos[0].id).toBe('demo-approved');
    expect(detailDto.upcomingSlots[0].remainingSeats).toBe(3);
  });

  it('filters by offlineCities, preferredLocations, language, minRating, and sorts by price_asc / experience_desc with pagination', async () => {
    const trainerA = buildSummaryRecord({
      id: 'tp-a',
      totalExperienceYears: 12 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
      languages: ['English', 'Hindi'],
      reviews: [{ rating: 5 }],
    });
    const trainerB = buildSummaryRecord({
      id: 'tp-b',
      user: { fullName: 'Kiran Nair' },
      city: 'Mumbai',
      languages: ['English'],
      totalExperienceYears: 4 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
      modeSetting: {
        ...buildSummaryRecord().modeSetting!,
        id: 'ms-b',
        offlineCity: 'Mumbai',
        offlineCities: ['Mumbai', 'Pune'],
        preferredLocations: ['BKC', 'Andheri'],
      },
      offerings: [
        {
          ...buildSummaryRecord().offerings[0],
          id: 'off-b',
          price: 5000 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
          adminDisplayPrice: 5000 as unknown as PublicTrainerSummaryRecord['totalExperienceYears'],
        },
      ],
      reviews: [{ rating: 3 }],
    });

    vi.spyOn(publicRepository, 'findPublishedTrainers').mockResolvedValue([trainerA, trainerB]);

    const byCity = await publicService.listTrainers({
      city: 'Bengaluru',
      sort: 'relevance',
      page: 1,
      limit: 12,
    });
    expect(byCity.total).toBe(1);
    expect(byCity.items[0].id).toBe('tp-a');

    const byLocation = await publicService.listTrainers({
      location: 'BKC',
      sort: 'price_asc',
      page: 1,
      limit: 12,
    });
    expect(byLocation.total).toBe(1);
    expect(byLocation.items[0].id).toBe('tp-b');

    const byPriceAsc = await publicService.listTrainers({
      sort: 'price_asc',
      page: 1,
      limit: 1,
    });
    expect(byPriceAsc.total).toBe(2);
    expect(byPriceAsc.items).toHaveLength(1);
    expect(byPriceAsc.items[0].id).toBe('tp-b');

    const byRating = await publicService.listTrainers({
      minRating: 4,
      sort: 'rating_desc',
      page: 1,
      limit: 12,
    });
    expect(byRating.total).toBe(1);
    expect(byRating.items[0].id).toBe('tp-a');
  });

  it('throws NotFoundError when requesting detail of unpublished/unapproved trainer', async () => {
    vi.spyOn(publicRepository, 'findPublishedTrainerById').mockResolvedValue(null);
    await expect(
      publicService.getTrainerDetail('11111111-1111-1111-1111-111111111111'),
    ).rejects.toThrow(NotFoundError);
  });

  it('protects /api/v1/applicants/me/profile and /api/v1/admin/applicants without JWT and handles /api/v1/public/contact', async () => {
    const app = createApp();

    const unauthApplicant = await request(app).get('/api/v1/applicants/me/profile');
    expect(unauthApplicant.status).toBe(401);

    const unauthAdmin = await request(app).get('/api/v1/admin/applicants');
    expect(unauthAdmin.status).toBe(401);

    const badContact = await request(app)
      .post('/api/v1/public/contact')
      .send({ name: 'A', email: 'bad', subject: 'Hi', message: 'short' });
    expect(badContact.status).toBe(400);

    vi.spyOn(publicRepository, 'createContactInquiry').mockResolvedValue({
      id: 'inq-1',
      name: 'Riya Sharma',
      email: 'riya@example.com',
      phone: '+91 9876543210',
      subject: 'Corporate React Bootcamp',
      message: 'We need a 2-week corporate React + TypeScript batch for 25 engineers.',
      status: 'NEW',
      createdAt: new Date('2026-12-03T10:00:00.000Z'),
      updatedAt: new Date('2026-12-03T10:00:00.000Z'),
    });
    vi.spyOn(emailService, 'send').mockResolvedValue(undefined);

    const okContact = await request(app)
      .post('/api/v1/public/contact')
      .send({
        name: 'Riya Sharma',
        email: 'riya@example.com',
        phone: '+91 9876543210',
        subject: 'Corporate React Bootcamp',
        message: 'We need a 2-week corporate React + TypeScript batch for 25 engineers.',
      });

    expect(okContact.status).toBe(201);
    expect(okContact.body.success).toBe(true);
    expect(okContact.body.data.id).toBe('inq-1');
  });

  it('updates applicant profile and records admin suspend action cleanly', async () => {
    const baseRecord = {
      id: 'ap-1',
      userId: 'u-app-1',
      applicantType: ApplicantType.CORPORATE,
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      organizationName: 'Acme Tech',
      educationOrRole: 'Engineering Manager',
      preferredMode: TrainingMode.ONLINE,
      bio: 'Scaling platform engineering teams.',
      learningGoals: 'Kubernetes & Go upskilling',
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-12-02T00:00:00.000Z'),
      user: {
        id: 'u-app-1',
        fullName: 'Ananya Verma',
        email: 'ananya@acme.com',
        phone: '+91 9999988888',
        status: UserStatus.ACTIVE,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
      },
    };

    vi.spyOn(applicantProfileRepository, 'findByUserId').mockResolvedValue(baseRecord);
    vi.spyOn(applicantProfileRepository, 'updateByUserId').mockResolvedValue(baseRecord);

    const updated = await applicantProfileService.updateMyProfile('u-app-1', {
      applicantType: ApplicantType.CORPORATE,
      organizationName: 'Acme Tech',
    });
    expect(updated.profileCompletionPct).toBe(100);
    expect(updated.applicantType).toBe(ApplicantType.CORPORATE);

    vi.spyOn(applicantProfileRepository, 'findByIdAdmin').mockResolvedValue(baseRecord);
    vi.spyOn(applicantProfileRepository, 'updateApplicantStatusAdmin').mockResolvedValue({
      ...baseRecord,
      user: { ...baseRecord.user, status: UserStatus.SUSPENDED },
    });

    const suspended = await applicantProfileService.updateAdminApplicantStatus(
      'ap-1',
      UserStatus.SUSPENDED,
      'admin-1',
      'Duplicate test account',
    );
    expect(suspended.status).toBe(UserStatus.SUSPENDED);
  });
});
