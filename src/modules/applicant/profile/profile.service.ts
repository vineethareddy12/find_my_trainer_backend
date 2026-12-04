import { UserStatus } from '@prisma/client';
import { NotFoundError } from '../../../common/errors';
import { toAdminApplicantDetailDto, toApplicantProfileDto } from './profile.mapper';
import { applicantProfileRepository } from './profile.repository';
import { AdminApplicantsFilter, UpdateMyApplicantProfileInput } from './profile.types';

export const applicantProfileService = {
  async getMyProfile(userId: string) {
    let record = await applicantProfileRepository.findByUserId(userId);
    if (!record) {
      record = await applicantProfileRepository.createForUser(userId);
    }
    return toApplicantProfileDto(record);
  },

  async updateMyProfile(userId: string, input: UpdateMyApplicantProfileInput) {
    const existing = await applicantProfileRepository.findByUserId(userId);
    if (!existing) {
      await applicantProfileRepository.createForUser(userId);
    }
    const updated = await applicantProfileRepository.updateByUserId(userId, input);
    return toApplicantProfileDto(updated);
  },

  async listAdminApplicants(filter: AdminApplicantsFilter) {
    const { items, total } = await applicantProfileRepository.findManyAdmin(filter);
    return {
      items: items.map(toApplicantProfileDto),
      total,
    };
  },

  async getAdminApplicantDetail(id: string) {
    const record = await applicantProfileRepository.findByIdAdmin(id);
    if (!record) {
      throw new NotFoundError('Applicant not found');
    }
    return toAdminApplicantDetailDto(record);
  },

  async updateAdminApplicantStatus(
    id: string,
    status: UserStatus,
    adminUserId: string,
    reason?: string,
  ) {
    const existing = await applicantProfileRepository.findByIdAdmin(id);
    if (!existing) {
      throw new NotFoundError('Applicant not found');
    }

    const updated = await applicantProfileRepository.updateApplicantStatusAdmin(
      id,
      existing.userId,
      status,
      adminUserId,
      reason,
    );

    return toAdminApplicantDetailDto(updated);
  },
};
