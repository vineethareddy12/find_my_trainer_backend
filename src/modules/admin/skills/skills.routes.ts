import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';
import { SKILLS_CONSTANTS } from './skills.constants';
import { skillsController } from './skills.controller';
import {
  createCategorySchema,
  createSkillSchema,
  idParamSchema,
  updateCategorySchema,
  updateSkillSchema,
} from './skills.validation';

export const publicSkillsRouter = Router();
publicSkillsRouter.get('/categories', asyncHandler(skillsController.listPublicCategories));
publicSkillsRouter.get('/', asyncHandler(skillsController.listPublicSkills));

export const adminSkillsRouter = Router();
adminSkillsRouter.use(authorizePermissions(SKILLS_CONSTANTS.PERMISSION_MANAGE));

adminSkillsRouter.get('/skills/categories', asyncHandler(skillsController.listAdminCategories));
adminSkillsRouter.post('/skills/categories', validateRequest(createCategorySchema), asyncHandler(skillsController.createCategory));
adminSkillsRouter.patch('/skills/categories/:id', validateRequest(updateCategorySchema), asyncHandler(skillsController.updateCategory));
adminSkillsRouter.delete('/skills/categories/:id', validateRequest(idParamSchema), asyncHandler(skillsController.deleteCategory));

adminSkillsRouter.get('/skills', asyncHandler(skillsController.listAdminSkills));
adminSkillsRouter.post('/skills', validateRequest(createSkillSchema), asyncHandler(skillsController.createSkill));
adminSkillsRouter.patch('/skills/:id', validateRequest(updateSkillSchema), asyncHandler(skillsController.updateSkill));
adminSkillsRouter.delete('/skills/:id', validateRequest(idParamSchema), asyncHandler(skillsController.deleteSkill));
