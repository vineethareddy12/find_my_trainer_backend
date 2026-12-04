import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticate } from '../../middleware/authenticate';
import { authorizePermissions } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { bookingsController } from './bookings.controller';
import {
  adminAssignBookingSchema,
  adminListBookingsSchema,
  adminReassignBookingSchema,
  adminRelayBookingMessageSchema,
  adminRescheduleDecisionSchema,
  adminReviewBookingSchema,
  adminSendBookingMessageSchema,
  adminSuggestTimingsSchema,
  adminUpdatePricingSchema,
  adminConfirmBookingSchema,
  bookingIdParamSchema,
  cancelBookingSchema,
  createBookingRequestSchema,
  listApplicantBookingsSchema,
  replacementDecisionSchema,
  rescheduleRequestSchema,
  sendBookingMessageSchema,
  trainerListBookingsSchema,
  trainerListSessionsSchema,
  trainerRespondBookingSchema,
} from './bookings.validation';

export const applicantBookingsRouter = Router();
applicantBookingsRouter.use(authenticate);

applicantBookingsRouter.post(
  '/requests',
  authorizePermissions('applicant.bookings.create'),
  validateRequest(createBookingRequestSchema),
  asyncHandler(bookingsController.createRequest),
);

applicantBookingsRouter.get(
  '/my',
  authorizePermissions('applicant.bookings.view'),
  validateRequest(listApplicantBookingsSchema),
  asyncHandler(bookingsController.listMyBookings),
);

applicantBookingsRouter.get(
  '/:id',
  authorizePermissions('applicant.bookings.view'),
  validateRequest(bookingIdParamSchema),
  asyncHandler(bookingsController.getMyBookingDetail),
);

applicantBookingsRouter.post(
  '/:id/cancel',
  authorizePermissions('applicant.bookings.cancel'),
  validateRequest(cancelBookingSchema),
  asyncHandler(bookingsController.cancelMyBooking),
);

applicantBookingsRouter.post(
  '/:id/replacement-decision',
  authorizePermissions('applicant.bookings.view'),
  validateRequest(replacementDecisionSchema),
  asyncHandler(bookingsController.replacementDecision),
);

applicantBookingsRouter.post(
  '/:id/reschedule-request',
  authorizePermissions('applicant.bookings.cancel'),
  validateRequest(rescheduleRequestSchema),
  asyncHandler(bookingsController.rescheduleRequest),
);

applicantBookingsRouter.get(
  '/:id/messages',
  authorizePermissions('applicant.bookings.view'),
  validateRequest(bookingIdParamSchema),
  asyncHandler(bookingsController.listApplicantMessages),
);

applicantBookingsRouter.post(
  '/:id/messages',
  authorizePermissions('applicant.bookings.view'),
  validateRequest(sendBookingMessageSchema),
  asyncHandler(bookingsController.sendApplicantMessage),
);

export const adminBookingsRouter = Router();

adminBookingsRouter.get(
  '/bookings',
  authorizePermissions('admin.bookings.view'),
  validateRequest(adminListBookingsSchema),
  asyncHandler(bookingsController.adminListBookings),
);

adminBookingsRouter.get(
  '/bookings/:id',
  authorizePermissions('admin.bookings.view'),
  validateRequest(bookingIdParamSchema),
  asyncHandler(bookingsController.adminGetBookingDetail),
);

adminBookingsRouter.post(
  '/bookings/:id/review',
  authorizePermissions('admin.bookings.view'),
  validateRequest(adminReviewBookingSchema),
  asyncHandler(bookingsController.adminReviewBooking),
);

adminBookingsRouter.post(
  '/bookings/:id/assign',
  authorizePermissions('admin.bookings.assign'),
  validateRequest(adminAssignBookingSchema),
  asyncHandler(bookingsController.adminAssignBooking),
);

adminBookingsRouter.post(
  '/bookings/:id/reassign',
  authorizePermissions('admin.bookings.assign'),
  validateRequest(adminReassignBookingSchema),
  asyncHandler(bookingsController.adminReassignBooking),
);

