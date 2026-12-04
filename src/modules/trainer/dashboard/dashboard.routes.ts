import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { TRAINER_DASHBOARD_CONSTANTS } from './dashboard.constants';
import { trainerDashboardController } from './dashboard.controller';

export const trainerDashboardRouter = Router();

trainerDashboardRouter.get(
  '/dashboard',
  authorizePermissions(TRAINER_DASHBOARD_CONSTANTS.PERMISSION_VIEW),
  asyncHandler(trainerDashboardController.getSummary),
);

