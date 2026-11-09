import { describe, it, expect, jest } from '@jest/globals';
import AppError from '../../utils/AppError.js';

jest.unstable_mockModule(
  '../../repositories/user.repository.js',
  () => ({
    default: {
      findByIdWithSelect: jest.fn().mockResolvedValue(null),
      updateOne: jest.fn(),
    },
  }),
  { virtual: true },
);

const twofa = await import('../../services/auth/twoFactor.service.js');

describe('twoFactor.service unit (mock UserRepository)', () => {
  it('setup2FAService → 404 se utente non trovato', async () => {
    await expect(
      twofa.setup2FAService({ userId: '507f1f77bcf86cd799439011' }),
    ).rejects.toBeInstanceOf(AppError);
  });
});
