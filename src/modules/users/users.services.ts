import bcrypt from 'bcrypt';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { env } from '../../config/env';
import { UserDto } from './users.dtos';
import { toUserDto } from './users.mappers';
import { usersRepository } from './users.repositories';

export const usersService = {
  async getMyAccount(userId: string): Promise<UserDto> {
    const user = await usersRepository.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return toUserDto(user);
  },

  async updateMyAccount(
    userId: string,
    payload: { fullName?: string; phone?: string | null },
  ): Promise<UserDto> {
    const updated = await usersRepository.updateBasicDetails(userId, payload);
    return toUserDto(updated);
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ changed: boolean }> {
    const credentials = await usersRepository.findCredentialsById(userId);
    if (!credentials) throw new NotFoundError('User not found');

    const matches = await bcrypt.compare(currentPassword, credentials.passwordHash);
    if (!matches) {
      throw new BadRequestError('Current password is incorrect');
    }

    const newHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);
    await usersRepository.updatePasswordHash(userId, newHash);
    return { changed: true };
  },
};
