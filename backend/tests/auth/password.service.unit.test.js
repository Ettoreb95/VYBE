import { describe, it, expect, jest } from '@jest/globals';
import AppError from '../../utils/AppError.js';

jest.unstable_mockModule(
  '../../repositories/user.repository.js',
  () => ({
    default: {
      findOneWithSelect: jest.fn().mockResolvedValue(null),
      save: jest.fn(),
    },
  }),
  { virtual: true },
);

const password = await import('../../services/auth/password.service.js');

describe('password.service unit (mock UserRepository)', () => {
  it('verifyEmail → 404 se utente non esiste', async () => {
    await expect(
      password.verifyEmail({ email: 'nobody@example.com', otp: '123456' }),
    ).rejects.toBeInstanceOf(AppError);
  });
});
