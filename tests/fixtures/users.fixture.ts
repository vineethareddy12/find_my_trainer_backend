import { AuthenticatedUser } from '../../src/types/express';

export const mockAdminUser: AuthenticatedUser = {
  id: 'admin-1',
  email: 'admin@example.com',
  fullName: 'Admin User',
  roles: ['ADMIN'],
  permissions: ['admin.dashboard.view', 'admin.settings.manage'],
  sessionId: 'sess-admin-1',
};

export const mockTrainerUser: AuthenticatedUser = {
  id: 'trainer-1',
  email: 'trainer@example.com',
  fullName: 'Trainer User',
  roles: ['TRAINER'],
  permissions: ['trainer.dashboard.view'],
  sessionId: 'sess-trainer-1',
};

export const mockApplicantUser: AuthenticatedUser = {
  id: 'applicant-1',
  email: 'applicant@example.com',
  fullName: 'Applicant User',
  roles: ['APPLICANT'],
  permissions: ['applicant.dashboard.view'],
  sessionId: 'sess-applicant-1',
};