adminBookingsRouter.post(
  '/bookings/:id/suggest-timings',
  authorizePermissions('admin.bookings.assign'),
  validateRequest(adminSuggestTimingsSchema),
  asyncHandler(bookingsController.adminSuggestTimings),
);

adminBookingsRouter.post(
  '/bookings/:id/confirm',
  authorizePermissions('admin.bookings.confirm'),
  validateRequest(adminConfirmBookingSchema),
  asyncHandler(bookingsController.adminConfirmBooking),
);

adminBookingsRouter.post(
  '/bookings/:id/complete',
  authorizePermissions('admin.bookings.confirm'),
  validateRequest(adminReviewBookingSchema),
  asyncHandler(bookingsController.adminCompleteBooking),
);

adminBookingsRouter.post(
  '/bookings/:id/cancel',
  authorizePermissions('admin.bookings.confirm'),
  validateRequest(cancelBookingSchema),
  asyncHandler(bookingsController.adminCancelBooking),
);

adminBookingsRouter.post(
  '/bookings/:id/reschedule-decision',
  authorizePermissions('admin.bookings.confirm'),
  validateRequest(adminRescheduleDecisionSchema),
  asyncHandler(bookingsController.adminDecideReschedule),
);

adminBookingsRouter.patch(
  '/bookings/:id/pricing',
  authorizePermissions('admin.bookings.confirm'),
  validateRequest(adminUpdatePricingSchema),
  asyncHandler(bookingsController.adminUpdatePricing),
);

adminBookingsRouter.get(
  '/bookings/:id/messages',
  authorizePermissions('admin.bookings.view'),
  validateRequest(bookingIdParamSchema),
  asyncHandler(bookingsController.adminListMessages),
);

adminBookingsRouter.post(
  '/bookings/:id/messages',
  authorizePermissions('admin.bookings.view'),
  validateRequest(adminSendBookingMessageSchema),
  asyncHandler(bookingsController.adminSendMessage),
);

adminBookingsRouter.post(
  '/bookings/:id/messages/relay',
  authorizePermissions('admin.bookings.view'),
  validateRequest(adminRelayBookingMessageSchema),
  asyncHandler(bookingsController.adminRelayMessage),
);

export const trainerBookingsRouter = Router();

trainerBookingsRouter.get(
  '/bookings/assigned',
  authorizePermissions('trainer.bookings.view'),
  validateRequest(trainerListBookingsSchema),
  asyncHandler(bookingsController.trainerListAssignedBookings),
);

trainerBookingsRouter.get(
  '/bookings/:id',
  authorizePermissions('trainer.bookings.view'),
  validateRequest(bookingIdParamSchema),
  asyncHandler(bookingsController.trainerGetBookingDetail),
);

trainerBookingsRouter.post(
  '/bookings/:id/respond',
  authorizePermissions('trainer.bookings.respond'),
  validateRequest(trainerRespondBookingSchema),
  asyncHandler(bookingsController.trainerRespondBooking),
);

trainerBookingsRouter.post(
  '/bookings/:id/confirm',
  asyncHandler(bookingsController.trainerAttemptConfirmForbidden),
);

trainerBookingsRouter.get(
  '/sessions',
  authorizePermissions('trainer.sessions.view'),
  validateRequest(trainerListSessionsSchema),
  asyncHandler(bookingsController.trainerListSessions),
);

trainerBookingsRouter.get(
  '/bookings/:id/messages',
  authorizePermissions('trainer.bookings.view'),
  validateRequest(bookingIdParamSchema),
  asyncHandler(bookingsController.listTrainerMessages),
);

trainerBookingsRouter.post(
  '/bookings/:id/messages',
  authorizePermissions('trainer.bookings.view'),
  validateRequest(sendBookingMessageSchema),
  asyncHandler(bookingsController.sendTrainerMessage),
);
