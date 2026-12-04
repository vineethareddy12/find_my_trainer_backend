import { NotFoundError } from '../../../common/errors';
import {
  getTrainerProfileOrThrow,
  recalculateProfileCompletion,
  requireApprovedTrainerAccount,
} from '../trainer.shared';
import { trainerCertificationsRepository } from './certifications.repository';

export const trainerCertificationsService = {
  async list(userId: string) {
    const profile = await getTrainerProfileOrThrow(userId);
    return trainerCertificationsRepository.listByTrainer(profile.id);
  },

  async create(
    userId: string,
    payload: {
      title: string;
      issuingBody: string;
      issueDate?: string | null;
      expiryDate?: string | null;
      credentialId?: string | null;
      certificateFileUrl?: string | null;
    },
  ) {
    const profile = await getTrainerProfileOrThrow(userId);
    requireApprovedTrainerAccount(profile.accountStatus);

    const created = await trainerCertificationsRepository.create({
      trainerProfileId: profile.id,
      title: payload.title,
      issuingBody: payload.issuingBody,
      issueDate: payload.issueDate ? new Date(payload.issueDate) : null,
      expiryDate: payload.expiryDate ? new Date(payload.expiryDate) : null,
      credentialId: payload.credentialId,
      certificateFileUrl: payload.certificateFileUrl === '' ? null : payload.certificateFileUrl,
    });
    await recalculateProfileCompletion(profile.id);
    return created;
  },

  async update(
    userId: string,
    id: string,
    payload: {
      title?: string;
      issuingBody?: string;
      issueDate?: string | null;
      expiryDate?: string | null;
      credentialId?: string | null;
      certificateFileUrl?: string | null;
    },
  ) {
    const profile = await getTrainerProfileOrThrow(userId);
    requireApprovedTrainerAccount(profile.accountStatus);

    const existing = await trainerCertificationsRepository.findOwned(id, profile.id);
    if (!existing) throw new NotFoundError('Certification not found');

    return trainerCertificationsRepository.update(id, {
      ...payload,
      issueDate:
        payload.issueDate !== undefined
          ? payload.issueDate
            ? new Date(payload.issueDate)
            : null
          : undefined,
      expiryDate:
        payload.expiryDate !== undefined
          ? payload.expiryDate
            ? new Date(payload.expiryDate)
            : null
          : undefined,
      certificateFileUrl: payload.certificateFileUrl === '' ? null : payload.certificateFileUrl,
    });
  },

  async remove(userId: string, id: string) {
    const profile = await getTrainerProfileOrThrow(userId);
    requireApprovedTrainerAccount(profile.accountStatus);

    const existing = await trainerCertificationsRepository.findOwned(id, profile.id);
    if (!existing) throw new NotFoundError('Certification not found');

    await trainerCertificationsRepository.delete(id);
    await recalculateProfileCompletion(profile.id);
    return { deleted: true };
  },
};
