import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../src/common/errors';
import { skillsRepository } from '../../src/modules/admin/skills/skills.repository';
import { skillsService } from '../../src/modules/admin/skills/skills.service';
import { adminTrainersRepository } from '../../src/modules/admin/trainers/trainers.repository';
import { adminTrainersService } from '../../src/modules/admin/trainers/trainers.service';
import {
  accountDecisionSchema,
  reviewDemoSchema,
} from '../../src/modules/admin/trainers/trainers.validation';
import { trainerDemosRepository } from '../../src/modules/trainer/demo-videos/demo-videos.repository';
import { trainerDemosService } from '../../src/modules/trainer/demo-videos/demo-videos.service';
import { trainerSkillsService } from '../../src/modules/trainer/skills/skills.service';
import * as trainerShared from '../../src/modules/trainer/trainer.shared';
import { uploadsService } from '../../src/modules/uploads/uploads.service';

describe('Phase 2 Trainer Onboarding, Verification & Uploads', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks unapproved trainer from adding skills', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'PENDING_APPROVAL',
    } as never);

    await expect(
      trainerSkillsService.create('u-1', {
        skillId: '11111111-1111-1111-1111-111111111111',
        proficiencyLevel: 'ADVANCED',
        yearsExperience: 4,
      }),
    ).rejects.toThrow(ForbiddenError);

    expect(() => trainerShared.requireEditableTrainerAccount('PENDING_APPROVAL')).not.toThrow();
    expect(() => trainerShared.requireEditableTrainerAccount('REJECTED')).toThrow(ForbiddenError);
  });

  it('requires a rejection reason when rejecting trainer account or demo video', () => {
    const rejectWithoutReason = accountDecisionSchema.safeParse({
      params: { id: '11111111-1111-1111-1111-111111111111' },
      body: { decision: 'REJECTED', notes: '' },
    });
    expect(rejectWithoutReason.success).toBe(false);

    const demoRejectValid = reviewDemoSchema.safeParse({
      params: { demoId: '11111111-1111-1111-1111-111111111111' },
      body: { decision: 'REJECTED', notes: 'Audio is unclear, please re-record.' },
    });
    expect(demoRejectValid.success).toBe(true);
  });

  it('prevents Trainer A from deleting Trainer B demo video (ownership check)', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-trainer-a',
      userId: 'user-a',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(trainerDemosRepository, 'findOwnedDemo').mockResolvedValue(null);

    await expect(trainerDemosService.remove('user-a', 'demo-b')).rejects.toThrow(NotFoundError);
  });

  it('resets demo reviewStatus to PENDING when videoUrl is replaced', async () => {
    vi.spyOn(trainerShared, 'getTrainerProfileOrThrow').mockResolvedValue({
      id: 'tp-1',
      userId: 'u-1',
      accountStatus: 'APPROVED',
    } as never);
    vi.spyOn(trainerShared, 'recalculateProfileCompletion').mockResolvedValue(80);
    vi.spyOn(trainerDemosRepository, 'findOwnedDemo').mockResolvedValue({
      id: 'demo-1',
      trainerSkillId: 'ts-1',
      videoUrl: 'http://localhost:5000/uploads/videos/old.mp4',
      storageKey: null,
      reviewStatus: 'APPROVED',
      trainerSkill: { skill: { id: 's-1', name: 'Java' } },
    } as never);
    const updateSpy = vi.spyOn(trainerDemosRepository, 'update').mockResolvedValue({
      id: 'demo-1',
      trainerSkillId: 'ts-1',
      title: 'Updated Java Demo',
      description: null,
      videoUrl: 'http://localhost:5000/uploads/videos/new.mp4',
      durationSeconds: 120,
      reviewStatus: 'PENDING',
      reviewNotes: null,
      reviewedAt: null,
      createdAt: new Date(),
      trainerSkill: { skill: { id: 's-1', name: 'Java' } },
    } as never);

    const result = await trainerDemosService.updateOrReplace('u-1', 'demo-1', {
      title: 'Updated Java Demo',
      videoUrl: 'http://localhost:5000/uploads/videos/new.mp4',
    });

    expect(updateSpy).toHaveBeenCalledWith(
      'demo-1',
      expect.objectContaining({ reviewStatus: 'PENDING', reviewNotes: null, reviewedAt: null }),
    );
    expect(result.reviewStatus).toBe('PENDING');
  });

  it('prevents publishing a trainer without approved profile and approved demo', async () => {
    vi.spyOn(adminTrainersRepository, 'findByIdBasic').mockResolvedValue({
      id: 'tp-1',
      accountStatus: 'APPROVED',
      profileApprovalStatus: 'APPROVED',
      user: { id: 'u-1', email: 't@example.com', fullName: 'Trainer' },
      skills: [{ id: 'ts-1', demoVideos: [{ id: 'd-1', reviewStatus: 'PENDING' }] }],
    } as never);
    vi.spyOn(adminTrainersRepository, 'getSetting').mockResolvedValue({
      id: 'set-1',
      key: 'trainer.require_approved_demo_to_publish',
      value: { enabled: true },
      description: null,
      updatedAt: new Date(),
    });

    await expect(
      adminTrainersService.setPublishState('tp-1', true, 'admin-1'),
    ).rejects.toThrow(BadRequestError);
  });

  it('rejects unsupported file MIME types in uploadsService', async () => {
    await expect(
      uploadsService.uploadImage({
        mimetype: 'application/x-msdownload',
        size: 1024,
        originalname: 'malware.exe',
        buffer: Buffer.from('test'),
      } as Express.Multer.File),
    ).rejects.toThrow(BadRequestError);
  });

  it('prevents deleting a skill category when skills exist under it', async () => {
    vi.spyOn(skillsRepository, 'findCategoryById').mockResolvedValue({
      id: 'cat-1',
      name: 'Data & Databases',
      isActive: false,
    } as never);
    vi.spyOn(skillsRepository, 'countSkillsByCategory').mockResolvedValue(4);

    await expect(skillsService.deleteCategory('cat-1', 'admin-1')).rejects.toThrow(ConflictError);
  });

  it('prevents activating a skill under an inactive category', async () => {
    vi.spyOn(skillsRepository, 'findSkillById').mockResolvedValue({
      id: 'skill-1',
      categoryId: 'cat-1',
      name: 'MySQL',
      isActive: false,
    } as never);
    vi.spyOn(skillsRepository, 'findCategoryById').mockResolvedValue({
      id: 'cat-1',
      name: 'Data & Databases',
      isActive: false,
    } as never);

    await expect(
      skillsService.updateSkill('skill-1', { isActive: true }, 'admin-1'),
    ).rejects.toThrow(BadRequestError);
  });
});
