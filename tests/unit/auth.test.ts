import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenError } from '../../src/common/errors';
import { authRepository } from '../../src/modules/auth/auth.repository';
import { authService } from '../../src/modules/auth/auth.service';
import { registerSchema } from '../../src/modules/auth/auth.validation';

describe('Phase 1 Auth Module - Security & Validation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects ADMIN role in public registration schema', () => {
    const result = registerSchema.safeParse({
      body: {
        email: 'hacker@example.com',
        password: 'StrongPassword1',
        fullName: 'Illegal Admin',
        role: 'ADMIN',
      },
    });
    expect(result.success).toBe(false);
  });

  it('accepts valid TRAINER registration payload', () => {
    const result = registerSchema.safeParse({
      body: {
        email: 'trainer@example.com',
        password: 'StrongPassword1',
        fullName: 'Priya Trainer',
        role: 'TRAINER',
        city: 'Bengaluru',
        primaryExpertise: 'Java & Spring Boot',
      },
    });
    expect(result.success).toBe(true);
  });

  it('throws ForbiddenError if authService.register is called with ADMIN role', async () => {
    await expect(
      authService.register({
        email: 'admin@example.com',
        password: 'StrongPassword1',
        fullName: 'Illegal Admin',
        role: 'ADMIN' as never,
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('blocks login for unverified user accounts', async () => {
    vi.spyOn(authRepository, 'findUserByEmail').mockResolvedValue({
      id: 'user-1',
      email: 'pending@example.com',
      passwordHash: '$2b$10$InvalidHashForMock',
      fullName: 'Pending User',
      phone: null,
      status: 'PENDING_VERIFICATION',
      emailVerifiedAt: null,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [],
    } as never);

    const bcrypt = await import('bcrypt');
    vi.spyOn(bcrypt.default, 'compare').mockResolvedValue(true as never);

    await expect(
      authService.login({
        email: 'pending@example.com',
        password: 'StrongPassword1',
      }),
    ).rejects.toThrow(ForbiddenError);
  });
});
