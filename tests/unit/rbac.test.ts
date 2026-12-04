import { describe, expect, it, vi } from 'vitest';
import { Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../../src/common/errors';
import { authorizePermissions, authorizeRoles } from '../../src/middleware/authorize';
import { adminSettingsService } from '../../src/modules/admin/settings';
import { mockAdminUser, mockApplicantUser, mockTrainerUser } from '../fixtures/users.fixture';

describe('Phase 1 RBAC Middleware & Admin Safeguards', () => {
  it('denies unauthenticated requests with UnauthorizedError', () => {
    const req = {} as Request;
    const next = vi.fn();

    authorizePermissions('admin.settings.manage')(req, {} as Response, next);
    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('denies TRAINER from accessing admin permissions', () => {
    const req = { user: mockTrainerUser } as unknown as Request;
    const next = vi.fn();

    authorizePermissions('admin.settings.manage')(req, {} as Response, next);
    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });

  it('allows ADMIN with required permission', () => {
    const req = { user: mockAdminUser } as unknown as Request;
    const next = vi.fn();

    authorizePermissions('admin.settings.manage')(req, {} as Response, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('enforces role checks cleanly', () => {
    const req = { user: mockApplicantUser } as unknown as Request;
    const next = vi.fn();

    authorizeRoles('ADMIN')(req, {} as Response, next);
    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });

  it('prevents an admin from suspending their own account', async () => {
    await expect(
      adminSettingsService.updateUserStatus('admin-1', 'SUSPENDED', 'admin-1'),
    ).rejects.toThrow(ForbiddenError);
  });
});
