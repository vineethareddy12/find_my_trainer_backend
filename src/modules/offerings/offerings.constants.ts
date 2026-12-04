export const OFFERINGS_CONSTANTS = {
  PERMISSION_TRAINER_MANAGE: 'trainer.offerings.manage',
  PERMISSION_ADMIN_MANAGE: 'admin.training.manage',
  SETTING_KEY_TRAINING_CONFIG: 'training.configuration',

  DURATION_UNITS: ['HOURS', 'DAYS', 'WEEKS'] as const,
  DEFAULT_TIMEZONE: 'Asia/Kolkata',
  DEFAULT_PLATFORMS: ['Zoom', 'Google Meet', 'MS Teams'] as const,
  DEFAULT_CURRENCIES: ['INR', 'USD', 'EUR'] as const,

  DEFAULT_CONFIG: {
    supportedModes: ['ONLINE', 'OFFLINE'] as Array<'ONLINE' | 'OFFLINE'>,
    defaultPlatforms: ['Zoom', 'Google Meet', 'MS Teams'],
    defaultTimeZone: 'Asia/Kolkata',
    supportedCurrencies: ['INR', 'USD', 'EUR'],
    minOfferingPrice: 500,
    batchPresets: {
      ONE_TO_ONE: { min: 1, max: 1, editable: false },
      SMALL_BATCH: { min: 2, max: 5, editable: true },
      GROUP: { min: 6, max: 20, editable: true },
      CORPORATE: { min: 5, max: 100, editable: true },
    },
    pricingNote: 'Trainers set transparent per-course or per-seat pricing subject to Admin compliance review.',
  },
} as const;
