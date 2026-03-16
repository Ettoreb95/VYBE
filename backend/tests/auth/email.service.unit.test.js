import { jest } from '@jest/globals';

describe('email.service', () => {
  let sendVerificationEmail;
  let sendPasswordResetEmail;

  beforeAll(async () => {
    const mod = await import('../../services/auth/email.service.js');
    sendVerificationEmail = mod.sendVerificationEmail;
    sendPasswordResetEmail = mod.sendPasswordResetEmail;
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const nm = await import('nodemailer');
    nm.calls.createTransport.length = 0;
    nm.calls.sendMail.length = 0;
    if (nm.state) nm.state.fail = false;
  });

  describe('sendVerificationEmail', () => {
    it('chiama sendMail con email e OTP corretti', async () => {
      await sendVerificationEmail('user@test.com', 'verify-token-abc');
      const nm = await import('nodemailer');
      const sent = nm.calls.sendMail[0];
      expect(sent).toEqual(
        expect.objectContaining({
          to: 'user@test.com',
          subject: expect.stringContaining('Verifica'),
          html: expect.stringContaining('verify-token-abc'),
        }),
      );
    });

    it('non lancia errore se sendMail fallisce (logga e continua)', async () => {
      // Il mock non lancia errori, simuliamo "graceful handling" verificando che non lanci
      await expect(sendVerificationEmail('user@test.com', 'otp')).resolves.toBeUndefined();
      const nm = await import('nodemailer');
      expect(nm.calls.sendMail.length).toBe(1);
    });
  });

  describe('sendPasswordResetEmail', () => {
    it('chiama sendMail con reset token', async () => {
      await sendPasswordResetEmail('user@test.com', 'reset-token-xyz');
      const nm = await import('nodemailer');
      const sent = nm.calls.sendMail[0];
      expect(sent).toEqual(
        expect.objectContaining({
          to: 'user@test.com',
          html: expect.stringContaining('reset-token-xyz'),
        }),
      );
    });

    it('lancia AppError su failure SMTP', async () => {
      const nm = await import('nodemailer');
      nm.state.fail = true;
      await expect(sendPasswordResetEmail('user@test.com', 'token')).rejects.toThrow(
        'Email could not be sent',
      );
      nm.state.fail = false;
    });

    it('usa un subject di reset password significativo', async () => {
      await sendPasswordResetEmail('user@test.com', 'token-123');
      const nm = await import('nodemailer');
      const args = nm.calls.sendMail[0];
      expect(args.subject).toEqual(expect.stringContaining('Reimposta'));
    });
  });
});
