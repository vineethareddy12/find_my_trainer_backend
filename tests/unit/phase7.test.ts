import { BookingStatus, ReviewModerationStatus } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { BadRequestError, ConflictError, ForbiddenError } from '../../src/common/errors';
import { prisma } from '../../src/config/database';
import { env } from '../../src/config/env';
import { emailService } from '../../src/integrations/email/email.service';
import { paymentService } from '../../src/integrations/payments/payment.service';
import { buildCsvString } from '../../src/modules/admin/reports/reports.mapper';
import { reportsRepository } from '../../src/modules/admin/reports/reports.repository';
import { reportsService } from '../../src/modules/admin/reports/reports.service';
import { notificationsService } from '../../src/modules/notifications';
import { notificationsRepository } from '../../src/modules/notifications/notifications.repository';
import { reviewsService } from '../../src/modules/reviews';
import { reviewsRepository } from '../../src/modules/reviews/reviews.repository';

describe('Phase 7 — Reviews Moderation, Analytics Reports, Templates & Payment Readiness', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(notificationsService, 'notifyUser').mockResolvedValue({} as never);
    vi.spyOn(notificationsService, 'notifyAdmins').mockResolvedValue(undefined);
  });

  it('enforces COMPLETED booking ownership and single-review-per-booking rule', async () => {
    vi.spyOn(reviewsRepository, 'findBookingForReview').mockResolvedValue({
      id: 'bk-1',
      bookingNumber: 'MT-2026-00001',
      applicantUserId: 'app-1',
      requestedTrainerId: 'tp-1',
      assignedTrainerId: 'tp-1',
      status: BookingStatus.CONFIRMED,
      review: null,
    } as never);

    await expect(
      reviewsService.submitReview('app-1', { bookingId: 'bk-1', rating: 5, comment: 'Great' }),
    ).rejects.toThrow(BadRequestError);

    vi.spyOn(reviewsRepository, 'findBookingForReview').mockResolvedValue({
      id: 'bk-1',
      bookingNumber: 'MT-2026-00001',
      applicantUserId: 'app-other',
      requestedTrainerId: 'tp-1',
      assignedTrainerId: 'tp-1',
      status: BookingStatus.COMPLETED,
      review: null,
    } as never);

    await expect(
      reviewsService.submitReview('app-1', { bookingId: 'bk-1', rating: 5 }),
    ).rejects.toThrow(ForbiddenError);

    vi.spyOn(reviewsRepository, 'findBookingForReview').mockResolvedValue({
      id: 'bk-1',
      bookingNumber: 'MT-2026-00001',
      applicantUserId: 'app-1',
      requestedTrainerId: 'tp-1',
      assignedTrainerId: 'tp-1',
      status: BookingStatus.COMPLETED,
      review: { id: 'rev-existing' },
    } as never);

    await expect(
      reviewsService.submitReview('app-1', { bookingId: 'bk-1', rating: 5 }),
    ).rejects.toThrow(ConflictError);
  });

  it('moderates review and recalculates TrainerProfile rating & reviewCount transactionally', async () => {
    const baseReview = {
      id: 'rev-1',
      bookingId: 'bk-1',
      trainerProfileId: 'tp-1',
      applicantUserId: 'app-1',
      rating: 5,
      title: 'Excellent Spring Boot bootcamp',
      comment: 'Practical labs and clear pacing',
      status: ReviewModerationStatus.PENDING,
      isApproved: false,
      isReported: false,
      reportReason: null,
      moderationNotes: null,
      moderatedByUserId: null,
      moderatedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      trainerProfile: { user: { fullName: 'Vineetha Busireddy' } },
      applicantUser: { fullName: 'Sravya Rao' },
      booking: { bookingNumber: 'MT-2026-00001' },
    };
    vi.spyOn(reviewsRepository, 'findById').mockResolvedValue(baseReview as never);

    const profileUpdateMock = vi.fn().mockResolvedValue({});
    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const fakeTx = {
        trainerReview: {
          update: vi.fn().mockResolvedValue({
            ...baseReview,
            status: ReviewModerationStatus.APPROVED,
            isApproved: true,
            moderatedAt: new Date(),
          }),
          aggregate: vi.fn().mockResolvedValue({
            _avg: { rating: 4.5 },
            _count: { id: 2 },
          }),
        },
        trainerProfile: { update: profileUpdateMock },
        adminAuditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      return fn(fakeTx as never);
    });

    const dto = await reviewsService.adminModerateReview('rev-1', 'admin-1', {
      action: 'APPROVE',
      moderationNotes: 'Verified authentic student feedback',
    });

    expect(dto.status).toBe(ReviewModerationStatus.APPROVED);
    expect(dto.isApproved).toBe(true);
    expect(profileUpdateMock).toHaveBeenCalledWith({
      where: { id: 'tp-1' },
      data: { averageRating: 4.5, reviewCount: 2 },
    });
  });

  it('computes real PostgreSQL summary metrics and generates formula-safe CSV exports', async () => {
    const now = new Date('2026-12-04T06:00:00.000Z');
    vi.spyOn(reportsRepository, 'fetchSummaryAggregates').mockResolvedValue({
      totalTrainers: 4,
      publishedTrainers: 2,
      pendingTrainerApprovals: 1,
      pendingDemoReviews: 1,
      totalApplicants: 10,
      studentApplicants: 7,
      corporateApplicants: 3,
      totalBookings: 6,
      pendingBookings: 2,
      confirmedBookings: 2,
      completedBookings: 1,
      cancelledBookings: 1,
      totalCorporateRequests: 2,
      confirmedCorporateBookings: 1,
      pendingReviewsModeration: 1,
      statusGroups: [
        { status: BookingStatus.CONFIRMED, _count: { id: 2 } },
        { status: BookingStatus.COMPLETED, _count: { id: 1 } },
      ],
      modeGroups: [{ trainingMode: 'ONLINE', _count: { id: 5 } }],
      bookingsForAnalytics: [
        { createdAt: now, trainerSkill: { skill: { name: 'Node.js' } } },
        { createdAt: now, trainerSkill: { skill: { name: 'Node.js' } } },
      ],
      confirmationsForTurnaround: [
        { confirmedAt: now, booking: { createdAt: new Date('2026-12-04T04:00:00.000Z') } },
      ],
      applicantBookingCounts: [
        { applicantUserId: 'u-1', _count: { id: 3 } },
        { applicantUserId: 'u-2', _count: { id: 1 } },
      ],
      topTrainerRows: [],
      recentAuditRows: [],
    } as never);

    const summary = await reportsService.getSummary(6);
    expect(summary.kpis.averageTurnaroundHours).toBe(2);
    expect(summary.kpis.repeatApplicantRatePct).toBe(50);
    expect(summary.skillDemand[0]).toEqual({ label: 'Node.js', count: 2 });
    expect(summary.kpis.paymentGateway.mode).toBe('manual_invoicing');

    // Formula injection neutralization check
    const csv = buildCsvString(['Name', 'Note'], [['=CMD()', '@SUM(1,2)']]);
    expect(csv).toContain("'=CMD()");
    expect(csv).toContain("'@SUM(1,2)");
    await expect(
      paymentService.createPaymentIntent({
        amountMinorUnits: 50000,
        currency: 'INR',
        receiptReference: 'MT-1',
      }),
    ).rejects.toThrow(/not configured/i);
  });

  it('validates notification template placeholders and blocks unauthenticated admin endpoints', async () => {
    vi.spyOn(notificationsRepository, 'findTemplateById').mockResolvedValue({
      id: 'tpl-1',
      key: 'BOOKING_CONFIRMED',
      name: 'Booking Confirmed',
      channel: 'EMAIL_AND_IN_APP',
      subjectTemplate: 'Confirmed {{bookingNumber}}',
      bodyTemplate: 'Hello {{applicantName}}',
      placeholdersJson: ['bookingNumber', 'applicantName'],
      isActive: true,
      updatedAt: new Date(),
    } as never);

    await expect(
      notificationsService.updateTemplate('tpl-1', 'admin-1', {
        subjectTemplate: 'Confirmed {{bookingNumber}}',
        bodyTemplate: 'Invalid {{unknownToken}}',
      }),
    ).rejects.toThrow(BadRequestError);

    const app = createApp();
    const res = await request(app).get('/api/v1/admin/reports/summary');
    expect([401, 403]).toContain(res.status);
  });

  it('dispatches email over HTTPS when EMAIL_PROVIDER=brevo', async () => {
    const prevProvider = env.EMAIL_PROVIDER;
    const prevKey = env.BREVO_API_KEY;
    const prevFrom = env.EMAIL_FROM;
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = 'xkeysib-test-key';
    env.EMAIL_FROM = 'Find My Trainer <sender@gmail.com>';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: 'brevo-msg-1' }),
    } as Response);

    try {
      const result = await emailService.send({
        to: 'student@gmail.com',
        subject: 'Verify Account',
        html: '<p>Hello</p>',
        text: 'Hello',
      });
      expect(result).toEqual({
        delivered: true,
        provider: 'brevo',
        messageId: 'brevo-msg-1',
      });
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.brevo.com/v3/smtp/email',
        expect.objectContaining({ method: 'POST' }),
      );
    } finally {
      env.EMAIL_PROVIDER = prevProvider;
      env.BREVO_API_KEY = prevKey;
      env.EMAIL_FROM = prevFrom;
    }
  });
});
