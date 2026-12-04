import { DayOfWeek, TrainingMode, TrainingType } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestError, ConflictError, NotFoundError } from '../../src/common/errors';
import { prisma } from '../../src/config/database';
import { formatUtcDateOnly, parseUtcDateOnly } from '../../src/common/utils/timezone.utils';
import {
  availabilityService,
  buildSlotsForRule,
  findConflictingRule,
} from '../../src/modules/availability';
import { availabilityRepository } from '../../src/modules/availability/availability.repository';
import { createAvailabilityRuleSchema } from '../../src/modules/availability/availability.validation';
import { offeringsService } from '../../src/modules/offerings';
import { offeringsRepository } from '../../src/modules/offerings/offerings.repository';
import { createOfferingSchema } from '../../src/modules/offerings/offerings.validation';
import * as trainerShared from '../../src/modules/trainer/trainer.shared';

describe('Phase 3 Offerings, Availability & Conflict Prevention Engine', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates minBatchSize <= maxBatchSize and enforces 1 max for ONE_TO_ONE unless editable', async () => {
    const invalidMinMax = createOfferingSchema.safeParse({
      body: {
        trainerSkillId: '11111111-1111-1111-1111-111111111111',
        trainingMode: 'ONLINE',
        trainingType: 'SMALL_BATCH',
        title: 'Java Batch',
        courseDurationValue: 4,
        courseDurationUnit: 'WEEKS',
        totalSessions: 12,
        price: 5000,
        currency: 'INR',
        minBatchSize: 6,
        maxBatchSize: 3,
      },
    });
    expect(invalidMinMax.success).toBe(false);

    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(offeringsRepository, 'findOwnedTrainerSkill').mockResolvedValue({
      id: 'ts-1',
      trainerProfileId: 'tp-1',
      skill: { name: 'Java' },
      demoVideos: [{ id: 'demo-1', reviewStatus: 'APPROVED' }],
    } as never);
    vi.spyOn(offeringsRepository, 'getTrainingConfigSetting').mockResolvedValue(null);

    await expect(
      offeringsService.createOffering('u-1', {
        trainerSkillId: 'ts-1',
        trainingMode: TrainingMode.ONLINE,
        trainingType: TrainingType.ONE_TO_ONE,
        title: '1-on-1 Java Mentoring',
        courseDurationValue: 4,
        courseDurationUnit: 'WEEKS',
        totalSessions: 8,
        price: 8000,
        currency: 'INR',
        minBatchSize: 1,
        maxBatchSize: 3,
      }),
    ).rejects.toThrow(BadRequestError);
  });

  it('allows ONE_TO_ONE > 1 when platform configuration explicitly sets ONE_TO_ONE editable', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(offeringsRepository, 'findOwnedTrainerSkill').mockResolvedValue({
      id: 'ts-1',
      trainerProfileId: 'tp-1',
      skill: { name: 'Java', category: { name: 'Backend' } },
      demoVideos: [{ id: 'demo-1', reviewStatus: 'APPROVED' }],
    } as never);
    vi.spyOn(offeringsRepository, 'getTrainingConfigSetting').mockResolvedValue({
      id: 'cfg-1',
      key: 'training.configuration',
      value: {
        batchPresets: {
          ONE_TO_ONE: { min: 1, max: 2, editable: true },
        },
      },
      description: null,
      updatedAt: new Date(),
    });
    vi.spyOn(trainerShared, 'recalculateProfileCompletion').mockResolvedValue(90);
    const createSpy = vi.spyOn(offeringsRepository, 'createOffering').mockResolvedValue({
      id: 'off-1',
      trainerProfileId: 'tp-1',
      trainerSkillId: 'ts-1',
      trainingMode: TrainingMode.ONLINE,
      trainingType: TrainingType.ONE_TO_ONE,
      title: '1-on-1 Co-Learner Mentorship',
      description: null,
      courseDurationValue: 4,
      courseDurationUnit: 'WEEKS',
      totalSessions: 8,
      price: 8000 as never,
      currency: 'INR',
      minBatchSize: 1,
      maxBatchSize: 2,
      isActive: true,
      complianceNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      trainerSkill: {
        skill: { name: 'Java', category: { name: 'Backend' } },
      } as never,
      _count: { availabilityRules: 0, batchGroups: 0 },
    } as never);

    const created = await offeringsService.createOffering('u-1', {
      trainerSkillId: 'ts-1',
      trainingMode: TrainingMode.ONLINE,
      trainingType: TrainingType.ONE_TO_ONE,
      title: '1-on-1 Co-Learner Mentorship',
      courseDurationValue: 4,
      courseDurationUnit: 'WEEKS',
      totalSessions: 8,
      price: 8000,
      currency: 'INR',
      minBatchSize: 1,
      maxBatchSize: 2,
    });

    expect(createSpy).toHaveBeenCalled();
    expect(created.maxBatchSize).toBe(2);
  });

  it('rejects overlapping availability rules across skills with 409 Conflict (including same-day & timezone-normalized overlaps)', async () => {
    const conflict = findConflictingRule(
      {
        trainerSkillId: 'ts-react',
        trainingMode: TrainingMode.ONLINE,
        daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED],
        startTime: '19:00',
        endTime: '21:00',
        timeZone: 'Asia/Kolkata',
        effectiveStartDate: '2026-12-07',
        effectiveEndDate: '2026-12-31',
      },
      [
        {
          id: 'rule-java',
          trainerSkillId: 'ts-java',
          skillName: 'Java',
          trainingMode: TrainingMode.ONLINE,
          daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED],
          startTime: '18:00',
          endTime: '20:00',
          timeZone: 'Asia/Kolkata',
          effectiveStartDate: '2026-12-01',
          effectiveEndDate: '2026-12-31',
        },
      ],
    );

    expect(conflict).not.toBeNull();
    expect(conflict?.conflictingSkillName).toBe('Java');

    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(availabilityRepository, 'findOwnedTrainerSkill').mockResolvedValue({
      id: 'ts-react',
      skill: { name: 'React' },
      demoVideos: [{ id: 'demo-react', reviewStatus: 'PENDING' }],
    } as never);
    vi.spyOn(availabilityRepository, 'listActiveRulesByTrainer').mockResolvedValue([
      {
        id: 'rule-java',
        trainerSkillId: 'ts-java',
        trainingMode: TrainingMode.ONLINE,
        daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED],
        startTime: '18:00',
        endTime: '20:00',
        timeZone: 'Asia/Kolkata',
        effectiveStartDate: parseUtcDateOnly('2026-12-01'),
        effectiveEndDate: parseUtcDateOnly('2026-12-31'),
        trainerSkill: { skill: { name: 'Java' } },
      } as never,
    ]);

    await expect(
      availabilityService.createRule('u-1', {
        trainerSkillId: 'ts-react',
        trainingMode: TrainingMode.ONLINE,
        daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED],
        startTime: '19:00',
        endTime: '21:00',
        timeZone: 'Asia/Kolkata',
        sessionDurationMinutes: 60,
        effectiveStartDate: '2026-12-07',
        effectiveEndDate: '2026-12-31',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('allows non-overlapping skill-specific schedules on different days or adjacent time windows', () => {
    // Java Online Mon/Wed 18:00-20:00 + React Online Sat/Sun 10:00-12:00 + Python Online Mon/Wed 20:00-21:00
    const existing = [
      {
        id: 'rule-java',
        trainerSkillId: 'ts-java',
        skillName: 'Java',
        trainingMode: TrainingMode.ONLINE,
        daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED],
        startTime: '18:00',
        endTime: '20:00',
        timeZone: 'Asia/Kolkata',
        effectiveStartDate: '2026-12-01',
        effectiveEndDate: '2026-12-31',
      },
    ];

    const reactWeekendConflict = findConflictingRule(
      {
        trainerSkillId: 'ts-react',
        trainingMode: TrainingMode.ONLINE,
        daysOfWeek: [DayOfWeek.SAT, DayOfWeek.SUN],
        startTime: '10:00',
        endTime: '12:00',
        timeZone: 'Asia/Kolkata',
        effectiveStartDate: '2026-12-01',
        effectiveEndDate: '2026-12-31',
      },
      existing,
    );
    expect(reactWeekendConflict).toBeNull();

    const adjacentSameDayConflict = findConflictingRule(
      {
        trainerSkillId: 'ts-python',
        trainingMode: TrainingMode.ONLINE,
        daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED],
        startTime: '20:00',
        endTime: '21:00',
        timeZone: 'Asia/Kolkata',
        effectiveStartDate: '2026-12-01',
        effectiveEndDate: '2026-12-31',
      },
      existing,
    );
    expect(adjacentSameDayConflict).toBeNull();
  });

  it('validates schedule payload time/date order and excludes blocked dates from generated slots', async () => {
    const badTime = createAvailabilityRuleSchema.safeParse({
      body: {
        trainerSkillId: '11111111-1111-1111-1111-111111111111',
        trainingMode: 'ONLINE',
        daysOfWeek: ['MON'],
        startTime: '20:00',
        endTime: '18:00',
        timeZone: 'Asia/Kolkata',
        sessionDurationMinutes: 60,
        effectiveStartDate: '2026-12-07',
        effectiveEndDate: '2026-12-21',
      },
    });
    expect(badTime.success).toBe(false);

    // 2026-12-07 is MON, 2026-12-09 is WED, 2026-12-14 is MON
    const generated = buildSlotsForRule(
      {
        id: 'rule-1',
        trainerProfileId: 'tp-1',
        trainerSkillId: 'ts-1',
        trainingOfferingId: null,
        trainingMode: TrainingMode.ONLINE,
        daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED],
        startTime: '18:00',
        endTime: '20:00',
        timeZone: 'Asia/Kolkata',
        sessionDurationMinutes: 60,
        capacity: 5,
        effectiveStartDate: '2026-12-07',
        effectiveEndDate: '2026-12-14',
      },
      [
        {
          startDate: parseUtcDateOnly('2026-12-09'),
          endDate: parseUtcDateOnly('2026-12-09'),
          allDay: true,
          startTime: null,
          endTime: null,
        },
        {
          startDate: parseUtcDateOnly('2026-12-14'),
          endDate: parseUtcDateOnly('2026-12-14'),
          allDay: false,
          startTime: '18:00',
          endTime: '19:00',
        },
      ],
    );

    const slotSummary = generated.map((s) => `${formatUtcDateOnly(s.slotDate)}@${s.startTime}-${s.endTime}`);
    expect(slotSummary).toEqual([
      '2026-12-07@18:00-19:00',
      '2026-12-07@19:00-20:00',
      // 2026-12-09 excluded completely (allDay block)
      // 2026-12-14 18:00-19:00 excluded (partial block)
      '2026-12-14@19:00-20:00',
    ]);
  });

  it('enforces ownership checks so Trainer A cannot edit or delete Trainer B offerings or availability rules', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-trainer-a',
      userId: 'user-a',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(offeringsRepository, 'findOwnedOffering').mockResolvedValue(null);
    vi.spyOn(availabilityRepository, 'findOwnedRule').mockResolvedValue(null);

    await expect(
      offeringsService.updateOffering('user-a', 'offering-belonging-to-b', { title: 'Hacked Title' }),
    ).rejects.toThrow(NotFoundError);

    await expect(
      availabilityService.deleteRule('user-a', 'rule-belonging-to-b'),
    ).rejects.toThrow(NotFoundError);
  });

  it('caps profileCompletionPct at 70% without Phase 3 setup and reaches 100% only after modes, offerings, and availability are configured', async () => {
    const baseProfile = {
      id: 'tp-pct',
      photoUrl: 'https://cdn/photo.jpg',
      headline: 'Senior Full Stack Trainer',
      bio: 'Over 8 years delivering enterprise web architecture training.',
      city: 'Hyderabad',
      country: 'India',
      languages: ['English'],
      experiences: [{ id: 'exp-1' }],
      certifications: [{ id: 'cert-1' }],
      documents: [],
      skills: [{ id: 'ts-1', demoVideos: [{ id: 'demo-1' }] }],
      modeSetting: null,
      offerings: [],
      availabilityRules: [],
    };

    const findUniqueSpy = vi
      .spyOn(prisma.trainerProfile, 'findUnique')
      .mockResolvedValueOnce(baseProfile as never)
      .mockResolvedValueOnce({
        ...baseProfile,
        modeSetting: { id: 'ms-1' },
        offerings: [{ id: 'off-1' }],
        availabilityRules: [{ id: 'av-1' }],
      } as never);
    const updateSpy = vi
      .spyOn(prisma.trainerProfile, 'update')
      .mockResolvedValue({} as never);

    const phase2OnlyPct = await trainerShared.recalculateProfileCompletion('tp-pct');
    expect(phase2OnlyPct).toBe(70);

    const fullPct = await trainerShared.recalculateProfileCompletion('tp-pct');
    expect(fullPct).toBe(100);
    expect(findUniqueSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).toHaveBeenCalledTimes(2);
  });

  it('rejects intra-batch overlapping multi-window schedules before persisting', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(availabilityRepository, 'findOwnedTrainerSkill').mockResolvedValue({
      id: 'ts-1',
      skill: { name: 'Python' },
      demoVideos: [{ id: 'demo-py', reviewStatus: 'APPROVED' }],
    } as never);
    vi.spyOn(availabilityRepository, 'listActiveRulesByTrainer').mockResolvedValue([]);

    await expect(
      availabilityService.createRulesBatch('u-1', {
        trainerSkillId: 'ts-1',
        trainingMode: TrainingMode.ONLINE,
        timeZone: 'Asia/Kolkata',
        sessionDurationMinutes: 60,
        effectiveStartDate: '2026-12-07',
        effectiveEndDate: '2026-12-31',
        schedules: [
          { daysOfWeek: [DayOfWeek.MON, DayOfWeek.WED], startTime: '09:00', endTime: '11:00' },
          { daysOfWeek: [DayOfWeek.MON], startTime: '10:30', endTime: '12:00' },
        ],
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('blocks creating availability slots when the skill has no uploaded demo video', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(availabilityRepository, 'findOwnedTrainerSkill').mockResolvedValue({
      id: 'ts-nodemo',
      skill: { name: 'Docker' },
      demoVideos: [],
    } as never);

    await expect(
      availabilityService.createRulesBatch('u-1', {
        trainerSkillId: 'ts-nodemo',
        trainingMode: TrainingMode.ONLINE,
        timeZone: 'Asia/Kolkata',
        sessionDurationMinutes: 60,
        effectiveStartDate: '2026-12-07',
        effectiveEndDate: '2026-12-31',
        schedules: [
          { daysOfWeek: [DayOfWeek.MON], startTime: '09:00', endTime: '10:00' },
        ],
      }),
    ).rejects.toThrow(BadRequestError);
  });

  it('returns empty results cleanly when date/time filter range is inverted and filters conflicts by date/time', async () => {
    const invertedSlots = await availabilityRepository.findSlots({
      page: 1,
      limit: 20,
      fromDate: '2028-06-07',
      toDate: '2026-12-03',
    });
    expect(invertedSlots).toEqual({ items: [], total: 0 });

    const invertedRules = await availabilityRepository.findManyRulesAdmin({
      page: 1,
      limit: 20,
      fromTime: '18:00',
      toTime: '09:00',
    });
    expect(invertedRules).toEqual({ items: [], total: 0 });
  });

  it('blocks creating a training offering when the skill has no uploaded demo video', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(offeringsRepository, 'findOwnedTrainerSkill').mockResolvedValue({
      id: 'ts-nodemo',
      trainerProfileId: 'tp-1',
      skill: { name: 'Java' },
      demoVideos: [],
    } as never);

    await expect(
      offeringsService.createOffering('u-1', {
        trainerSkillId: 'ts-nodemo',
        trainingMode: TrainingMode.ONLINE,
        trainingType: TrainingType.ONE_TO_ONE,
        title: 'Java 1-on-1',
        courseDurationValue: 4,
        courseDurationUnit: 'WEEKS',
        totalSessions: 8,
        price: 5000,
        currency: 'INR',
        minBatchSize: 1,
        maxBatchSize: 1,
      }),
    ).rejects.toThrow(BadRequestError);
  });
});
