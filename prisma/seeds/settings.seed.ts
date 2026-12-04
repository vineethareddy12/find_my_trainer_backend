import { prisma } from '../../src/config/database';

export async function seedPlatformSettings(): Promise<void> {
  const defaultSettings: Array<{ key: string; value: object; description: string }> = [
    {
      key: 'booking.require_applicant_replacement_approval',
      value: { enabled: true },
      description: 'Require applicant approval before Admin confirms a booking with an alternative trainer',
    },
    {
      key: 'trainer.require_approved_demo_to_publish',
      value: { enabled: true },
      description: 'Require at least one admin-approved skill demo video before publishing a trainer profile',
    },
    {
      key: 'training.configuration',
      value: {
        supportedModes: ['ONLINE', 'OFFLINE'],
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
      description: 'Platform training modes, batch capacity presets, and pricing guidelines',
    },
  ];

  for (const setting of defaultSettings) {
    await prisma.platformSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }
}
