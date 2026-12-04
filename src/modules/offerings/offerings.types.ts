import { TrainingMode, TrainingType } from '@prisma/client';

export interface BatchPresetConfig {
  min: number;
  max: number;
  editable: boolean;
}

export interface PlatformTrainingConfig {
  supportedModes: Array<'ONLINE' | 'OFFLINE'>;
  defaultPlatforms: string[];
  defaultTimeZone: string;
  supportedCurrencies: string[];
  minOfferingPrice: number;
  batchPresets: Record<TrainingType, BatchPresetConfig>;
  pricingNote: string;
}

export interface UpsertModeSettingsInput {
  onlineEnabled: boolean;
  onlinePlatforms: string[];
  onlineTimingNotes?: string | null;
  primaryTimeZone: string;
  offlineEnabled: boolean;
  offlineCity?: string | null;
  offlineCities?: string[];
  preferredLocations: string[];
  travelAvailable: boolean;
  maxTravelDistanceKm?: number | null;
}

export interface CreateOfferingInput {
  trainerSkillId: string;
  trainingMode: TrainingMode;
  trainingType: TrainingType;
  title: string;
  description?: string | null;
  courseDurationValue: number;
  courseDurationUnit: 'HOURS' | 'DAYS' | 'WEEKS';
  totalSessions: number;
  price: number;
  currency: string;
  minBatchSize: number;
  maxBatchSize: number;
  isActive?: boolean;
}

export interface UpdateOfferingInput {
  trainingMode?: TrainingMode;
  trainingType?: TrainingType;
  title?: string;
  description?: string | null;
  courseDurationValue?: number;
  courseDurationUnit?: 'HOURS' | 'DAYS' | 'WEEKS';
  totalSessions?: number;
  price?: number;
  currency?: string;
  minBatchSize?: number;
  maxBatchSize?: number;
  isActive?: boolean;
}

export interface AdminOfferingsFilter {
  page: number;
  limit: number;
  search?: string;
  trainingMode?: TrainingMode;
  trainingType?: TrainingType;
  isActive?: boolean;
  trainerProfileId?: string;
}
