import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { adminTrainersController } from './trainers.controller';
import {
  accountDecisionSchema,
  listAdminTrainersSchema,
  profileDecisionSchema,
  publishTrainerSchema,
  reviewDemoSchema,
  suspendTrainerSchema,
  trainerIdParamSchema,
} from './trainers.validation';

export const adminTrainersRouter = Router();

adminTrainersRouter.get(
  '/trainers',
  authorizePermissions('admin.trainers.view'),
  validateRequest(listAdminTrainersSchema),
  asyncHandler(adminTrainersController.list),
);

adminTrainersRouter.get(
  '/trainers/:id',
  authorizePermissions('admin.trainers.view'),
  validateRequest(trainerIdParamSchema),
  asyncHandler(adminTrainersController.getDetail),
);

adminTrainersRouter.post(
  '/trainers/:id/account-decision',
  authorizePermissions('admin.trainers.approve'),
  validateRequest(accountDecisionSchema),
  asyncHandler(adminTrainersController.decideAccount),
);

adminTrainersRouter.post(
  '/trainers/:id/profile-decision',
  authorizePermissions('admin.trainers.approve'),
  validateRequest(profileDecisionSchema),
  asyncHandler(adminTrainersController.decideProfile),
);

adminTrainersRouter.patch(
  '/trainers/:id/publish',
  authorizePermissions('admin.trainers.publish'),
  validateRequest(publishTrainerSchema),
  asyncHandler(adminTrainersController.setPublish),
);

adminTrainersRouter.patch(
  '/trainers/:id/status',
  authorizePermissions('admin.trainers.publish'),
  validateRequest(suspendTrainerSchema),
  asyncHandler(adminTrainersController.setSuspend),
);

adminTrainersRouter.patch(
  '/demos/:demoId/review',
  authorizePermissions('admin.trainers.approve'),
  validateRequest(reviewDemoSchema),
  asyncHandler(adminTrainersController.reviewDemo),
);
