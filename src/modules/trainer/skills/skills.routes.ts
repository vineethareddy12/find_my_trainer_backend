import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { trainerSkillsController } from './skills.controller';
import {
  addTrainerSkillSchema,
  trainerSkillIdSchema,
  updateTrainerSkillSchema,
} from './skills.validation';

export const trainerSkillsRouter = Router();

trainerSkillsRouter.get('/skills', authorizePermissions('trainer.skills.manage'), asyncHandler(trainerSkillsController.list));
trainerSkillsRouter.post('/skills', authorizePermissions('trainer.skills.manage'), validateRequest(addTrainerSkillSchema), asyncHandler(trainerSkillsController.create));
trainerSkillsRouter.patch('/skills/:id', authorizePermissions('trainer.skills.manage'), validateRequest(updateTrainerSkillSchema), asyncHandler(trainerSkillsController.update));
trainerSkillsRouter.delete('/skills/:id', authorizePermissions('trainer.skills.manage'), validateRequest(trainerSkillIdSchema), asyncHandler(trainerSkillsController.remove));
