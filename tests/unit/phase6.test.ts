import {
  BookingStatus,
  CorporateDeliveryMode,
  CorporateQuotationStatus,
  CorporateRequestStatus,
  CorporateShortlistStatus,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { BadRequestError, ConflictError, ForbiddenError } from '../../src/common/errors';
import { prisma } from '../../src/config/database';
import { bookingsRepository } from '../../src/modules/bookings/bookings.repository';
import { corporateService } from '../../src/modules/corporate';
import { corporateRepository } from '../../src/modules/corporate/corporate.repository';
import { notificationsService } from '../../src/modules/notifications';
import * as trainerShared from '../../src/modules/trainer/trainer.shared';

function makeCorporateDetailRecord(overrides: Record<string, unknown> = {}) {
  const now = new Date('2026-12-03T10:00:00.000Z');
  const start = new Date('2026-12-20T00:00:00.000Z');
  return {
    id: 'cr-1',
    referenceCode: 'CORP-2026-00001',
    corporateClientId: 'cc-1',
    applicantUserId: 'user-app-1',
    technologyScope: 'Spring Boot & Kubernetes',
    trainingObjectives: 'Hands-on microservices upskilling for 25 engineers',
    participantCount: 25,
    deliveryMode: CorporateDeliveryMode.ONLINE,
    preferredStartDate: start,
    preferredEndDate: new Date('2026-12-24T00:00:00.000Z'),
    preferredStartTime: '09:00',
    preferredEndTime: '17:00',
    applicantTimezone: 'Asia/Kolkata',
    durationHours: 32,
    durationDays: 5,
    locationCity: 'Hyderabad',
    locationVenue: null,
    status: CorporateRequestStatus.SUBMITTED,
    adminNotes: 'Enterprise client',
    selectedTrainerProfileId: null,
    bookingId: null,
    createdAt: now,
    updatedAt: now,
    corporateClient: {
      id: 'cc-1',
      applicantUserId: 'user-app-1',
      companyName: 'Acme Systems Pvt Ltd',
      contactPersonName: 'Sravya Rao',
      contactEmail: 'ld@acme.example.com',
      contactPhone: '+919900011223',
      billingAddress: 'HITEC City, Hyderabad',
      gstOrTaxId: '36ABCDE1234F1Z5',
      createdAt: now,
      updatedAt: now,
      _count: { requests: 1 },
    },
    selectedTrainerProfile: null,
    booking: null,
    shortlists: [
      {
        id: 'sl-1',
        corporateRequestId: 'cr-1',
        trainerProfileId: 'tp-1',
        status: CorporateShortlistStatus.TRAINER_AVAILABLE,
        inquiryNotes: 'Admin shortlisted for enterprise Java cohort',
        trainerResponseNote: 'Available across requested 5 days',
        trainerProposedFee: 120000,
        currency: 'INR',
        respondedAt: now,
        createdAt: now,
        updatedAt: now,
        trainerProfile: {
          id: 'tp-1',
          headline: 'Principal Java Architect',
          city: 'Hyderabad',
          user: {
            id: 'user-tr-1',
            fullName: 'Vineetha Busireddy',
            email: 'trainer@example.com',
          },
        },
      },
    ],
    quotations: [
      {
        id: 'qt-1',
        quotationNumber: 'QT-2026-00001',
        corporateRequestId: 'cr-1',
        version: 1,
        title: '5-Day Spring Boot & Kubernetes Corporate Bootcamp',
        lineItems: [
          {
            label: 'Instructor-led Bootcamp (5 days)',
            description: 'Live lab-driven training for up to 25 engineers',
            quantity: 5,
            unitPrice: 35000,
            lineTotal: 175000,
          },
        ],
        subtotalAmount: 175000,
        taxAmount: 31500,
        totalAmount: 206500,
        currency: 'INR',
        validUntil: new Date('2026-12-30T00:00:00.000Z'),
        termsAndConditions: '50% advance, 50% on completion',
        status: CorporateQuotationStatus.SENT,
        createdByUserId: 'admin-1',
        createdByUser: { fullName: 'Platform Administrator' },
        sentAt: now,
        decidedAt: null,
        decisionRemarks: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    _count: { shortlists: 1, quotations: 1 },
    ...overrides,
  };
}

describe('Phase 6 — Corporate Training & Quotation Workflow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(notificationsService, 'notifyUser').mockResolvedValue({} as never);
    vi.spyOn(notificationsService, 'notifyAdmins').mockResolvedValue(undefined);
  });

  it('creates corporate client + request with CORP-YYYY-NNNNN and masks internal bids for applicant', async () => {
    vi.spyOn(corporateRepository, 'countRequestsByPrefix').mockResolvedValue(0);

    const createdRecord = makeCorporateDetailRecord({ shortlists: [makeCorporateDetailRecord().shortlists[0]], quotations: [] });
    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const fakeTx = {
        corporateClient: { upsert: vi.fn().mockResolvedValue({ id: 'cc-1' }) },
        corporateTrainingRequest: { create: vi.fn().mockResolvedValue(createdRecord) },
      };
      return fn(fakeTx as never);
    });

    const dto = await corporateService.createRequest('user-app-1', {
      companyName: 'Acme Systems Pvt Ltd',
      contactPersonName: 'Sravya Rao',
      contactEmail: 'ld@acme.example.com',
      contactPhone: '+919900011223',
      technologyScope: 'Spring Boot & Kubernetes',
      participantCount: 25,
      deliveryMode: CorporateDeliveryMode.ONLINE,
      preferredStartDate: '2026-12-20',
      preferredEndDate: '2026-12-24',
      preferredStartTime: '09:00',
      preferredEndTime: '17:00',
      applicantTimezone: 'Asia/Kolkata',
    });

    expect(dto.referenceCode).toBe('CORP-2026-00001');
    expect(dto.status).toBe(CorporateRequestStatus.SUBMITTED);
    // Internal trainer shortlists and private adminNotes must never leak to corporate applicants
    expect(dto.shortlists).toEqual([]);
    expect(dto.adminNotes).toBeNull();
    expect(notificationsService.notifyAdmins).toHaveBeenCalledTimes(1);
    expect(notificationsService.notifyUser).toHaveBeenCalledTimes(1);
  });

  it('enforces shortlist trainer isolation (403) and masks corporate PII on trainer inquiries', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-other',
      userId: 'user-tr-other',
    } as never);

    const record = makeCorporateDetailRecord();
    vi.spyOn(corporateRepository, 'findShortlistEntryById').mockResolvedValue({
      id: 'sl-1',
      corporateRequestId: 'cr-1',
      trainerProfileId: 'tp-1',
      status: CorporateShortlistStatus.INQUIRY_SENT,
      inquiryNotes: 'Available for enterprise batch?',
      trainerResponseNote: null,
      trainerProposedFee: null,
      currency: 'INR',
      respondedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      corporateRequest: record,
      trainerProfile: record.shortlists[0].trainerProfile,
    } as never);

    await expect(
      corporateService.respondToTrainerInquiry('sl-1', 'user-tr-other', {
        available: true,
        trainerProposedFee: 110000,
      }),
    ).rejects.toThrow(ForbiddenError);

    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'user-tr-1',
    } as never);
    vi.spyOn(corporateRepository, 'findTrainerInquiries').mockResolvedValue({
      items: [
        {
          id: 'sl-1',
          corporateRequestId: 'cr-1',
          trainerProfileId: 'tp-1',
          status: CorporateShortlistStatus.INQUIRY_SENT,
          inquiryNotes: 'Enterprise cohort inquiry',
          trainerResponseNote: null,
          trainerProposedFee: null,
          currency: 'INR',
          respondedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          corporateRequest: record,
        } as never,
      ],
      total: 1,
    });

    const list = await corporateService.listTrainerInquiries('user-tr-1', { page: 1, limit: 20 });
    expect(list.items).toHaveLength(1);
    expect(list.items[0].organizationSectorLabel).toContain('Admin-Managed');
    expect((list.items[0] as unknown as Record<string, unknown>).contactEmail).toBeUndefined();
    expect((list.items[0] as unknown as Record<string, unknown>).totalAmount).toBeUndefined();
  });

  it('requires authentication/admin authorization on admin corporate governance endpoints', async () => {
    const app = createApp();
    const res = await request(app).post('/api/v1/admin/corporate/requests/11111111-1111-1111-1111-111111111111/finalize');
    expect([401, 403]).toContain(res.status);
  });

  it('generates versioned QT-YYYY-NNNNN quotation with subtotal + tax calculation and handles client decision', async () => {
    const record = makeCorporateDetailRecord({ status: CorporateRequestStatus.SHORTLISTING });
    vi.spyOn(corporateRepository, 'findDetailById').mockResolvedValue(record as never);
    vi.spyOn(corporateRepository, 'countQuotationsByPrefix').mockResolvedValue(2);
    vi.spyOn(corporateRepository, 'countQuotationsForRequest').mockResolvedValue(0);

    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const fakeTx = {
        corporateQuotation: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          create: vi.fn().mockImplementation(async ({ data }) => ({
            ...data,
            id: 'qt-new',
            createdAt: new Date(),
            updatedAt: new Date(),
            decidedAt: null,
            decisionRemarks: null,
            createdByUser: { fullName: 'Platform Administrator' },
          })),
        },
        corporateTrainingRequest: { update: vi.fn().mockResolvedValue({}) },
        adminAuditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      return fn(fakeTx as never);
    });

    const qt = await corporateService.adminSendQuotation('cr-1', 'admin-1', {
      title: 'Spring Boot Enterprise Cohort',
      lineItems: [
        { label: 'Instructor Days', quantity: 5, unitPrice: 30000 },
        { label: 'Cloud Sandbox Lab', quantity: 25, unitPrice: 1000 },
      ],
      taxAmount: 31500,
      currency: 'INR',
      validUntil: '2026-12-30',
    });

    expect(qt.quotationNumber).toBe('QT-2026-00003');
    expect(qt.subtotalAmount).toBe(175000);
    expect(qt.totalAmount).toBe(206500);
    expect(qt.status).toBe(CorporateQuotationStatus.SENT);

    vi.spyOn(corporateRepository, 'findQuotationWithRequest').mockResolvedValue({
      ...record.quotations[0],
      corporateRequest: record,
    } as never);

    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const fakeTx = {
        corporateQuotation: {
          update: vi.fn().mockResolvedValue({
            ...record.quotations[0],
            status: CorporateQuotationStatus.ACCEPTED,
            decidedAt: new Date(),
            decisionRemarks: 'Approved by procurement',
          }),
        },
        corporateTrainingRequest: { update: vi.fn().mockResolvedValue({}) },
      };
      return fn(fakeTx as never);
    });

    const accepted = await corporateService.decideQuotation('qt-1', 'user-app-1', {
      decision: 'ACCEPT',
      remarks: 'Approved by procurement',
    });
    expect(accepted.status).toBe(CorporateQuotationStatus.ACCEPTED);
  });

  it('rejects finalization before proposal acceptance, blocks overlapping schedules (409), and confirms transactionally', async () => {
    // 1. Cannot finalize if quotation isn't accepted
    vi.spyOn(corporateRepository, 'findDetailById').mockResolvedValue(
      makeCorporateDetailRecord({ status: CorporateRequestStatus.QUOTED }) as never,
    );
    await expect(
      corporateService.adminFinalizeBooking('cr-1', 'admin-1', { trainerProfileId: 'tp-1' }),
    ).rejects.toThrow(BadRequestError);

    // 2. Blocks trainer schedule overlap cleanly (409 ConflictError)
    const acceptedDetail = makeCorporateDetailRecord({
      status: CorporateRequestStatus.PROPOSAL_ACCEPTED,
      quotations: [
        {
          ...makeCorporateDetailRecord().quotations[0],
          status: CorporateQuotationStatus.ACCEPTED,
        },
      ],
    });
    vi.spyOn(corporateRepository, 'findDetailById').mockResolvedValue(acceptedDetail as never);
    vi.spyOn(corporateRepository, 'findVerifiedTrainersByIds').mockResolvedValue([
      {
        id: 'tp-1',
        user: { id: 'user-tr-1', fullName: 'Vineetha Busireddy', email: 'trainer@example.com' },
        skills: [{ id: 'ts-1', skill: { name: 'Spring Boot' } }],
      } as never,
    ]);
    vi.spyOn(bookingsRepository, 'countByPrefix').mockResolvedValue(4);
    vi.spyOn(bookingsRepository, 'findOverlappingConfirmedBooking').mockResolvedValue({
      id: 'bk-overlap',
      bookingNumber: 'MT-2026-00004',
    } as never);

    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const fakeTx = {
        booking: { create: vi.fn() },
      };
      return fn(fakeTx as never);
    });

    await expect(
      corporateService.adminFinalizeBooking('cr-1', 'admin-1', { trainerProfileId: 'tp-1' }),
    ).rejects.toThrow(ConflictError);

    // 3. Finalizes atomically when no overlap exists
    vi.spyOn(bookingsRepository, 'findOverlappingConfirmedBooking').mockResolvedValue(null);
    const finalizedDetail = makeCorporateDetailRecord({
      status: CorporateRequestStatus.BOOKING_CONFIRMED,
      selectedTrainerProfileId: 'tp-1',
      selectedTrainerProfile: { user: { fullName: 'Vineetha Busireddy' } },
      bookingId: 'bk-corp-1',
      booking: { id: 'bk-corp-1', bookingNumber: 'MT-2026-00005' },
    });

    vi.spyOn(corporateRepository, 'findDetailById')
      .mockResolvedValueOnce(acceptedDetail as never)
      .mockResolvedValueOnce(finalizedDetail as never);

    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn) => {
      const fakeTx = {
        booking: { create: vi.fn().mockResolvedValue({ id: 'bk-corp-1', bookingNumber: 'MT-2026-00005' }) },
        bookingConfirmation: { create: vi.fn().mockResolvedValue({}) },
        bookingParticipant: { create: vi.fn().mockResolvedValue({}) },
        bookingStatusHistory: { create: vi.fn().mockResolvedValue({}) },
        corporateTrainerShortlist: { update: vi.fn().mockResolvedValue({}) },
        corporateTrainingRequest: { update: vi.fn().mockResolvedValue({}) },
        adminAuditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      return fn(fakeTx as never);
    });

    const res = await corporateService.adminFinalizeBooking('cr-1', 'admin-1', {
      trainerProfileId: 'tp-1',
      trainerPayoutFee: 120000,
    });
    expect(res.status).toBe(CorporateRequestStatus.BOOKING_CONFIRMED);
    expect(res.bookingNumber).toBe('MT-2026-00005');
    expect(notificationsService.notifyUser).toHaveBeenCalledTimes(2);
  });
});
