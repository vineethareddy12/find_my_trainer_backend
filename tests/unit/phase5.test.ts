import {
  BookingMessageChannel,
  BookingStatus,
  RoleCode,
  SlotStatus,
  TrainingMode,
  TrainingType,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { BadRequestError, ConflictError, ForbiddenError } from '../../src/common/errors';
import { prisma } from '../../src/config/database';
import { emailService } from '../../src/integrations/email/email.service';
import { ADMIN_QUEUE_STATUS_MAP, bookingsService } from '../../src/modules/bookings';
import { bookingsRepository } from '../../src/modules/bookings/bookings.repository';
import { notificationsService } from '../../src/modules/notifications';
import { notificationsRepository } from '../../src/modules/notifications/notifications.repository';
import * as trainerShared from '../../src/modules/trainer/trainer.shared';

function makeDetailRecord(overrides: Record<string, unknown> = {}) {
  const d = new Date('2026-12-15T00:00:00.000Z');
  return {
    id: 'bk-1',
    bookingNumber: 'MT-2026-00001',
    applicantUserId: 'user-app-1',
    requestedTrainerId: 'tp-1',
    assignedTrainerId: 'tp-1',
    trainerSkillId: 'ts-1',
    trainingOfferingId: 'off-1',
    availabilitySlotId: 'slot-1',
    batchGroupId: null,
    trainingMode: TrainingMode.ONLINE,
    trainingType: TrainingType.SMALL_BATCH,
    learnersCount: 2,
    preferredDate: d,
    preferredStartTime: '10:00',
    preferredEndTime: '11:00',
    timeZone: 'Asia/Kolkata',
    preferredStartUtc: new Date('2026-12-15T04:30:00.000Z'),
    preferredEndUtc: new Date('2026-12-15T05:30:00.000Z'),
    confirmedDate: null,
    confirmedStartTime: null,
    confirmedEndTime: null,
    confirmedStartUtc: null,
    confirmedEndUtc: null,
    learningGoals: 'Master Spring Boot microservices',
    applicantNotes: null,
    adminNotes: null,
    meetingLinkOrVenue: null,
    cancellationReason: null,
    rescheduleRequestedDate: null,
    rescheduleRequestedStart: null,
    rescheduleRequestedEnd: null,
    rescheduleReason: null,
    requiresReplacementApproval: false,
    replacementApprovedByApplicant: null,
    priorStatusBeforeReschedule: null,
    adminQuotedFee: null,
    adminQuotedCurrency: null,
    trainerPayoutFee: null,
    trainerPayoutCurrency: null,
    status: BookingStatus.REQUESTED,
    createdAt: d,
    updatedAt: d,
    applicantUser: { id: 'user-app-1', fullName: 'Aarav Rao', email: 'aarav@example.com' },
    requestedTrainer: { id: 'tp-1', userId: 'user-tr-1', user: { fullName: 'Vineetha Busireddy' } },
    assignedTrainer: { id: 'tp-1', userId: 'user-tr-1', user: { fullName: 'Vineetha Busireddy' } },
    trainerSkill: { id: 'ts-1', skill: { name: 'Java' } },
    trainingOffering: { id: 'off-1', title: 'Java Bootcamp', price: 12000, currency: 'INR' },
    confirmation: null,
    assignments: [],
    responses: [],
    statusHistory: [],
    ...overrides,
  };
}

describe('Phase 5 Centralized Booking Workflow & Notifications', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(notificationsService, 'notifyUser').mockResolvedValue({} as never);
    vi.spyOn(notificationsService, 'notifyAdmins').mockResolvedValue(undefined);
  });

  it('defines all 13 Admin booking queues cleanly', () => {
    expect(Object.keys(ADMIN_QUEUE_STATUS_MAP)).toHaveLength(13);
    expect(ADMIN_QUEUE_STATUS_MAP.CONFIRMED).toEqual([BookingStatus.CONFIRMED]);
    expect(ADMIN_QUEUE_STATUS_MAP.RESCHEDULE_REQUESTS).toEqual([BookingStatus.RESCHEDULE_REQUESTED]);
  });

  it('blocks trainer from confirming bookings (403) and blocks access to unassigned bookings (403)', async () => {
    const app = createApp();
    // Unauthenticated call returns 401; direct controller guard throws ForbiddenError (403)
    const unauthConfirm = await request(app).post('/api/v1/trainer/bookings/11111111-1111-1111-1111-111111111111/confirm');
    expect([401, 403]).toContain(unauthConfirm.status);

    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-other',
      userId: 'user-tr-other',
    } as never);
    vi.spyOn(bookingsRepository, 'findDetailById').mockResolvedValue(
      makeDetailRecord({ assignedTrainerId: 'tp-1', status: BookingStatus.ASSIGNED_TO_TRAINER }) as never,
    );

    await expect(
      bookingsService.getTrainerBookingDetail('bk-1', 'user-tr-other'),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      bookingsService.trainerRespond('bk-1', 'user-tr-other', { decision: 'ACCEPT' }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('records trainer ACCEPT -> ACCEPTED_BY_TRAINER without self-confirming, and REJECT -> REJECTED_BY_TRAINER', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'user-tr-1',
    } as never);
    vi.spyOn(bookingsRepository, 'findDetailById').mockResolvedValue(
      makeDetailRecord({ status: BookingStatus.ASSIGNED_TO_TRAINER }) as never,
    );

    const acceptedRecord = makeDetailRecord({ status: BookingStatus.ACCEPTED_BY_TRAINER });
    const rejectedRecord = makeDetailRecord({ status: BookingStatus.REJECTED_BY_TRAINER });

    vi.spyOn(prisma, '$transaction')
      .mockImplementationOnce(async (fn) => {
        const fakeTx = {
          bookingAssignment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
          bookingResponse: { create: vi.fn().mockResolvedValue({}) },
          booking: {
            update: vi.fn().mockResolvedValue({}),
            findUniqueOrThrow: vi.fn().mockResolvedValue(acceptedRecord),
          },
          bookingStatusHistory: { create: vi.fn().mockResolvedValue({}) },
        };
        return fn(fakeTx as never);
      })
      .mockImplementationOnce(async (fn) => {
        const fakeTx = {
          bookingAssignment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
          bookingResponse: { create: vi.fn().mockResolvedValue({}) },
          booking: {
            update: vi.fn().mockResolvedValue({}),
            findUniqueOrThrow: vi.fn().mockResolvedValue(rejectedRecord),
          },
          bookingStatusHistory: { create: vi.fn().mockResolvedValue({}) },
        };
        return fn(fakeTx as never);
      });

    const resAccept = await bookingsService.trainerRespond('bk-1', 'user-tr-1', {
      decision: 'ACCEPT',
      remarksForAdmin: 'Available at requested slot.',
    });
    expect(resAccept.status).toBe(BookingStatus.ACCEPTED_BY_TRAINER);

    const resReject = await bookingsService.trainerRespond('bk-1', 'user-tr-1', {
      decision: 'REJECT',
      reason: 'Travelling on those dates',
    });
    expect(resReject.status).toBe(BookingStatus.REJECTED_BY_TRAINER);
  });

  it('prevents Admin confirmation when trainer has an overlapping CONFIRMED booking (409)', async () => {
    vi.spyOn(bookingsRepository, 'findDetailById').mockResolvedValue(
      makeDetailRecord({ status: BookingStatus.ACCEPTED_BY_TRAINER }) as never,
    );

    vi.spyOn(bookingsRepository, 'findOverlappingConfirmedBooking').mockResolvedValue({
      id: 'bk-existing',
      bookingNumber: 'MT-2026-00000',
      confirmedDate: new Date('2026-12-15T00:00:00.000Z'),
      confirmedStartTime: '10:00',
      confirmedEndTime: '11:00',
    });

    vi.spyOn(prisma, '$transaction').mockImplementation(async (fn) => fn({} as never));

    await expect(
      bookingsService.adminConfirmBooking('bk-1', 'admin-1', {}),
    ).rejects.toThrow(ConflictError);
  });

  it('prevents Admin confirmation beyond slot totalCapacity (409) and restores seats on cancellation', async () => {
    vi.spyOn(bookingsRepository, 'findDetailById').mockResolvedValue(
      makeDetailRecord({ status: BookingStatus.ACCEPTED_BY_TRAINER, learnersCount: 3 }) as never,
    );
    vi.spyOn(bookingsRepository, 'findOverlappingConfirmedBooking').mockResolvedValue(null);

    const slotUpdateMock = vi.fn().mockResolvedValue({});
    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const tx = {
        trainingOffering: { findUnique: vi.fn().mockResolvedValue({ id: 'off-1', maxBatchSize: 5, minBatchSize: 1, title: 'Batch' }) },
        batchGroup: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: 'bg-1' }),
        },
        availabilitySlot: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'slot-1',
            totalCapacity: 4,
            bookedSeats: 2, // 2 + 3 = 5 > 4 -> must conflict!
            status: SlotStatus.AVAILABLE,
          }),
          update: slotUpdateMock,
        },
      };
      return fn(tx as never);
    });

    await expect(
      bookingsService.adminConfirmBooking('bk-1', 'admin-1', {}),
    ).rejects.toThrow(ConflictError);
    expect(slotUpdateMock).not.toHaveBeenCalled();

    // Now test seat restoration on cancelling a CONFIRMED booking
    const confirmedDetail = makeDetailRecord({
      status: BookingStatus.CONFIRMED,
      learnersCount: 2,
      confirmation: {
        id: 'conf-1',
        bookingId: 'bk-1',
        confirmedById: 'admin-1',
        availabilitySlotId: 'slot-1',
        batchGroupId: 'bg-1',
        confirmedDate: new Date('2026-12-15T00:00:00.000Z'),
        confirmedStartTime: '10:00',
        confirmedEndTime: '11:00',
        timeZone: 'Asia/Kolkata',
        meetingLinkOrVenue: 'Zoom',
        finalFee: 12000,
        currency: 'INR',
        confirmedAt: new Date(),
      },
    });
    vi.spyOn(bookingsRepository, 'findDetailById').mockResolvedValue(confirmedDetail as never);

    const restoreSlotSpy = vi.fn().mockResolvedValue({});
    const restoreBatchSpy = vi.fn().mockResolvedValue({});
    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const tx = {
        availabilitySlot: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'slot-1',
            totalCapacity: 4,
            bookedSeats: 4,
            status: SlotStatus.FULL,
          }),
          update: restoreSlotSpy,
        },
        batchGroup: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'bg-1',
            maxBatchSize: 5,
            enrolledCount: 5,
            status: 'FULL',
          }),
          update: restoreBatchSpy,
        },
        bookingParticipant: { updateMany: vi.fn().mockResolvedValue({}) },
        bookingAssignment: { updateMany: vi.fn().mockResolvedValue({}) },
        booking: {
          update: vi.fn().mockResolvedValue({}),
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            ...confirmedDetail,
            status: BookingStatus.CANCELLED,
            cancellationReason: 'Plan changed',
          }),
        },
        bookingStatusHistory: { create: vi.fn().mockResolvedValue({}) },
      };
      return fn(tx as never);
    });

    const cancelled = await bookingsService.cancelByApplicant('bk-1', 'user-app-1', 'Plan changed');
    expect(cancelled.status).toBe(BookingStatus.CANCELLED);
    expect(restoreSlotSpy).toHaveBeenCalledWith({
      where: { id: 'slot-1' },
      data: { bookedSeats: 2, status: SlotStatus.AVAILABLE },
    });
    expect(restoreBatchSpy).toHaveBeenCalledWith({
      where: { id: 'bg-1' },
      data: { enrolledCount: 3, status: 'OPEN' },
    });
  });

  it('dispatches real notification records and transactional emails via notificationsService', async () => {
    vi.restoreAllMocks();
    vi.spyOn(notificationsRepository, 'create').mockResolvedValue({
      id: 'notif-1',
      userId: 'u-1',
      type: 'BOOKING_CONFIRMED',
      title: 'Booking Confirmed',
      message: 'Session confirmed',
      link: '/applicant/bookings',
      isRead: false,
      readAt: null,
      metadata: null,
      createdAt: new Date('2026-12-03T10:00:00.000Z'),
    } as never);
    const emailSpy = vi.spyOn(emailService, 'send').mockResolvedValue(undefined);

    const dto = await notificationsService.notifyUser({
      userId: 'u-1',
      email: 'learner@example.com',
      type: 'BOOKING_CONFIRMED',
      title: 'Booking Confirmed',
      message: 'Session confirmed',
      link: '/applicant/bookings',
    });

    expect(dto.id).toBe('notif-1');
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'learner@example.com',
      }),
    );
  });

  it('blocks direct phone numbers, emails, and links in Applicant/Trainer coordinator messages and enforces channel isolation', async () => {
    vi.spyOn(bookingsRepository, 'findDetailById').mockResolvedValue(
      makeDetailRecord({ status: BookingStatus.CONFIRMED }) as never,
    );

    await expect(
      bookingsService.sendApplicantMessage('bk-1', 'user-app-1', 'Call me at +91 9876543210'),
    ).rejects.toThrow(BadRequestError);

    await expect(
      bookingsService.sendApplicantMessage('bk-1', 'user-app-1', 'Email me at learner@gmail.com'),
    ).rejects.toThrow(BadRequestError);

    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'user-tr-1',
    } as never);

    await expect(
      bookingsService.sendTrainerMessage('bk-1', 'user-tr-1', 'Join my personal https://zoom.us/j/12345'),
    ).rejects.toThrow(BadRequestError);

    const createMsgSpy = vi.spyOn(bookingsRepository, 'createMessage').mockResolvedValue({
      id: 'msg-1',
      bookingId: 'bk-1',
      senderUserId: 'user-tr-1',
      senderRole: RoleCode.TRAINER,
      channel: BookingMessageChannel.TRAINER_ADMIN,
      body: 'Please ask learners to install Node 22 before Monday.',
      relayedFromId: null,
      createdAt: new Date('2026-12-03T11:00:00.000Z'),
      senderUser: { fullName: 'Vineetha Busireddy' },
    } as never);

    const safeMsg = await bookingsService.sendTrainerMessage(
      'bk-1',
      'user-tr-1',
      'Please ask learners to install Node 22 before Monday.',
    );
    expect(safeMsg.channel).toBe(BookingMessageChannel.TRAINER_ADMIN);
    expect(safeMsg.senderLabel).toBe('You');
    expect(createMsgSpy).toHaveBeenCalledWith(
      expect.objectContaining({ channel: BookingMessageChannel.TRAINER_ADMIN }),
    );
  });

  it('lets Admin update official Applicant pricing and Trainer payout, keeping them isolated per role', async () => {
    const pricedRecord = makeDetailRecord({
      status: BookingStatus.ACCEPTED_BY_TRAINER,
      adminQuotedFee: 14500,
      adminQuotedCurrency: 'INR',
      trainerPayoutFee: 9000,
      trainerPayoutCurrency: 'INR',
    });

    vi.spyOn(bookingsRepository, 'findDetailById').mockResolvedValue(pricedRecord as never);
    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const tx = {
        booking: {
          update: vi.fn().mockResolvedValue({}),
          findUniqueOrThrow: vi.fn().mockResolvedValue(pricedRecord),
        },
        bookingStatusHistory: { create: vi.fn().mockResolvedValue({}) },
      };
      return fn(tx as never);
    });

    const updated = await bookingsService.adminUpdatePricing('bk-1', 'admin-1', {
      finalFee: 14500,
      currency: 'INR',
      trainerPayoutFee: 9000,
      trainerPayoutCurrency: 'INR',
      notes: 'Custom group package rate set by Admin',
    });
    expect(updated.adminQuotedFee).toBe(14500);
    expect(updated.trainerPayoutFee).toBe(9000);
    expect(updated.offeringPrice).toBe(12000);

    // Applicant sees ONLY Applicant fee (never trainer payout or trainer quoted rate)
    const applicantView = await bookingsService.getApplicantBookingDetail('bk-1', 'user-app-1');
    expect(applicantView.adminQuotedFee).toBe(14500);
    expect(applicantView.trainerPayoutFee).toBeNull();
    expect(applicantView.offeringPrice).toBeNull();

    // Trainer sees ONLY Your Quoted Rate + Payout Given by Admin (never Applicant fee)
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'user-tr-1',
    } as never);
    const trainerView = await bookingsService.getTrainerBookingDetail('bk-1', 'user-tr-1');
    expect(trainerView.adminQuotedFee).toBeNull();
    expect(trainerView.trainerPayoutFee).toBe(9000);
    expect(trainerView.offeringPrice).toBe(12000);
  });
});
