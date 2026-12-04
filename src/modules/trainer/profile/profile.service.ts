import { NotFoundError } from '../../../common/errors';
import { storageService } from '../../../integrations/storage/storage.service';
import {
  getTrainerProfileOrThrow,
  recalculateProfileCompletion,
  requireEditableTrainerAccount,
} from '../trainer.shared';
import { trainerProfileRepository } from './profile.repository';

function mapProfileResponse(profile: NonNullable<Awaited<ReturnType<typeof trainerProfileRepository.findFullByUserId>>>) {
  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.user.fullName,
    email: profile.user.email,
    phone: profile.user.phone,
    headline: profile.headline,
    bio: profile.bio,
    primaryExpertise: profile.primaryExpertise,
    totalExperienceYears: Number(profile.totalExperienceYears),
    photoUrl: profile.photoUrl,
    city: profile.city,
    state: profile.state,
    country: profile.country,
    languages: profile.languages,
    accountStatus: profile.accountStatus,
    accountReviewNotes: profile.accountReviewNotes,
    profileApprovalStatus: profile.profileApprovalStatus,
    profileReviewNotes: profile.profileReviewNotes,
    isPublished: profile.isPublished,
    profileCompletionPct: profile.profileCompletionPct,
    documents: profile.documents.map((d) => ({
      id: d.id,
      documentType: d.documentType,
      fileName: d.fileName,
      fileUrl: d.fileUrl,
      reviewStatus: d.reviewStatus,
      createdAt: d.createdAt.toISOString(),
    })),
  };
}

export const trainerProfileService = {
  async getMyProfile(userId: string) {
    const profile = await trainerProfileRepository.findFullByUserId(userId);
    if (!profile) throw new NotFoundError('Trainer profile not found');
    return mapProfileResponse(profile);
  },

  async updateMyProfile(
    userId: string,
    payload: {
      fullName?: string;
      phone?: string | null;
      headline?: string | null;
      bio?: string | null;
      primaryExpertise?: string | null;
      totalExperienceYears?: number;
      photoUrl?: string | null;
      city?: string | null;
      state?: string | null;
      country?: string | null;
      languages?: string[];
    },
  ) {
    const existing = await getTrainerProfileOrThrow(userId);
    requireEditableTrainerAccount(existing.accountStatus);

    const { fullName, phone, ...rest } = payload;
    await trainerProfileRepository.updateProfileAndUser(
      userId,
      existing.id,
      { fullName, phone },
      { ...rest, photoUrl: rest.photoUrl === '' ? null : rest.photoUrl },
    );
    await recalculateProfileCompletion(existing.id);
    return this.getMyProfile(userId);
  },

  async addDocument(
    userId: string,
    payload: { documentType: string; fileName: string; fileUrl: string; storageKey?: string },
  ) {
    const existing = await getTrainerProfileOrThrow(userId);
    requireEditableTrainerAccount(existing.accountStatus);

    const doc = await trainerProfileRepository.addDocument({
      trainerProfileId: existing.id,
      ...payload,
    });
    await recalculateProfileCompletion(existing.id);
    return {
      id: doc.id,
      documentType: doc.documentType,
      fileName: doc.fileName,
      fileUrl: doc.fileUrl,
      reviewStatus: doc.reviewStatus,
      createdAt: doc.createdAt.toISOString(),
    };
  },

  async deleteDocument(userId: string, documentId: string) {
    const existing = await getTrainerProfileOrThrow(userId);
    requireEditableTrainerAccount(existing.accountStatus);

    const doc = await trainerProfileRepository.findDocumentOwned(documentId, existing.id);
    if (!doc) throw new NotFoundError('Document not found');

    await trainerProfileRepository.deleteDocument(doc.id);
    if (doc.storageKey) {
      await storageService.delete(doc.storageKey, 'raw');
    }
    await recalculateProfileCompletion(existing.id);
    return { deleted: true };
  },
};
