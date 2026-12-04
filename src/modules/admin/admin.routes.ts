import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { adminAuditLogsRouter } from './audit-logs';
import { adminDashboardRouter } from './dashboard';
import { rolesPermissionsRouter } from './roles-permissions';
import { adminSettingsRouter } from './settings';
import { adminSkillsRouter } from './skills';
import { adminTrainersRouter } from './trainers';
import { adminOfferingsRouter } from '../offerings';
import { adminAvailabilityRouter } from '../availability';
import { adminApplicantsRouter } from '../applicant/profile';
import { adminBookingsRouter } from '../bookings';
import { adminCorporateRouter } from '../corporate';

export const adminRouter = Router();

adminRouter.use(authenticate);
adminRouter.use('/', adminDashboardRouter);
adminRouter.use('/', adminTrainersRouter);
adminRouter.use('/', adminSkillsRouter);
adminRouter.use('/', adminOfferingsRouter);
adminRouter.use('/', adminAvailabilityRouter);
adminRouter.use('/', adminApplicantsRouter);
adminRouter.use('/', adminBookingsRouter);
adminRouter.use('/', adminCorporateRouter);
adminRouter.use('/', rolesPermissionsRouter);
adminRouter.use('/', adminSettingsRouter);
adminRouter.use('/', adminAuditLogsRouter);
