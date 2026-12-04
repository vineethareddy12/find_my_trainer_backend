import {
  Booking,
  BookingAssignment,
  BookingConfirmation,
  BookingMessage,
  BookingResponse,
  BookingStatusHistory,
  RoleCode,
  Skill,
  TrainerProfile,
  TrainerSkill,
  TrainingOffering,
  User,
} from '@prisma/client';
import { formatUtcDateOnly } from '../../common/utils/timezone.utils';
import { BookingDetailDto, BookingMessageDto, BookingSummaryDto } from './bookings.dto';

export type BookingSummaryRecord = Booking & {
  applicantUser: Pick<User, 'id' | 'fullName' | 'email'>;
  requestedTrainer: TrainerProfile & { user: Pick<User, 'fullName'> };
  assignedTrainer: (TrainerProfile & { user: Pick<User, 'fullName'> }) | null;
  trainerSkill: TrainerSkill & { skill: Pick<Skill, 'name'> };
  trainingOffering: Pick<TrainingOffering, 'id' | 'title' | 'price' | 'currency'> | null;
};

export type BookingDetailRecord = BookingSummaryRecord & {
  confirmation: BookingConfirmation | null;
  assignments: Array<
    BookingAssignment & {
      trainerProfile: TrainerProfile & { user: Pick<User, 'fullName'> };
    }
  >;
  responses: Array<
    BookingResponse & {
      trainerProfile: TrainerProfile & { user: Pick<User, 'fullName'> };
    }
  >;
  statusHistory: Array<
    BookingStatusHistory & {
      actorUser: Pick<User, 'fullName'>;
    }
  >;
};

export function toBookingSummaryDto(record: BookingSummaryRecord): BookingSummaryDto {
  return {
    id: record.id,
    bookingNumber: record.bookingNumber,
    status: record.status,
    applicantId: record.applicantUserId,
    applicantName: record.applicantUser.fullName,
    applicantEmail: record.applicantUser.email,
    requestedTrainerId: record.requestedTrainerId,
    requestedTrainerName: record.requestedTrainer.user.fullName,
    assignedTrainerId: record.assignedTrainerId,
    assignedTrainerName: record.assignedTrainer ? record.assignedTrainer.user.fullName : null,
    skillName: record.trainerSkill.skill.name,
    offeringTitle: record.trainingOffering?.title ?? null,
    trainingMode: record.trainingMode,
    trainingType: record.trainingType,
    learnersCount: record.learnersCount,
    preferredDate: formatUtcDateOnly(record.preferredDate),
    preferredStartTime: record.preferredStartTime,
    preferredEndTime: record.preferredEndTime,
    confirmedDate: record.confirmedDate ? formatUtcDateOnly(record.confirmedDate) : null,
    confirmedStartTime: record.confirmedStartTime,
    confirmedEndTime: record.confirmedEndTime,
    timeZone: record.timeZone,
    meetingLinkOrVenue: record.meetingLinkOrVenue,
    requiresReplacementApproval: record.requiresReplacementApproval,
    replacementApprovedByApplicant: record.replacementApprovedByApplicant,
    adminQuotedFee: record.adminQuotedFee !== null ? Number(record.adminQuotedFee) : null,
    adminQuotedCurrency: record.adminQuotedCurrency ?? null,
    trainerPayoutFee: record.trainerPayoutFee !== null ? Number(record.trainerPayoutFee) : null,
    trainerPayoutCurrency: record.trainerPayoutCurrency ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toBookingDetailDto(record: BookingDetailRecord): BookingDetailDto {
  return {
    ...toBookingSummaryDto(record),
    learningGoals: record.learningGoals,
    applicantNotes: record.applicantNotes,
    adminNotes: record.adminNotes,
    cancellationReason: record.cancellationReason,
    rescheduleRequestedDate: record.rescheduleRequestedDate
      ? formatUtcDateOnly(record.rescheduleRequestedDate)
      : null,
    rescheduleRequestedStart: record.rescheduleRequestedStart,
    rescheduleRequestedEnd: record.rescheduleRequestedEnd,
    rescheduleReason: record.rescheduleReason,
    availabilitySlotId: record.availabilitySlotId,
    trainingOfferingId: record.trainingOfferingId,
    offeringPrice: record.trainingOffering ? Number(record.trainingOffering.price) : null,
    offeringCurrency: record.trainingOffering?.currency ?? null,
    confirmation: record.confirmation
      ? {
          id: record.confirmation.id,
          confirmedDate: formatUtcDateOnly(record.confirmation.confirmedDate),
          confirmedStartTime: record.confirmation.confirmedStartTime,
          confirmedEndTime: record.confirmation.confirmedEndTime,
          timeZone: record.confirmation.timeZone,
          meetingLinkOrVenue: record.confirmation.meetingLinkOrVenue,
          finalFee: Number(record.confirmation.finalFee),
          currency: record.confirmation.currency,
          confirmedAt: record.confirmation.confirmedAt.toISOString(),
        }
      : null,
    assignments: record.assignments.map((a) => ({
      id: a.id,
      trainerProfileId: a.trainerProfileId,
      trainerName: a.trainerProfile.user.fullName,
      isAlternative: a.isAlternative,
      status: a.status,
      notes: a.notes,
      assignedAt: a.assignedAt.toISOString(),
      respondedAt: a.respondedAt ? a.respondedAt.toISOString() : null,
    })),
    responses: record.responses.map((r) => ({
      id: r.id,
      trainerProfileId: r.trainerProfileId,
      trainerName: r.trainerProfile.user.fullName,
      decision: r.decision,
      reason: r.reason,
      suggestedDatesJson: r.suggestedDatesJson,
      remarksForAdmin: r.remarksForAdmin,
      createdAt: r.createdAt.toISOString(),
    })),
    statusHistory: record.statusHistory.map((h) => ({
      id: h.id,
      actorUserId: h.actorUserId,
      actorName: h.actorUser.fullName,
      actorRole: h.actorRole,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      reason: h.reason,
      metadata: h.metadata,
      createdAt: h.createdAt.toISOString(),
    })),
  };
}

export type BookingMessageRecord = BookingMessage & {
  senderUser: { fullName: string };
};

export function toBookingMessageDto(
  msg: BookingMessageRecord,
  audience: 'ADMIN' | 'APPLICANT' | 'TRAINER',
): BookingMessageDto {
  let senderLabel = `${msg.senderUser.fullName} (${msg.senderRole})`;
  if (audience === 'APPLICANT') {
    senderLabel = msg.senderRole === RoleCode.APPLICANT ? 'You' : 'Operations Coordinator';
  } else if (audience === 'TRAINER') {
    senderLabel = msg.senderRole === RoleCode.TRAINER ? 'You' : 'Operations Coordinator';
  }

  return {
    id: msg.id,
    bookingId: msg.bookingId,
    senderRole: msg.senderRole,
    senderLabel,
    channel: msg.channel,
    body: msg.body,
    relayedFromId: msg.relayedFromId,
    createdAt: msg.createdAt.toISOString(),
  };
}
