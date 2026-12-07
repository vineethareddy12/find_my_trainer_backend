import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authRateLimiter } from '../../middleware/rateLimiter';
import { validateRequest } from '../../middleware/validateRequest';
import { publicController } from './public.controller';
import {
  createContactInquirySchema,
  createTrainerBookingInquirySchema,
  listPublicDemosSchema,
  listPublicTrainersSchema,
  publicTrainerParamSchema,
} from './public.validation';

export const publicRouter = Router();

publicRouter.get(
  '/trainers',
  validateRequest(listPublicTrainersSchema),
  asyncHandler(publicController.listTrainers),
);

publicRouter.get(
  '/trainers/:id',
  validateRequest(publicTrainerParamSchema),
  asyncHandler(publicController.getTrainerDetail),
);

publicRouter.get(
  '/demos',
  validateRequest(listPublicDemosSchema),
  asyncHandler(publicController.listDemos),
);

publicRouter.get('/skills', asyncHandler(publicController.listSkills));

publicRouter.post(
  '/contact',
  authRateLimiter,
  validateRequest(createContactInquirySchema),
  asyncHandler(publicController.submitContact),
);

publicRouter.post(
  '/trainer-inquiry',
  authRateLimiter,
  validateRequest(createTrainerBookingInquirySchema),
  asyncHandler(publicController.submitTrainerInquiry),
);
