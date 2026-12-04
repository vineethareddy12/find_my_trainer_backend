import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { trainerDemosController } from './demo-videos.controller';
import {
  createDemoVideoSchema,
  demoIdSchema,
  updateDemoVideoSchema,
} from './demo-videos.validation';

export const trainerDemosRouter = Router();

trainerDemosRouter.get('/demos', authorizePermissions('trainer.demos.manage'), asyncHandler(trainerDemosController.list));
trainerDemosRouter.post('/demos', authorizePermissions('trainer.demos.manage'), validateRequest(createDemoVideoSchema), asyncHandler(trainerDemosController.create));
trainerDemosRouter.patch('/demos/:id', authorizePermissions('trainer.demos.manage'), validateRequest(updateDemoVideoSchema), asyncHandler(trainerDemosController.update));
trainerDemosRouter.delete('/demos/:id', authorizePermissions('trainer.demos.manage'), validateRequest(demoIdSchema), asyncHandler(trainerDemosController.remove));
