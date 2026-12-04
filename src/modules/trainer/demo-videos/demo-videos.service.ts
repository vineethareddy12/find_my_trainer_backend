import { ApprovalStatus } from '@prisma/client';
import { BadRequestError, NotFoundError } from '../../../common/errors';
import { storageService } from '../../../integrations/storage/storage.service';
import {
  getTrainerProfileOrThrow,
  recalculateProfileCompletion,
  requireApprovedTrainerAccount,
} from '../trainer.shared';
import { trainerDemosRepository } from './demo-videos.repository';

function mapDemo(row: Awaited<ReturnType<typeof trainerDemosRepository.listByTrainer>>[number]) {
  return {
    id: row.id,
    trainerSkillId: row.trainerSkillId,
    skillName: row.trainerSkill.skill.name,
    title: row.title,
    description: row.description,
    videoUrl: row.videoUrl,
    durationSeconds: row.durationSeconds,
    reviewStatus: row.reviewStatus,
    reviewNotes: row.reviewNotes,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export const trainerDemosService = {
  async list(userId: string) {
    const profile = await getTrainerProfileOrThrow(userId);
    const rows = await trainerDemosRepository.listByTrainer(profile.id);
    return rows.map(mapDemo);
  },

  async create(
    userId: string,
    payload: {
      trainerSkillId: string;
      title: string;
      description?: string | null;
      videoUrl: string;
      storageKey?: string | null;
      durationSeconds?: number | null;
    },
  ) {
    const profile = await getTrainerProfileOrThrow(userId);
    requireApprovedTrainerAccount(profile.accountStatus);

    const ownedSkill = await trainerDemosRepository.findOwnedTrainerSkill(
      payload.trainerSkillId,
      profile.id,
    );
    if (!ownedSkill) {
      throw new BadRequestError('Selected skill does not belong to your trainer profile');
    }

    const created = await trainerDemosRepository.create(payload);
    await recalculateProfileCompletion(profile.id);
    return mapDemo(created);
  },

  async updateOrReplace(
    userId: string,
    id: string,
    payload: {
      title?: string;
      description?: string | null;
      videoUrl?: string;
      storageKey?: string | null;
      durationSeconds?: number | null;
    },
  ) {
    const profile = await getTrainerProfileOrThrow(userId);
    requireApprovedTrainerAccount(profile.accountStatus);

    const existing = await trainerDemosRepository.findOwnedDemo(id, profile.id);
    if (!existing) throw new NotFoundError('Demo video not found');

    const videoChanged = Boolean(payload.videoUrl && payload.videoUrl !== existing.videoUrl);
    if (videoChanged && existing.storageKey) {
      await storageService.delete(existing.storageKey, 'video');
    }

    const updated = await trainerDemosRepository.update(id, {
      ...payload,
      ...(videoChanged
        ? {
            reviewStatus: ApprovalStatus.PENDING,
            reviewNotes: null,
            reviewedAt: null,
          }
        : {}),
    });
    await recalculateProfileCompletion(profile.id);
    return mapDemo(updated);
  },

  async remove(userId: string, id: string) {
    const profile = await getTrainerProfileOrThrow(userId);
    requireApprovedTrainerAccount(profile.accountStatus);

    const existing = await trainerDemosRepository.findOwnedDemo(id, profile.id);
    if (!existing) throw new NotFoundError('Demo video not found');

    await trainerDemosRepository.delete(id);
    if (existing.storageKey) {
      await storageService.delete(existing.storageKey, 'video');
    }
    await recalculateProfileCompletion(profile.id);
    return { deleted: true };
  },
};
